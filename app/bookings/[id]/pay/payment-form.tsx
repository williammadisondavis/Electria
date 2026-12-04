"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { formatMoney } from "@/lib/listing-view";

type Booking = {
  id: string;
  status: string;
  approvedAt: string | null;
  totalAmount: string;
  isRider: boolean;
  listingTitle: string;
};

export default function PaymentForm({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/bookings/${encodeURIComponent(bookingId)}`)
      .then(async (response) => {
        const result = (await response.json()) as {
          booking?: Booking;
          error?: string;
        };
        if (!response.ok || !result.booking) {
          throw new Error(result.error ?? "Unable to load this booking.");
        }
        setBooking(result.booking);
      })
      .catch((cause: unknown) => {
        setError(
          cause instanceof Error
            ? cause.message
            : "Unable to load this booking.",
        );
      })
      .finally(() => setLoaded(true));
  }, [bookingId]);

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    const fields = new FormData(event.currentTarget);
    try {
      const response = await fetch(
        `/api/bookings/${encodeURIComponent(bookingId)}/pay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cardNumber: fields.get("cardNumber") }),
        },
      );
      const result = (await response.json()) as {
        message?: string;
        error?: string;
      };
      if (!response.ok) {
        setError(result.error ?? "Payment could not be processed.");
        return;
      }
      if (result.message?.startsWith("Payment failed.")) {
        setError(result.message);
        return;
      }
      setNotice(result.message ?? "Payment succeeded.");
      router.push(`/bookings/${encodeURIComponent(bookingId)}`);
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!loaded)
    return (
      <main className="container page">
        <p role="status">Loading payment…</p>
      </main>
    );
  if (
    !booking ||
    !booking.isRider ||
    booking.status !== "requested" ||
    !booking.approvedAt
  ) {
    return (
      <main className="container page">
        <div className="empty">
          <h1>Payment unavailable</h1>
          <p className="error" role="alert">
            {error || "Only the rider can pay after the owner approves."}
          </p>
          <Link
            className="button"
            href={`/bookings/${encodeURIComponent(bookingId)}`}
          >
            Back to booking
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container page">
      <Link
        className="text-link"
        href={`/bookings/${encodeURIComponent(bookingId)}`}
      >
        ← Back to booking
      </Link>
      <section
        className="panel flow"
        style={{ maxWidth: 560, margin: "2rem auto" }}
      >
        <p className="eyebrow">Simulated test mode</p>
        <h1>Pay for {booking.listingTitle}</h1>
        <p className="muted">
          Test gateway only — no real payment will be charged.
        </p>
        <p>
          Total due: <strong>{formatMoney(booking.totalAmount)}</strong>
        </p>
        <p className="notice">
          Use 4242 4242 4242 4242 for success. Any other 16-digit number is
          declined.
        </p>
        <form className="flow" onSubmit={pay}>
          <label className="field">
            Test card number
            <input
              name="cardNumber"
              inputMode="numeric"
              autoComplete="cc-number"
              required
              maxLength={23}
              placeholder="4242 4242 4242 4242"
            />
          </label>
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
          <button className="button" type="submit" disabled={submitting}>
            {submitting ? "Processing…" : "Pay"}
          </button>
        </form>
      </section>
    </main>
  );
}
