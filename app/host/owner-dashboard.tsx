"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { formatMoney, vehicleCategories } from "@/lib/listing-view";
import styles from "./host.module.css";

type Block = {
  id: string;
  startAt: string;
  endAt: string;
  reason: string | null;
};
type HostBooking = {
  id: string;
  status: "requested" | "confirmed" | "completed" | "cancelled";
  approvedAt: string | null;
  startAt: string;
  endAt: string;
  totalAmount: string;
  riderId: string;
  riderDisplayName: string;
};
type HostListing = {
  id: string;
  vehicleId: string;
  title: string;
  dailyRate: string;
  status: "active" | "paused";
  city: string;
  address: string;
  area: string;
  category: string;
  brand: string;
  model: string;
  modelYear: number | null;
  allowedUse: string;
  condition: string;
  description: string;
  photos: { photoUrl: string; isCover: boolean }[];
  blocks: Block[];
  bookings: HostBooking[];
};

type ListingInput = {
  category: string;
  brand: string;
  model: string;
  modelYear: string;
  allowedUse: string;
  condition: string;
  description: string;
  title: string;
  dailyRate: string;
  city: string;
  address: string;
  area: string;
  photoUrl: string;
};

function formatRange(startAt: string, endAt: string) {
  const date = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${date.format(new Date(startAt))} – ${date.format(new Date(endAt))}`;
}

export default function OwnerDashboard() {
  const [listings, setListings] = useState<HostListing[]>([]);
  const [editing, setEditing] = useState<HostListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    fetch("/api/host/listings")
      .then(async (response) => {
        const result = (await response.json()) as {
          listings?: HostListing[];
          error?: string;
        };
        if (!response.ok)
          throw new Error(result.error ?? "Unable to load host dashboard.");
        setListings(result.listings ?? []);
      })
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error
            ? cause.message
            : "Unable to load host dashboard.",
        ),
      )
      .finally(() => setLoading(false));
  }, [refresh]);

  async function saveListing(value: ListingInput) {
    try {
      const response = await fetch(
        editing
          ? `/api/host/listings/${encodeURIComponent(editing.id)}`
          : "/api/host/listings",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(value),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Unable to save listing.");
        return;
      }
      setError("");
      setNotice(editing ? "Listing updated." : "Listing published.");
      setEditing(null);
      setRefresh((current) => current + 1);
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  }

  async function toggleListing(listing: HostListing) {
    const action = listing.status === "active" ? "pause" : "publish";
    try {
      const response = await fetch(
        `/api/host/listings/${encodeURIComponent(listing.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Unable to update listing.");
        return;
      }
      setError("");
      setNotice(action === "pause" ? "Listing paused." : "Listing published.");
      setRefresh((current) => current + 1);
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  }

  async function decide(bookingId: string, action: "approve" | "decline") {
    try {
      const response = await fetch(
        `/api/bookings/${encodeURIComponent(bookingId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Unable to update booking request.");
        return;
      }
      setError("");
      setNotice(
        action === "approve"
          ? "Request approved; the rider can now pay."
          : "Request declined.",
      );
      setRefresh((current) => current + 1);
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  }

  if (loading)
    return (
      <main className="container page">
        <p role="status">Loading host dashboard…</p>
      </main>
    );

  return (
    <main className="container page">
      <div className="page-heading">
        <h1>Rent out your ride</h1>
        <p className="muted">
          Manage vehicles, listings, availability, and booking requests.
        </p>
      </div>
      {error && (
        <div className="empty">
          <p className="error" role="alert">
            {error}
          </p>
          {error.startsWith("Log in") && (
            <Link className="button" href="/login">
              Log in
            </Link>
          )}
        </div>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <div className={styles.columns}>
        <div className="flow">
          <section className="panel flow" aria-labelledby="my-listings">
            <h2 id="my-listings">My vehicles and listings</h2>
            {listings.length === 0 && (
              <p className="muted">
                No listings yet. Create your first vehicle below.
              </p>
            )}
            <div className={styles.rows}>
              {listings.map((listing) => (
                <article className={styles.row} key={listing.id}>
                  <div>
                    <h3>{listing.title}</h3>
                    <p className={"muted " + styles.small}>
                      {listing.category} · {listing.brand} {listing.model} ·{" "}
                      {formatMoney(listing.dailyRate)}/day · {listing.city}
                    </p>
                  </div>
                  <div className={styles.actions}>
                    <span className="status" data-state={listing.status}>
                      {listing.status}
                    </span>
                    <button
                      className="button secondary"
                      type="button"
                      onClick={() => setEditing(listing)}
                    >
                      Edit
                    </button>
                    <button
                      className="button secondary"
                      type="button"
                      onClick={() => toggleListing(listing)}
                    >
                      {listing.status === "active" ? "Pause" : "Publish"}
                    </button>
                  </div>
                  <Availability
                    listing={listing}
                    onChange={() => setRefresh((current) => current + 1)}
                  />
                </article>
              ))}
            </div>
          </section>
          <section className="panel flow" aria-labelledby="booking-requests">
            <h2 id="booking-requests">Booking requests</h2>
            {listings.flatMap((listing) =>
              listing.bookings.map((booking) => ({ listing, booking })),
            ).length === 0 && <p className="muted">No booking requests yet.</p>}
            <div className={styles.rows}>
              {listings.flatMap((listing) =>
                listing.bookings.map((booking) => (
                  <article className={styles.row} key={booking.id}>
                    <div>
                      <h3>{listing.title}</h3>
                      <p className={"muted " + styles.small}>
                        {booking.riderDisplayName} ·{" "}
                        {formatRange(booking.startAt, booking.endAt)} ·{" "}
                        {formatMoney(booking.totalAmount)}
                      </p>
                    </div>
                    <div className={styles.actions}>
                      <span className="status" data-state={booking.status}>
                        {booking.approvedAt
                          ? "awaiting payment"
                          : booking.status}
                      </span>
                      {booking.status === "requested" && (
                        <>
                          {!booking.approvedAt && (
                            <button
                              className="button"
                              type="button"
                              onClick={() => decide(booking.id, "approve")}
                            >
                              Approve
                            </button>
                          )}
                          <button
                            className="button secondary"
                            type="button"
                            onClick={() => decide(booking.id, "decline")}
                          >
                            Decline
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                )),
              )}
            </div>
          </section>
        </div>
        <ListingForm
          key={editing?.id ?? "new"}
          listing={editing}
          onSave={saveListing}
          onCancel={() => setEditing(null)}
        />
      </div>
    </main>
  );
}

function ListingForm({
  listing,
  onSave,
  onCancel,
}: {
  listing: HostListing | null;
  onSave: (value: ListingInput) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (name: keyof ListingInput) =>
      String(fields.get(name) ?? "").trim();
    const dailyRate = value("dailyRate");
    if (
      !/^\d{1,4}(?:\.\d{1,2})?$/.test(dailyRate) ||
      Number(dailyRate) < 1 ||
      Number(dailyRate) > 1000
    ) {
      setError("Enter a daily rate between $1 and $1,000.");
      return;
    }
    const input: ListingInput = {
      category: value("category"),
      brand: value("brand"),
      model: value("model"),
      modelYear: value("modelYear"),
      allowedUse: value("allowedUse"),
      condition: value("condition"),
      description: value("description"),
      title: value("title"),
      dailyRate,
      city: value("city"),
      address: value("address"),
      area: value("area"),
      photoUrl: value("photoUrl"),
    };
    if (
      !input.category ||
      !input.brand ||
      !input.model ||
      !input.allowedUse ||
      !input.condition ||
      !input.description ||
      !input.title ||
      !input.city ||
      !input.address
    ) {
      setError("Complete all required vehicle and listing fields.");
      return;
    }
    onSave(input);
  }

  return (
    <section className="panel flow" aria-labelledby="listing-form-title">
      <h2 id="listing-form-title">
        {listing ? "Edit vehicle and listing" : "New vehicle and listing"}
      </h2>
      <form className="flow" onSubmit={submit}>
        <div className="field-row">
          <label className="field">
            Vehicle type
            <select
              name="category"
              defaultValue={listing?.category ?? vehicleCategories[0]}
            >
              {vehicleCategories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Condition
            <select
              name="condition"
              defaultValue={listing?.condition ?? "good"}
            >
              <option value="excellent">Excellent</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
            </select>
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            Brand
            <input
              name="brand"
              required
              maxLength={100}
              defaultValue={listing?.brand}
            />
          </label>
          <label className="field">
            Model
            <input
              name="model"
              required
              maxLength={80}
              defaultValue={listing?.model}
            />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            Year
            <input
              name="modelYear"
              type="number"
              min="1900"
              max="2100"
              defaultValue={listing?.modelYear ?? ""}
            />
          </label>
          <label className="field">
            Allowed use
            <select
              name="allowedUse"
              defaultValue={listing?.allowedUse ?? "both"}
            >
              <option value="both">Rental and personal use</option>
              <option value="rental">Rental only</option>
              <option value="personal">Personal use only</option>
            </select>
          </label>
        </div>
        <label className="field">
          Description
          <textarea
            name="description"
            rows={3}
            maxLength={5000}
            required
            defaultValue={listing?.description}
          />
        </label>
        <label className="field">
          Listing title
          <input
            name="title"
            required
            maxLength={120}
            defaultValue={listing?.title}
          />
        </label>
        <div className="field-row">
          <label className="field">
            Daily rate ($)
            <input
              name="dailyRate"
              type="number"
              min="1"
              max="1000"
              step="0.01"
              required
              defaultValue={listing?.dailyRate}
            />
          </label>
          <label className="field">
            Pickup city
            <input
              name="city"
              required
              maxLength={80}
              defaultValue={listing?.city}
            />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            Pickup area
            <input
              name="area"
              required
              maxLength={120}
              defaultValue={listing?.area}
            />
          </label>
          <label className="field">
            Pickup address
            <input
              name="address"
              required
              maxLength={255}
              defaultValue={listing?.address}
            />
          </label>
        </div>
        <label className="field">
          Photo URL (optional)
          <input
            name="photoUrl"
            type="url"
            maxLength={500}
            placeholder="Uses a bundled category image by default"
            defaultValue={
              listing?.photos.find((photo) => photo.isCover)?.photoUrl
            }
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className={styles.formActions}>
          <button className="button" type="submit">
            {listing ? "Save changes" : "Publish listing"}
          </button>
          {listing && (
            <button
              className="button secondary"
              type="button"
              onClick={onCancel}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function Availability({
  listing,
  onChange,
}: {
  listing: HostListing;
  onChange: () => void;
}) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function addBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const start = String(fields.get("startAt") ?? "");
    const end = String(fields.get("endAt") ?? "");
    if (!start || !end || end <= start) {
      setError("The end date must be after the start date.");
      return;
    }
    try {
      const response = await fetch(
        `/api/host/listings/${encodeURIComponent(listing.id)}/availability`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startAt: `${start}T12:00:00.000Z`,
            endAt: `${end}T12:00:00.000Z`,
            reason: fields.get("reason"),
          }),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Unable to block dates.");
        return;
      }
      setError("");
      setNotice("Dates blocked.");
      form.reset();
      onChange();
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  }

  async function removeBlock(id: string) {
    try {
      const response = await fetch(
        `/api/host/availability/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Unable to remove dates.");
        return;
      }
      setError("");
      setNotice("");
      onChange();
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  }

  return (
    <section className="flow" aria-label={`Availability for ${listing.title}`}>
      <h3>Availability</h3>
      {listing.blocks.map((block) => (
        <div className={styles.row} key={block.id}>
          <span>{formatRange(block.startAt, block.endAt)}</span>
          <button
            className="button secondary"
            type="button"
            onClick={() => removeBlock(block.id)}
          >
            Remove
          </button>
        </div>
      ))}
      {listing.blocks.length === 0 && (
        <p className="muted">No dates blocked.</p>
      )}
      <form className="flow" onSubmit={addBlock}>
        <div className="field-row">
          <label className="field">
            Block from
            <input type="date" name="startAt" required />
          </label>
          <label className="field">
            Block until
            <input type="date" name="endAt" required />
          </label>
        </div>
        <label className="field">
          Reason (optional)
          <input name="reason" maxLength={120} />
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
        <button className="button secondary" type="submit">
          Block dates
        </button>
      </form>
    </section>
  );
}
