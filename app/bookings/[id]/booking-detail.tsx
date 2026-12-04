"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { formatMoney } from "@/lib/listing-view";

type Booking = {
  id: string;
  riderId: string;
  ownerId: string;
  startAt: string;
  endAt: string;
  status: "requested" | "confirmed" | "completed" | "cancelled";
  approvedAt: string | null;
  dailyRate: string;
  serviceFee: string;
  totalAmount: string;
  listingId: string;
  listingTitle: string;
  city: string;
  area: string;
  ownerDisplayName: string;
  riderDisplayName: string;
  isRider: boolean;
  isOwner: boolean;
  canComplete: boolean;
  canCancel: boolean;
  reviewedByMe: boolean;
  reviews: {
    rating: number;
    comment: string | null;
    reviewerDisplayName: string;
  }[];
};

function displayDateRange(startAt: string, endAt: string) {
  const date = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${date.format(new Date(startAt))} – ${date.format(new Date(endAt))}`;
}

export default function BookingDetail({ id }: { id: string }) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loadedId, setLoadedId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/bookings/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = (await response.json()) as {
          booking?: Booking;
          error?: string;
        };
        if (!response.ok || !result.booking) {
          throw new Error(result.error ?? "Unable to load this booking.");
        }
        setBooking(result.booking);
        setLoadedId(id);
        setError("");
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError")
          return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Unable to load this booking.",
        );
        setLoadedId(id);
      });
    return () => controller.abort();
  }, [id, refresh]);

  async function updateBooking(action: "cancel" | "complete") {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Unable to update this booking.");
        return;
      }
      setNotice(
        action === "cancel"
          ? "Booking cancelled."
          : "Booking marked completed.",
      );
      setRefresh((value) => value + 1);
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    try {
      const response = await fetch(
        `/api/bookings/${encodeURIComponent(id)}/reviews`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rating: Number(fields.get("rating")),
            comment: String(fields.get("comment") ?? ""),
          }),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Unable to submit review.");
        return;
      }
      setError("");
      setNotice("Review submitted.");
      setRefresh((value) => value + 1);
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  }

  if (loadedId !== id) {
    return (
      <main className="container page">
        <p role="status">Loading booking…</p>
      </main>
    );
  }
  if (!booking) {
    return (
      <main className="container page">
        <div className="empty">
          <h1>Booking unavailable</h1>
          <p className="error" role="alert">
            {error}
          </p>
          <Link className="button" href="/bookings">
            Back to bookings
          </Link>
        </div>
      </main>
    );
  }

  const progress = ["requested", "confirmed", "completed"];
  const currentStep =
    booking.status === "cancelled" ? -1 : progress.indexOf(booking.status);

  return (
    <main className="container page">
      <Link className="text-link" href="/bookings">
        ← Back to bookings
      </Link>
      <div className="page-heading">
        <p className="eyebrow">
          {booking.city} · {booking.area}
        </p>
        <h1>{booking.listingTitle}</h1>
        <p className="muted">
          {displayDateRange(booking.startAt, booking.endAt)}
        </p>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <section className="panel flow" aria-label="Booking progress">
        <h2>Booking progress</h2>
        {booking.status === "cancelled" ? (
          <p className="status" data-state="cancelled">
            Cancelled
          </p>
        ) : (
          <ol className="flow">
            {progress.map((step, index) => (
              <li
                key={step}
                aria-current={index === currentStep ? "step" : undefined}
              >
                <span
                  className="status"
                  data-state={index <= currentStep ? "confirmed" : "requested"}
                >
                  {index <= currentStep ? "✓ " : ""}
                  {step[0].toUpperCase() + step.slice(1)}
                </span>
                {step === "requested" &&
                  booking.status === "requested" &&
                  booking.approvedAt && (
                    <span className="muted"> · Approved, awaiting payment</span>
                  )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="panel flow" style={{ maxWidth: 720 }}>
        <h2>Price breakdown</h2>
        <dl className="facts">
          <div>
            <dt>Daily rate</dt>
            <dd>{formatMoney(booking.dailyRate)}</dd>
          </div>
          <div>
            <dt>Service fee</dt>
            <dd>{formatMoney(booking.serviceFee)}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>
              <strong>{formatMoney(booking.totalAmount)}</strong>
            </dd>
          </div>
        </dl>
        <p className="muted">
          {booking.isRider
            ? `Owner: ${booking.ownerDisplayName}`
            : `Rider: ${booking.riderDisplayName}`}
        </p>
        <div className="field-row">
          <Link
            className="button secondary"
            href={`/bookings?booking=${encodeURIComponent(id)}`}
          >
            Open messages
          </Link>
          {booking.isRider &&
            booking.status === "requested" &&
            booking.approvedAt && (
              <Link
                className="button"
                href={`/bookings/${encodeURIComponent(id)}/pay`}
              >
                Pay now
              </Link>
            )}
          {booking.canCancel && (
            <button
              className="button secondary"
              type="button"
              onClick={() => updateBooking("cancel")}
            >
              Cancel booking
            </button>
          )}
          {booking.isOwner && booking.status === "confirmed" && (
            <button
              className="button"
              type="button"
              disabled={!booking.canComplete}
              onClick={() => updateBooking("complete")}
            >
              Mark as completed
            </button>
          )}
        </div>
      </div>

      {booking.status === "completed" && (
        <section className="panel flow" style={{ maxWidth: 720 }}>
          <h2>Reviews</h2>
          {booking.reviews.map((review, index) => (
            <div
              className="flow"
              key={`${review.reviewerDisplayName}-${index}`}
            >
              <strong>
                {review.reviewerDisplayName} · {review.rating}/5
              </strong>
              {review.comment && <p>{review.comment}</p>}
            </div>
          ))}
          {booking.reviewedByMe ? (
            <p className="notice">You have reviewed this booking.</p>
          ) : (
            <form className="flow" onSubmit={submitReview}>
              <label className="field">
                Rating
                <select name="rating" defaultValue="5">
                  {[5, 4, 3, 2, 1].map((rating) => (
                    <option key={rating} value={rating}>
                      {rating}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Comment (optional)
                <textarea name="comment" rows={3} maxLength={2000} />
              </label>
              <button className="button" type="submit">
                Leave review
              </button>
            </form>
          )}
        </section>
      )}
    </main>
  );
}
