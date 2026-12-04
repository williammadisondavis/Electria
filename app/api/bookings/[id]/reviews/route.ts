import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { isUuid } from "@/lib/api-contract";
import { canReviewBooking } from "@/lib/bookings";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/route-auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return jsonError("Log in to leave a review.", 401);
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
  const input = body as Record<string, unknown>;
  const rating = input.rating;
  const comment =
    input.comment === undefined || input.comment === null
      ? null
      : typeof input.comment === "string"
        ? input.comment.trim()
        : undefined;
  if (
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    comment === undefined ||
    (comment !== null && comment.length > 2000)
  ) {
    return jsonError(
      "Rating must be 1–5 and comment at most 2,000 characters.",
      400,
    );
  }

  try {
    const review = await db.$transaction(async (transaction) => {
      const booking = await transaction.booking.findUnique({
        where: { id },
        select: {
          status: true,
          riderId: true,
          listing: { select: { vehicle: { select: { ownerId: true } } } },
          reviews: { select: { reviewerId: true } },
        },
      });
      if (!booking) throw new Error("BOOKING_NOT_FOUND");
      const ownerId = booking.listing.vehicle.ownerId;
      const revieweeId =
        session.user.id === booking.riderId
          ? ownerId
          : session.user.id === ownerId
            ? booking.riderId
            : "";
      if (
        !revieweeId ||
        !canReviewBooking(
          {
            status: booking.status,
            riderId: booking.riderId,
            ownerId,
          },
          session.user.id,
          revieweeId,
          booking.reviews.map((row) => row.reviewerId),
        )
      ) {
        throw new Error("REVIEW_NOT_ALLOWED");
      }

      return transaction.review.create({
        data: {
          bookingId: id,
          reviewerId: session.user.id,
          revieweeId,
          rating,
          comment,
        },
        select: { id: true, rating: true, comment: true, createdAt: true },
      });
    });

    return Response.json(
      {
        review: {
          ...review,
          createdAt: review.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "BOOKING_NOT_FOUND") {
      return jsonError("Booking not found.", 404);
    }
    if (error instanceof Error && error.message === "REVIEW_NOT_ALLOWED") {
      return jsonError("Review is not available for this booking.", 409);
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return jsonError("You have already reviewed this booking.", 409);
    }
    throw error;
  }
}
