import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { canRequestBooking } from "@/lib/bookings";
import { db } from "@/lib/db";
import { paymentGatewayLabel, simulateTestPayment } from "@/lib/payments";
import { isUuid } from "@/lib/api-contract";
import { jsonError } from "@/lib/route-auth";

class PaymentFailure extends Error {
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
    return jsonError("Log in to pay for this booking.", 401);
  if (!canRequestBooking(session.user.role)) {
    return jsonError("Your account cannot pay for bookings.", 403);
  }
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
  const cardNumber = (body as Record<string, unknown>).cardNumber;
  if (typeof cardNumber !== "string") {
    return jsonError("Enter a test card number.", 400);
  }

  let paymentStatus: "succeeded" | "failed";
  try {
    paymentStatus = simulateTestPayment(cardNumber);
  } catch (error) {
    if (error instanceof RangeError) return jsonError(error.message, 400);
    throw error;
  }
  const stripePaymentId = `sim_${crypto.randomUUID()}`;
  const now = new Date();

  try {
    const result = await db.$transaction(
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
            totalAmount: true,
            currency: true,
            listingId: true,
          },
        });
        if (!booking) throw new PaymentFailure("Booking not found.", 404);
        if (booking.riderId !== session.user.id) {
          throw new PaymentFailure(
            "Only the rider can pay for this booking.",
            403,
          );
        }
        if (booking.status !== "requested" || !booking.approvedAt) {
          throw new PaymentFailure(
            "This booking is not approved for payment.",
            409,
          );
        }

        const existingSuccess = await transaction.payment.findFirst({
          where: { bookingId: id, status: "succeeded" },
          select: { id: true },
        });
        if (existingSuccess) {
          throw new PaymentFailure("This booking has already been paid.", 409);
        }

        if (paymentStatus === "succeeded") {
          const [confirmed, blocks] = await Promise.all([
            transaction.booking.findMany({
              where: {
                listingId: booking.listingId,
                id: { not: id },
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
            throw new PaymentFailure(
              "Those dates are no longer available.",
              409,
            );
          }
        }

        const payment = await transaction.payment.create({
          data: {
            bookingId: id,
            stripePaymentId,
            amount: booking.totalAmount,
            currency: booking.currency,
            status: paymentStatus,
            paidAt: paymentStatus === "succeeded" ? now : null,
          },
          select: { status: true, amount: true, currency: true },
        });

        if (paymentStatus === "succeeded") {
          await transaction.booking.update({
            where: { id },
            data: { status: "confirmed" },
          });
        }
        return payment;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    return Response.json({
      payment: {
        status: result.status,
        amount: result.amount.toFixed(2),
        currency: result.currency.trim(),
        gateway: paymentGatewayLabel,
      },
      bookingStatus: paymentStatus === "succeeded" ? "confirmed" : "requested",
      message:
        paymentStatus === "succeeded"
          ? "Payment succeeded using the simulated test gateway."
          : "Payment failed. Your booking is not confirmed. No charge was made. Try another card.",
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return jsonError(
        "Booking changed while processing payment. Please try again.",
        409,
      );
    }
    if (error instanceof PaymentFailure) {
      return jsonError(error.message, error.status);
    }
    throw error;
  }
}
