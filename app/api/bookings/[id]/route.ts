import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { isUuid } from "@/lib/api-contract";
import {
  canManageListings,
  canRequestBooking,
  transitionBooking,
  type BookingAction,
} from "@/lib/bookings";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/route-auth";

const actions = ["approve", "decline", "cancel", "complete"] as const;

class RouteFailure extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function isAction(value: unknown): value is BookingAction {
  return (
    typeof value === "string" &&
    actions.includes(value as (typeof actions)[number])
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return jsonError("Log in to view this booking.", 401);
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Booking id must be a UUID.", 400);

  const booking = await db.booking.findUnique({
    where: { id },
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
              ownerId: true,
              category: { select: { name: true } },
              owner: { select: { fullName: true } },
            },
          },
        },
      },
      rider: { select: { fullName: true } },
      reviews: {
        orderBy: { createdAt: "desc" },
        select: {
          reviewerId: true,
          revieweeId: true,
          rating: true,
          comment: true,
          reviewer: { select: { fullName: true } },
        },
      },
    },
  });
  if (!booking) return jsonError("Booking not found.", 404);
  const ownerId = booking.listing.vehicle.ownerId;
  if (session.user.id !== booking.riderId && session.user.id !== ownerId) {
    return jsonError("You cannot access this booking.", 403);
  }

  return Response.json({
    booking: {
      id: booking.id,
      riderId: booking.riderId,
      ownerId,
      startAt: booking.startAt.toISOString(),
      endAt: booking.endAt.toISOString(),
      status: booking.status,
      approvedAt: booking.approvedAt?.toISOString() ?? null,
      dailyRate: booking.dailyRateAtBooking.toFixed(2),
      serviceFee: booking.serviceFee.toFixed(2),
      totalAmount: booking.totalAmount.toFixed(2),
      currency: booking.currency.trim(),
      listingId: booking.listing.id,
      listingTitle: booking.listing.title,
      city: booking.listing.pickupCity,
      area: booking.listing.pickupArea ?? booking.listing.pickupCity,
      category: booking.listing.vehicle.category.name,
      ownerDisplayName: booking.listing.vehicle.owner.fullName,
      riderDisplayName: booking.rider.fullName,
      isRider: booking.riderId === session.user.id,
      isOwner: ownerId === session.user.id,
      canComplete:
        booking.status === "confirmed" && booking.endAt <= new Date(),
      canCancel:
        booking.riderId === session.user.id &&
        (booking.status === "requested" ||
          (booking.status === "confirmed" && booking.startAt > new Date())),
      reviewedByMe: booking.reviews.some(
        (review) => review.reviewerId === session.user.id,
      ),
      reviews: booking.reviews.map((review) => ({
        rating: review.rating,
        comment: review.comment,
        reviewerDisplayName: review.reviewer.fullName,
      })),
    },
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id)
    return jsonError("Log in to update this booking.", 401);
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Booking id must be a UUID.", 400);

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
  const action = (body as Record<string, unknown>).action;
  if (!isAction(action)) return jsonError("Booking action is invalid.", 400);

  try {
    const updated = await db.$transaction(
      async (transaction) => {
        const booking = await transaction.booking.findUnique({
          where: { id },
          select: {
            id: true,
            riderId: true,
            startAt: true,
            endAt: true,
            status: true,
            approvedAt: true,
            listingId: true,
            listing: { select: { vehicle: { select: { ownerId: true } } } },
          },
        });
        if (!booking) throw new RouteFailure("Booking not found.", 404);
        const ownerId = booking.listing.vehicle.ownerId;
        const ownerAction =
          action === "approve" || action === "decline" || action === "complete";
        if (ownerAction && session.user.id !== ownerId) {
          throw new RouteFailure("Only the listing owner can do that.", 403);
        }
        if (action === "cancel" && session.user.id !== booking.riderId) {
          throw new RouteFailure(
            "Only the rider can cancel this booking.",
            403,
          );
        }
        if (ownerAction && !canManageListings(session.user.role)) {
          throw new RouteFailure("Your account cannot manage listings.", 403);
        }
        if (action === "cancel" && !canRequestBooking(session.user.role)) {
          throw new RouteFailure("Your account cannot cancel bookings.", 403);
        }

        const result = transitionBooking(
          {
            status: booking.status,
            approvedAt: booking.approvedAt,
            startAt: booking.startAt,
            endAt: booking.endAt,
          },
          action,
          session.user.role,
          new Date(),
        );
        if (!result.ok) throw new RouteFailure(result.error, 409);

        if (action === "approve") {
          const [confirmed, blocks] = await Promise.all([
            transaction.booking.findMany({
              where: {
                listingId: booking.listingId,
                id: { not: booking.id },
                status: "confirmed",
                startAt: { lt: booking.endAt },
                endAt: { gt: booking.startAt },
              },
              select: { id: true },
            }),
            transaction.availabilityBlock.findMany({
              where: {
                listingId: booking.listingId,
                startAt: { lt: booking.endAt },
                endAt: { gt: booking.startAt },
              },
              select: { id: true },
            }),
          ]);
          if (confirmed.length || blocks.length) {
            throw new RouteFailure("Those dates are unavailable.", 409);
          }
        }

        return transaction.booking.update({
          where: { id },
          data: {
            status: result.booking.status,
            approvedAt: result.booking.approvedAt,
          },
          select: { id: true, status: true, approvedAt: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return Response.json({
      booking: {
        id: updated.id,
        status: updated.status,
        approvedAt: updated.approvedAt?.toISOString() ?? null,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return jsonError("Dates changed while updating. Please try again.", 409);
    }
    if (error instanceof RouteFailure)
      return jsonError(error.message, error.status);
    throw error;
  }
}
