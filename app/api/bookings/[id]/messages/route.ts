import { auth } from "@/auth";
import { isUuid } from "@/lib/api-contract";
import { canAccessBooking } from "@/lib/bookings";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/route-auth";

async function getAccessibleBooking(id: string, userId: string) {
  const booking = await db.booking.findUnique({
    where: { id },
    select: {
      id: true,
      riderId: true,
      listing: { select: { vehicle: { select: { ownerId: true } } } },
    },
  });
  if (!booking) return { error: jsonError("Booking not found.", 404) } as const;
  const ownerId = booking.listing.vehicle.ownerId;
  if (!canAccessBooking(userId, booking.riderId, ownerId)) {
    return {
      error: jsonError("You cannot access this booking.", 403),
    } as const;
  }
  return { booking } as const;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return jsonError("Log in to view messages.", 401);
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Booking id must be a UUID.", 400);
  const access = await getAccessibleBooking(id, session.user.id);
  if ("error" in access) return access.error;

  const messages = await db.message.findMany({
    where: { bookingId: id },
    orderBy: { sentAt: "asc" },
    select: {
      id: true,
      body: true,
      sentAt: true,
      senderId: true,
      sender: { select: { fullName: true } },
    },
  });
  return Response.json({
    messages: messages.map((message) => ({
      id: message.id,
      body: message.body,
      sentAt: message.sentAt.toISOString(),
      senderDisplayName: message.sender.fullName,
      isMine: message.senderId === session.user.id,
    })),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return jsonError("Log in to send messages.", 401);
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Booking id must be a UUID.", 400);
  const access = await getAccessibleBooking(id, session.user.id);
  if ("error" in access) return access.error;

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
  const text = (body as Record<string, unknown>).body;
  if (typeof text !== "string" || !text.trim() || text.trim().length > 2000) {
    return jsonError("Message must contain 1 to 2,000 characters.", 400);
  }

  const message = await db.message.create({
    data: { bookingId: id, senderId: session.user.id, body: text.trim() },
    select: { id: true, body: true, sentAt: true },
  });
  return Response.json(
    {
      message: {
        ...message,
        sentAt: message.sentAt.toISOString(),
        senderDisplayName: session.user.name ?? "You",
        isMine: true,
      },
    },
    { status: 201 },
  );
}
