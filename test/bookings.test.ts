import assert from "node:assert/strict";
import test from "node:test";
import {
  bookingStatusLabel,
  calculateBookingPrice,
  canAccessBooking,
  canManageListings,
  canRequestBooking,
  canReviewBooking,
  decimalFromCents,
  hasDateConflict,
  overlaps,
  transitionBooking,
  type BookingSnapshot,
} from "../lib/bookings";

const startAt = new Date("2027-01-10T00:00:00.000Z");
const endAt = new Date("2027-01-13T00:00:00.000Z");
const requested: BookingSnapshot = {
  status: "requested",
  approvedAt: null,
  startAt,
  endAt,
};

test("booking price rounds rental duration up and uses integer cents", () => {
  assert.deepEqual(calculateBookingPrice("18.00", startAt, endAt), {
    days: 3,
    dailyRateCents: 1800,
    serviceFeeCents: 500,
    totalCents: 5900,
  });
  assert.equal(
    calculateBookingPrice(
      "18.25",
      startAt,
      new Date("2027-01-10T12:00:00.000Z"),
    ).days,
    1,
  );
  assert.equal(decimalFromCents(5900), "59.00");
  assert.throws(
    () => calculateBookingPrice("18.001", startAt, endAt),
    RangeError,
  );
  assert.throws(
    () => calculateBookingPrice("18.00", endAt, startAt),
    RangeError,
  );
});

test("date conflicts use half-open overlap and include blocked dates", () => {
  const middle = new Date("2027-01-12T00:00:00.000Z");
  const boundary = new Date("2027-01-13T00:00:00.000Z");
  assert.equal(
    overlaps({ startAt, endAt }, { startAt: boundary, endAt }),
    false,
  );
  assert.equal(overlaps({ startAt, endAt }, { startAt: middle, endAt }), true);
  assert.equal(
    hasDateConflict(
      { startAt, endAt },
      [],
      [{ startAt: middle, endAt: new Date("2027-01-14T00:00:00.000Z") }],
    ),
    true,
  );
});

test("role and booking ownership guards enforce rider and renter capabilities", () => {
  assert.equal(canRequestBooking("rider"), true);
  assert.equal(canRequestBooking("renter"), false);
  assert.equal(canManageListings("renter"), true);
  assert.equal(canManageListings("rider"), false);
  assert.equal(canAccessBooking("rider-id", "rider-id", "owner-id"), true);
  assert.equal(canAccessBooking("stranger-id", "rider-id", "owner-id"), false);
});

test("booking transitions require approval, payment, and completion dates", () => {
  const approved = transitionBooking(
    requested,
    "approve",
    "renter",
    new Date("2027-01-01T00:00:00.000Z"),
  );
  assert.equal(approved.ok, true);
  if (!approved.ok) return;
  assert.equal(approved.booking.status, "requested");
  assert.ok(approved.booking.approvedAt);

  assert.equal(
    transitionBooking(requested, "payment-succeeded", "rider", startAt).ok,
    false,
  );
  const confirmed = transitionBooking(
    approved.booking,
    "payment-succeeded",
    "rider",
    startAt,
  );
  assert.equal(confirmed.ok, true);
  if (!confirmed.ok) return;
  assert.equal(
    transitionBooking(confirmed.booking, "complete", "renter", startAt).ok,
    false,
  );
  assert.equal(
    transitionBooking(confirmed.booking, "complete", "renter", endAt).ok,
    true,
  );
});

test("reviews require a completed booking and the other participant", () => {
  const booking = {
    status: "completed" as const,
    riderId: "rider-id",
    ownerId: "owner-id",
  };
  assert.equal(canReviewBooking(booking, "rider-id", "owner-id", []), true);
  assert.equal(canReviewBooking(booking, "rider-id", "stranger-id", []), false);
  assert.equal(
    canReviewBooking(booking, "rider-id", "owner-id", ["rider-id"]),
    false,
  );
});

test("payment approval label disappears once the booking is confirmed", () => {
  const approvedAt = new Date("2027-01-01T00:00:00.000Z");
  assert.equal(bookingStatusLabel("requested", approvedAt), "awaiting payment");
  assert.equal(bookingStatusLabel("confirmed", approvedAt), "confirmed");
  assert.equal(bookingStatusLabel("requested", null), "requested");
});
