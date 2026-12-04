"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { bookingStatusLabel } from "@/lib/bookings";
import { formatMoney } from "@/lib/listing-view";
import styles from "./bookings.module.css";

type Booking = {
  id: string;
  startAt: string;
  endAt: string;
  status: "requested" | "confirmed" | "completed" | "cancelled";
  approvedAt: string | null;
  totalAmount: string;
  listingId: string;
  listingTitle: string;
  ownerDisplayName: string;
  riderDisplayName: string;
  isRider: boolean;
};

type Message = {
  id: string;
  body: string;
  sentAt: string;
  senderDisplayName: string;
  isMine: boolean;
};

const filters = [
  "all",
  "requested",
  "confirmed",
  "completed",
  "cancelled",
] as const;

function dateRange(start: string, end: string) {
  const date = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${date.format(new Date(start))} – ${date.format(new Date(end))}`;
}

export default function RiderBookings({
  preferredId,
}: {
  preferredId: string;
}) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const [selectedId, setSelectedId] = useState(preferredId);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/bookings")
      .then(async (response) => {
        const result = (await response.json()) as {
          bookings?: Booking[];
          error?: string;
        };
        if (!response.ok)
          throw new Error(result.error ?? "Unable to load bookings.");
        setBookings(result.bookings ?? []);
      })
      .catch((cause: unknown) => {
        setError(
          cause instanceof Error ? cause.message : "Unable to load bookings.",
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(
    () =>
      bookings.filter(
        (booking) => filter === "all" || booking.status === filter,
      ),
    [bookings, filter],
  );
  const selected =
    visible.find((booking) => booking.id === selectedId) ?? visible[0];

  return (
    <main className="container page">
      <div className="page-heading">
        <h1>My bookings</h1>
        <p className="muted">Track your rides and incoming renter requests.</p>
      </div>
      <div
        className={styles.filters}
        role="group"
        aria-label="Filter bookings by status"
      >
        {filters.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={filter === name}
            onClick={() => setFilter(name)}
          >
            {name[0].toUpperCase() + name.slice(1)}
          </button>
        ))}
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
      {loading ? (
        <p role="status">Loading bookings…</p>
      ) : !error && !selected ? (
        <div className="empty">
          <h2>
            {filter === "all" ? "No bookings yet" : `No ${filter} bookings`}
          </h2>
          <button
            className="button secondary"
            type="button"
            onClick={() => setFilter("all")}
          >
            Show all bookings
          </button>
        </div>
      ) : !error && selected ? (
        <div className={styles.grid}>
          <section aria-label="Booking list" className={styles.list}>
            {visible.map((booking) => (
              <button
                key={booking.id}
                type="button"
                className={styles.item}
                aria-pressed={booking.id === selected.id}
                onClick={() => setSelectedId(booking.id)}
              >
                <span className={styles.summary}>
                  <strong>{booking.listingTitle}</strong>
                  <span className="muted">
                    {dateRange(booking.startAt, booking.endAt)}
                  </span>
                </span>
                <span className="status" data-state={booking.status}>
                  {bookingStatusLabel(booking.status, booking.approvedAt)}
                </span>
              </button>
            ))}
          </section>

          <section
            className={"panel flow " + styles.details}
            aria-label="Selected booking"
          >
            <div className={styles.detailHeading}>
              <h2>{selected.listingTitle}</h2>
              <span className="status" data-state={selected.status}>
                {selected.status}
              </span>
            </div>
            <dl className={styles.facts}>
              <div>
                <dt>Pickup and return</dt>
                <dd>{dateRange(selected.startAt, selected.endAt)}</dd>
              </div>
              <div>
                <dt>{selected.isRider ? "Owner" : "Rider"}</dt>
                <dd>
                  {selected.isRider
                    ? selected.ownerDisplayName
                    : selected.riderDisplayName}
                </dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd>{formatMoney(selected.totalAmount)}</dd>
              </div>
            </dl>
            <div className="flow">
              <Link
                className="text-link"
                href={"/listings/" + selected.listingId}
              >
                View listing
              </Link>
              <Link
                className="button secondary"
                href={"/bookings/" + selected.id}
              >
                Open booking details
              </Link>
            </div>
            <MessageThread
              key={selected.id}
              bookingId={selected.id}
              contactName={
                selected.isRider
                  ? selected.ownerDisplayName
                  : selected.riderDisplayName
              }
            />
          </section>
        </div>
      ) : null}
    </main>
  );
}

function MessageThread({
  bookingId,
  contactName,
}: {
  bookingId: string;
  contactName: string;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch(`/api/bookings/${bookingId}/messages`)
        .then(async (response) => {
          const result = (await response.json()) as {
            messages?: Message[];
            error?: string;
          };
          if (!response.ok)
            throw new Error(result.error ?? "Unable to load messages.");
          if (active) {
            setMessages(result.messages ?? []);
            setError("");
          }
        })
        .catch((cause: unknown) => {
          if (active)
            setError(
              cause instanceof Error
                ? cause.message
                : "Unable to load messages.",
            );
        });
    };
    load();
    const timer = window.setInterval(load, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [bookingId]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    try {
      const response = await fetch(`/api/bookings/${bookingId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const result = (await response.json()) as {
        message?: Message;
        error?: string;
      };
      const newMessage = result.message;
      if (!response.ok || !newMessage) {
        setError(result.error ?? "Unable to send message.");
        return;
      }
      setMessages((current) => [...current, newMessage]);
      setDraft("");
      setError("");
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  }

  return (
    <section
      className={"flow " + styles.thread}
      aria-labelledby="messages-heading"
    >
      <h3 id="messages-heading">Messages with {contactName}</h3>
      <div className={styles.bubbles} role="log" aria-label="Booking messages">
        {messages.length === 0 && <p className="muted">No messages yet.</p>}
        {messages.map((message) => (
          <div
            key={message.id}
            className={styles.bubble}
            data-from={message.isMine ? "rider" : "owner"}
          >
            <strong>
              {message.isMine ? "You" : message.senderDisplayName}
            </strong>
            <p>{message.body}</p>
          </div>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <form onSubmit={send} className={styles.compose}>
        <label className="field">
          Message
          <input
            type="text"
            maxLength={2000}
            placeholder="Ask about pickup"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <button className="button" type="submit" disabled={!draft.trim()}>
          Send
        </button>
      </form>
    </section>
  );
}
