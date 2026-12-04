"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function LoginForm({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const fields = new FormData(event.currentTarget);
    try {
      const result = await signIn("credentials", {
        email: fields.get("email"),
        password: fields.get("password"),
        redirect: false,
      });
      if (!result?.ok) {
        setError("Email or password is incorrect. Please try again.");
        return;
      }
      router.push(returnTo);
      router.refresh();
    } catch {
      setError("Unable to log in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container page">
      <section
        className="panel flow"
        style={{ maxWidth: 480, margin: "0 auto" }}
      >
        <div className="page-heading">
          <p className="eyebrow">Welcome back</p>
          <h1>Log in</h1>
        </div>
        <form className="flow" onSubmit={submit}>
          <label className="field">
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label className="field">
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button" type="submit" disabled={submitting}>
            {submitting ? "Logging in…" : "Log in"}
          </button>
        </form>
        <p className="muted">
          New to Electria? <Link href="/signup">Sign up</Link>
        </p>
      </section>
    </main>
  );
}
