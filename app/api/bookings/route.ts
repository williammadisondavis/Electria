import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import {
  calculateBookingPrice,
  decimalFromCents,
  canRequestBooking,
} from "@/lib/bookings";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/route-auth";

function isValidDate(value: unknown): value is string {
  return (
    typeof value === "string" && Number.isFinite(new Date(value).getTime())
  );
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return jsonError("Log in to view bookings.", 401);

  const rows = await db.booking.findMany({
    where: {
      OR: [
        { riderId: session.user.id },
        { listing: { vehicle: { ownerId: session.user.id } } },
      ],
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      riderId: true,
      startAt: true,
      endAt: true,
      status: true,
      approvedAt: true,
      dailyRateAtBooking: true,
      serviceFee: true,
      totalAmount: true,
      currency: true,
      listing: {
        select: {
          id: true,
          title: true,
          pickupCity: true,
          pickupArea: true,
          vehicle: {
            select: {
              category: { select: { name: true } },
              owner: { select: { id: true, fullName: true } },
            },
          },
        },
      },
      rider: { select: { id: true, fullName: true } },
      payments: { orderBy: { paidAt: "desc" }, select: { status: true } },
    },
  });

  return Response.json({
    bookings: rows.map((row) => ({
      id: row.id,
      riderId: row.riderId,
      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
      status: row.status,
      approvedAt: row.approvedAt?.toISOString() ?? null,
      dailyRate: row.dailyRateAtBooking.toFixed(2),
      serviceFee: row.serviceFee.toFixed(2),
      totalAmount: row.totalAmount.toFixed(2),
      currency: row.currency.trim(),
      listingId: row.listing.id,
      listingTitle: row.listing.title,
      city: row.listing.pickupCity,
      area: row.listing.pickupArea ?? row.listing.pickupCity,
      category: row.listing.vehicle.category.name,
      ownerId: row.listing.vehicle.owner.id,
      ownerDisplayName: row.listing.vehicle.owner.fullName,
      riderDisplayName: row.rider.fullName,
      isRider: row.riderId === session.user.id,
      latestPaymentStatus: row.payments[0]?.status ?? null,
    })),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return jsonError("Log in to request a booking.", 401);
  if (!canRequestBooking(session.user.role)) {
    return jsonError("Your account cannot request bookings.", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return jsonError("Request body must be valid JSON.", 400);
    }
    throw error;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonError("Request body must be a JSON object.", 400);
  }
  const input = body as Record<string, unknown>;
  const listingId = input.listingId;
  if (
    typeof listingId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      listingId,
    ) ||
    !isValidDate(input.startAt) ||
    !isValidDate(input.endAt)
  ) {
    return jsonError("Provide a listing id and valid rental dates.", 400);
  }

  const startAt = new Date(input.startAt);
  const endAt = new Date(input.endAt);
  if (startAt <= new Date() || endAt <= startAt) {
    return jsonError(
      "Pickup must be in the future and return after pickup.",
      400,
    );
  }

  try {
    const booking = await db.$transaction(
      async (transaction) => {
        const listing = await transaction.listing.findFirst({
          where: { id: listingId, listingStatus: "active" },
          select: {
            id: true,
            dailyRate: true,
            currency: true,
            vehicle: { select: { ownerId: true } },
          },
        });
        if (!listing) {
          throw Object.assign(new Error("Listing not found."), { status: 404 });
        }
        if (listing.vehicle.ownerId === session.user.id) {
          throw Object.assign(new Error("You cannot book your own vehicle."), {
            status: 403,
          });
        }

        const [confirmed, blocks] = await Promise.all([
          transaction.booking.findMany({
            where: {
              listingId,
              status: "confirmed",
              startAt: { lt: endAt },
              endAt: { gt: startAt },
            },
            select: { id: true },
          }),
          transaction.availabilityBlock.findMany({
            where: {
              listingId,
              startAt: { lt: endAt },
              endAt: { gt: startAt },
            },
            select: { id: true },
          }),
        ]);
        if (confirmed.length || blocks.length) {
          throw Object.assign(new Error("Those dates are unavailable."), {
            status: 409,
          });
        }

        const price = calculateBookingPrice(
          listing.dailyRate.toFixed(2),
          startAt,
          endAt,
        );
        return transaction.booking.create({
          data: {
            listingId,
            riderId: session.user.id,
            startAt,
            endAt,
            dailyRateAtBooking: decimalFromCents(price.dailyRateCents),
            serviceFee: decimalFromCents(price.serviceFeeCents),
            totalAmount: decimalFromCents(price.totalCents),
            currency: listing.currency,
          },
          select: {
            id: true,
            status: true,
            startAt: true,
            endAt: true,
            totalAmount: true,
            currency: true,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    return Response.json(
      {
        booking: {
          ...booking,
          startAt: booking.startAt.toISOString(),
          endAt: booking.endAt.toISOString(),
          totalAmount: booking.totalAmount.toFixed(2),
          currency: booking.currency.trim(),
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
        "Dates changed while requesting. Please try again.",
        409,
      );
    }
    if (
      error instanceof Error &&
      "status" in error &&
      typeof error.status === "number"
    ) {
      return jsonError(error.message, error.status);
    }
    throw error;
  }
}
