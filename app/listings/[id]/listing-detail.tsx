"use client";

import Image from "next/image";
import Link from "next/link";
import { getSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { calculateBookingPrice, decimalFromCents } from "@/lib/bookings";
import { categoryImages, formatMoney } from "@/lib/listing-view";
import styles from "./listing.module.css";

type Listing = {
  id: string;
  title: string;
  dailyRate: string;
  currency: string;
  city: string;
  address: string;
  area: string;
  category: keyof typeof categoryImages;
  brand: string;
  model: string;
  modelYear: number | null;
  description: string;
  condition: string;
  ownerDisplayName: string;
  averageRating: number | null;
  reviewCount: number;
  photos: { photoUrl: string; isCover: boolean }[];
};

function isListing(value: unknown): value is Listing {
  return (
    !!value &&
    typeof value === "object" &&
    "id" in value &&
    "dailyRate" in value
  );
}

export default function ListingDetail({ id }: { id: string }) {
  const router = useRouter();
  const [listingResponse, setListingResponse] = useState<{
    id: string;
    listing: Listing | null;
    error: string;
  } | null>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const currentListingResponse =
    listingResponse?.id === id ? listingResponse : null;
  const listing = currentListingResponse?.listing ?? null;
  const loading = currentListingResponse === null;
  const loadError = currentListingResponse?.error ?? "";

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/listings/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = (await response.json()) as {
          listing?: unknown;
          error?: string;
        };
        if (!response.ok || !isListing(result.listing)) {
          throw new Error(result.error ?? "Unable to load this ride.");
        }
        setListingResponse({ id, listing: result.listing, error: "" });
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError")
          return;
        setListingResponse({
          id,
          listing: null,
          error:
            cause instanceof Error
              ? cause.message
              : "Unable to load this ride.",
        });
      });
    return () => controller.abort();
  }, [id]);

  const estimate = useMemo(() => {
    if (!listing || !start || !end) return null;
    try {
      return calculateBookingPrice(
        listing.dailyRate,
        new Date(`${start}T00:00:00.000Z`),
        new Date(`${end}T00:00:00.000Z`),
      );
    } catch {
      return null;
    }
  }, [listing, start, end]);

  async function requestBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!listing) return;
    setError("");
    const dates = new FormData(event.currentTarget);
    const pickup = String(dates.get("pickup") ?? "");
    const returns = String(dates.get("return") ?? "");
    if (!pickup || !returns || returns <= pickup) {
      setError("Choose a return date after the pickup date.");
      return;
    }
    if (pickup <= new Date().toISOString().slice(0, 10)) {
      setError("Pickup must be a future date.");
      return;
    }

    let session;
    try {
      session = await getSession();
    } catch {
      setError("Unable to verify your sign-in. Please try again.");
      return;
    }
    if (!session?.user?.id) {
      router.push(
        `/signup?callbackUrl=${encodeURIComponent(`/listings/${id}`)}`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          startAt: `${pickup}T12:00:00.000Z`,
          endAt: `${returns}T12:00:00.000Z`,
        }),
      });
      const result = (await response.json()) as {
        booking?: { id: string };
        error?: string;
      };
      if (!response.ok || !result.booking) {
        setError(result.error ?? "Unable to request this ride.");
        return;
      }
      router.push(`/bookings?booking=${encodeURIComponent(result.booking.id)}`);
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="container page">
        <p role="status">Loading ride…</p>
      </main>
    );
  }
  if (!listing) {
    return (
      <main className="container page">
        <div className="empty">
          <h1>Ride unavailable</h1>
          <p className="muted">
            {loadError || "This listing may have been paused or removed."}
          </p>
          <Link className="button" href="/browse">
            Browse other rides
          </Link>
        </div>
      </main>
    );
  }

  const coverPhoto = listing.photos.find((photo) => photo.isCover)?.photoUrl;

  return (
    <main className="container page">
      <Link className="text-link" href="/browse">
        ← Back to browse
      </Link>
      <div className={styles.grid}>
        <section className={styles.details} aria-labelledby="ride-title">
          <div className={styles.image} data-category={listing.category}>
            <Image
              src={coverPhoto ?? categoryImages[listing.category]}
              alt={`${listing.category} example`}
              fill
              preload
              unoptimized
              sizes="(max-width: 800px) 95vw, 60vw"
            />
          </div>
          <div className="flow">
            <p className="eyebrow">
              {listing.category} · {listing.city}
            </p>
            <h1 id="ride-title">{listing.title}</h1>
            <p className="muted">{listing.description}</p>
            <dl className={styles.facts}>
              <div>
                <dt>Pickup area</dt>
                <dd>
                  {listing.area}, {listing.city}
                </dd>
              </div>
              <div>
                <dt>Owner</dt>
                <dd>{listing.ownerDisplayName}</dd>
              </div>
              <div>
                <dt>Vehicle</dt>
                <dd>
                  {listing.brand} {listing.model}
                  {listing.modelYear ? ` · ${listing.modelYear}` : ""}
                </dd>
              </div>
              <div>
                <dt>Condition</dt>
                <dd>{listing.condition}</dd>
              </div>
              {listing.averageRating !== null && (
                <div>
                  <dt>Rating</dt>
                  <dd>
                    ★ {listing.averageRating.toFixed(1)} ({listing.reviewCount}{" "}
                    reviews)
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </section>

        <aside
          className={"panel flow " + styles.booking}
          aria-labelledby="request-title"
        >
          <div className={styles.price}>
            <strong>{formatMoney(listing.dailyRate)}</strong>{" "}
            <span className="muted">/ day</span>
          </div>
          <h2 id="request-title">Request this ride</h2>
          <form className="flow" onSubmit={requestBooking} noValidate>
            <div className="field-row">
              <label className="field">
                Pickup date
                <input
                  type="date"
                  required
                  name="pickup"
                  value={start}
                  onChange={(event) => {
                    setStart(event.target.value);
                    setError("");
                  }}
                />
              </label>
              <label className="field">
                Return date
                <input
                  type="date"
                  required
                  min={start || undefined}
                  name="return"
                  value={end}
                  onChange={(event) => {
                    setEnd(event.target.value);
                    setError("");
                  }}
                />
              </label>
            </div>
            {estimate && (
              <dl className={styles.cost} aria-label="Estimated price">
                <div>
                  <dt>
                    {estimate.days} {estimate.days === 1 ? "day" : "days"} ×{" "}
                    {formatMoney(listing.dailyRate)}
                  </dt>
                  <dd>
                    {formatMoney(
                      decimalFromCents(estimate.dailyRateCents * estimate.days),
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Service fee</dt>
                  <dd>
                    {formatMoney(decimalFromCents(estimate.serviceFeeCents))}
                  </dd>
                </div>
                <div>
                  <dt>Estimated total</dt>
                  <dd>{formatMoney(decimalFromCents(estimate.totalCents))}</dd>
                </div>
              </dl>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="button" type="submit" disabled={submitting}>
              {submitting ? "Requesting…" : "Request to book"}
            </button>
          </form>
        </aside>
      </div>
    </main>
  );
}
