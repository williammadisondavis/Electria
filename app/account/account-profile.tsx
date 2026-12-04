"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Account = {
  full_name: string;
  role: string;
  home_city: string | null;
  phone: string | null;
  average_rating: number | null;
  review_count: number;
  reviews: {
    rating: number;
    comment: string | null;
    created_at: string;
    reviewer_display_name: string;
  }[];
};

export default function AccountProfile() {
  const [account, setAccount] = useState<Account | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/account")
      .then(async (response) => {
        const result = (await response.json()) as {
          user?: Account;
          error?: string;
        };
        if (!response.ok || !result.user)
          throw new Error(result.error ?? "Unable to load account.");
        setAccount(result.user);
      })
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error ? cause.message : "Unable to load account.",
        ),
      )
      .finally(() => setLoaded(true));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fields.get("fullName"),
          homeCity: fields.get("homeCity"),
          phone: fields.get("phone"),
        }),
      });
      const result = (await response.json()) as {
        user?: Partial<Account>;
        error?: string;
      };
      if (!response.ok || !result.user) {
        setError(result.error ?? "Unable to save profile.");
        return;
      }
      setAccount((current) =>
        current ? { ...current, ...result.user } : current,
      );
      setError("");
      setNotice("Profile updated.");
    } catch {
      setError("Unable to reach the server. Please try again.");
    }
  }

  if (!loaded)
    return (
      <main className="container page">
        <p role="status">Loading account…</p>
      </main>
    );
  if (!account) {
    return (
      <main className="container page">
        <div className="empty">
          <h1>Account</h1>
          <p className="error" role="alert">
            {error}
          </p>
          {error.startsWith("Log in") && (
            <Link className="button" href="/login">
              Log in
            </Link>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="container page">
      <div className="page-heading">
        <p className="eyebrow">{account.role}</p>
        <h1>Your account</h1>
        <p className="muted">
          {account.average_rating === null
            ? "No reviews yet"
            : `★ ${account.average_rating.toFixed(1)} average · ${account.review_count} reviews`}
        </p>
      </div>
      <section className="panel flow" style={{ maxWidth: 620 }}>
        <h2>Profile</h2>
        <form className="flow" onSubmit={save}>
          <label className="field">
            Full name
            <input
              name="fullName"
              required
              maxLength={100}
              defaultValue={account.full_name}
            />
          </label>
          <label className="field">
            Home city
            <input
              name="homeCity"
              required
              maxLength={80}
              defaultValue={account.home_city ?? ""}
            />
          </label>
          <label className="field">
            Phone
            <input
              name="phone"
              type="tel"
              maxLength={30}
              defaultValue={account.phone ?? ""}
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
          <button className="button" type="submit">
            Save profile
          </button>
        </form>
      </section>
      <section className="panel flow" style={{ maxWidth: 720 }}>
        <h2>Recent reviews</h2>
        {account.reviews.length === 0 ? (
          <p className="muted">
            Reviews from completed bookings will appear here.
          </p>
        ) : (
          account.reviews.map((review, index) => (
            <article className="flow" key={`${review.created_at}-${index}`}>
              <strong>
                {review.reviewer_display_name} · {review.rating}/5
              </strong>
              {review.comment && <p>{review.comment}</p>}
            </article>
          ))
        )}
      </section>
    </main>
  );
}
