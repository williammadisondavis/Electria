"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function SignupForm({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const fields = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fields.get("fullName"),
          email: fields.get("email"),
          password: fields.get("password"),
          homeCity: fields.get("homeCity"),
          dateOfBirth: fields.get("dateOfBirth"),
          role: fields.get("role"),
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(
          response.status === 409
            ? "Email in use."
            : (result.error ?? "Unable to create your account."),
        );
        return;
      }

      const credentials = await signIn("credentials", {
        email: fields.get("email"),
        password: fields.get("password"),
        redirect: false,
      });
      if (!credentials?.ok) {
        setError(
          "Your account was created, but automatic sign in failed. Log in.",
        );
        return;
      }
      router.push(returnTo);
      router.refresh();
    } catch {
      setError("Unable to create your account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container page">
      <section
        className="panel flow"
        style={{ maxWidth: 560, margin: "0 auto" }}
      >
        <div className="page-heading">
          <p className="eyebrow">Join Electria</p>
          <h1>Create your account</h1>
          <p className="muted">
            Choose whether you want to ride, rent out, or both.
          </p>
        </div>
        <form className="flow" onSubmit={submit}>
          <label className="field">
            Full name
            <input
              name="fullName"
              autoComplete="name"
              required
              maxLength={100}
            />
          </label>
          <label className="field">
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label className="field">
            Password
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
            />
          </label>
          <div className="field-row">
            <label className="field">
              Home city
              <input name="homeCity" required maxLength={80} />
            </label>
            <label className="field">
              Date of birth
              <input name="dateOfBirth" type="date" required />
            </label>
          </div>
          <label className="field">
            I want to
            <select name="role" defaultValue="both">
              <option value="rider">Ride</option>
              <option value="renter">Rent out</option>
              <option value="both">Both</option>
            </select>
          </label>
          {error && (
            <p className="error" role="alert">
              {error === "Email in use." ? (
                <>
                  Email in use. <Link href="/login">Log in</Link>.
                </>
              ) : (
                error
              )}
            </p>
          )}
          <button className="button" type="submit" disabled={submitting}>
            {submitting ? "Creating account…" : "Sign up"}
          </button>
        </form>
        <p className="muted">
          Already have an account? <Link href="/login">Log in</Link>
        </p>
      </section>
    </main>
  );
}
