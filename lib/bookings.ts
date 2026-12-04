export type AppRole = "rider" | "renter" | "both" | "admin";
export type BookingStatus =
  "requested" | "confirmed" | "completed" | "cancelled";

export function bookingStatusLabel(
  status: BookingStatus,
  approvedAt: Date | string | null,
) {
  return status === "requested" && approvedAt ? "awaiting payment" : status;
}

export type BookingSnapshot = {
  status: BookingStatus;
  approvedAt: Date | null;
  startAt: Date;
  endAt: Date;
};

export type BookingAction =
  "approve" | "decline" | "cancel" | "payment-succeeded" | "complete";

export type TransitionResult =
  { ok: true; booking: BookingSnapshot } | { ok: false; error: string };

export type DateRange = {
  startAt: Date;
  endAt: Date;
};

const DAY_MS = 86_400_000;

export function isAppRole(value: unknown): value is AppRole {
  return (
    value === "rider" ||
    value === "renter" ||
    value === "both" ||
    value === "admin"
  );
}

function decimalToCents(value: string) {
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) {
    throw new RangeError("Daily rate must be a non-negative decimal amount.");
  }
  const dollars = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? "").padEnd(2, "0"));
  const cents = dollars * BigInt(100) + fraction;
  if (cents > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError("Daily rate is too large.");
  }
  return Number(cents);
}

export function calculateBookingPrice(
  dailyRate: string,
  startAt: Date,
  endAt: Date,
) {
  if (
    !Number.isFinite(startAt.getTime()) ||
    !Number.isFinite(endAt.getTime())
  ) {
    throw new RangeError("Booking dates must be valid.");
  }
  const duration = endAt.getTime() - startAt.getTime();
  if (duration <= 0) {
    throw new RangeError("Return date must be after pickup date.");
  }

  const days = Math.max(1, Math.ceil(duration / DAY_MS));
  const dailyRateCents = decimalToCents(dailyRate);
  const serviceFeeCents = 500;
  const totalCents = dailyRateCents * days + serviceFeeCents;
  if (!Number.isSafeInteger(totalCents)) {
    throw new RangeError("Booking total is too large.");
  }

  return { days, dailyRateCents, serviceFeeCents, totalCents };
}

export function decimalFromCents(cents: number) {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(
      "Money amount must be a safe integer number of cents.",
    );
  }
  const amount = BigInt(cents);
  const negative = amount < BigInt(0);
  const absolute = negative ? -amount : amount;
  const dollars = absolute / BigInt(100);
  const fraction = String(absolute % BigInt(100)).padStart(2, "0");
  return `${negative ? "-" : ""}${dollars}.${fraction}`;
}

export function overlaps(left: DateRange, right: DateRange) {
  return left.startAt < right.endAt && right.startAt < left.endAt;
}

export function hasDateConflict(
  candidate: DateRange,
  confirmedBookings: DateRange[],
  availabilityBlocks: DateRange[],
) {
  return [...confirmedBookings, ...availabilityBlocks].some((range) =>
    overlaps(candidate, range),
  );
}

export function canRequestBooking(role: AppRole) {
  return role === "rider" || role === "both";
}

export function canManageListings(role: AppRole) {
  return role === "renter" || role === "both";
}

export function canAccessBooking(
  userId: string,
  riderId: string,
  ownerId: string,
) {
  return userId === riderId || userId === ownerId;
}

export function canReviewBooking(
  booking: { status: BookingStatus; riderId: string; ownerId: string },
  reviewerId: string,
  revieweeId: string,
  existingReviewerIds: string[],
) {
  if (
    booking.status !== "completed" ||
    existingReviewerIds.includes(reviewerId)
  ) {
    return false;
  }
  return (
    (reviewerId === booking.riderId && revieweeId === booking.ownerId) ||
    (reviewerId === booking.ownerId && revieweeId === booking.riderId)
  );
}

export function transitionBooking(
  booking: BookingSnapshot,
  action: BookingAction,
  actorRole: AppRole,
  now: Date,
): TransitionResult {
  if (action === "approve" || action === "decline") {
    if (!canManageListings(actorRole)) {
      return {
        ok: false,
        error: "Only the listing owner can decide a request.",
      };
    }
    if (booking.status !== "requested") {
      return {
        ok: false,
        error: "This booking is no longer awaiting a decision.",
      };
    }
    if (action === "decline") {
      return { ok: true, booking: { ...booking, status: "cancelled" } };
    }
    if (booking.approvedAt) {
      return { ok: false, error: "This booking has already been approved." };
    }
    return { ok: true, booking: { ...booking, approvedAt: now } };
  }

  if (action === "payment-succeeded") {
    if (!canRequestBooking(actorRole)) {
      return { ok: false, error: "Only the rider can pay for this booking." };
    }
    if (booking.status !== "requested" || !booking.approvedAt) {
      return { ok: false, error: "This booking is not approved for payment." };
    }
    return { ok: true, booking: { ...booking, status: "confirmed" } };
  }

  if (action === "cancel") {
    if (!canRequestBooking(actorRole)) {
      return { ok: false, error: "Only the rider can cancel this booking." };
    }
    if (
      booking.status !== "requested" &&
      !(booking.status === "confirmed" && now < booking.startAt)
    ) {
      return { ok: false, error: "This booking can no longer be cancelled." };
    }
    return { ok: true, booking: { ...booking, status: "cancelled" } };
  }

  if (!canManageListings(actorRole)) {
    return {
      ok: false,
      error: "Only the listing owner can complete this booking.",
    };
  }
  if (booking.status !== "confirmed" || now < booking.endAt) {
    return {
      ok: false,
      error: "A confirmed booking can be completed only after its return date.",
    };
  }
  return { ok: true, booking: { ...booking, status: "completed" } };
}
