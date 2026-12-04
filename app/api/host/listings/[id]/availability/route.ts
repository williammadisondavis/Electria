import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { canManageListings } from "@/lib/bookings";
import { isUuid } from "@/lib/api-contract";
import { db } from "@/lib/db";
import { jsonError, readJsonObject } from "@/lib/route-auth";

class AvailabilityFailure extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id)
    return jsonError("Log in to manage availability.", 401);
  if (!canManageListings(session.user.role)) {
    return jsonError("Your account cannot manage availability.", 403);
  }
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Listing id must be a UUID.", 400);
  const parsed = await readJsonObject(request);
  if ("error" in parsed) return parsed.error;
  const input = parsed.body;
  if (typeof input.startAt !== "string" || typeof input.endAt !== "string") {
    return jsonError("Provide a start and end date.", 400);
  }
  const startAt = new Date(input.startAt);
  const endAt = new Date(input.endAt);
  const reason =
    input.reason === undefined
      ? null
      : typeof input.reason === "string"
        ? input.reason.trim()
        : undefined;
  if (
    !Number.isFinite(startAt.getTime()) ||
    !Number.isFinite(endAt.getTime()) ||
    startAt <= new Date() ||
    endAt <= startAt ||
    reason === undefined ||
    (reason !== null && reason.length > 120)
  ) {
    return jsonError("Availability dates or reason are invalid.", 400);
  }

  try {
    const block = await db.$transaction(
      async (transaction) => {
        const owned = await transaction.listing.findFirst({
          where: { id, vehicle: { ownerId: session.user.id } },
          select: { id: true },
        });
        if (!owned) throw new AvailabilityFailure("Listing not found.", 404);
        const [confirmed, blocks] = await Promise.all([
          transaction.booking.findMany({
            where: {
              listingId: id,
              status: "confirmed",
              startAt: { lt: endAt },
              endAt: { gt: startAt },
            },
            select: { id: true },
          }),
          transaction.availabilityBlock.findMany({
            where: {
              listingId: id,
              startAt: { lt: endAt },
              endAt: { gt: startAt },
            },
            select: { id: true },
          }),
        ]);
        if (confirmed.length || blocks.length) {
          throw new AvailabilityFailure(
            "Dates conflict with a booking or block.",
            409,
          );
        }
        return transaction.availabilityBlock.create({
          data: { listingId: id, startAt, endAt, reason },
          select: { id: true, startAt: true, endAt: true, reason: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return Response.json(
      {
        block: {
          ...block,
          startAt: block.startAt.toISOString(),
          endAt: block.endAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return jsonError(
        "Availability changed while saving. Please try again.",
        409,
      );
    }
    if (error instanceof AvailabilityFailure) {
      return jsonError(error.message, error.status);
    }
    throw error;
  }
}
