"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getSession, signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import type { AppRole } from "@/lib/bookings";

export default function ElectriaNav() {
  const path = usePathname();
  const [role, setRole] = useState<AppRole | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionError, setSessionError] = useState(false);

  useEffect(() => {
    getSession()
      .then((session) => {
        setAuthenticated(Boolean(session?.user?.id));
        setRole(session?.user?.role ?? null);
        setSessionError(false);
      })
      .catch(() => {
        setAuthenticated(false);
        setRole(null);
        setSessionError(true);
      });
  }, [path]);

  const nav = [
    { href: "/browse", label: "Browse", visible: true },
    { href: "/bookings", label: "Bookings", visible: authenticated },
    {
      href: "/host",
      label: "Rent out",
      visible: role === "renter" || role === "both",
    },
  ];

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label="Electria home">
          <span className="brand-symbol" aria-hidden="true">
            ϟ
          </span>
          Electria
        </Link>
        <nav aria-label="Main navigation">
          {nav
            .filter((item) => item.visible)
            .map(({ href, label }) => {
              const active =
                path === href ||
                (href === "/browse" &&
                  (path === "/" || path.startsWith("/listings/")));
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className="nav-link"
                >
                  {label}
                </Link>
              );
            })}
          {authenticated ? (
            <>
              <Link
                href="/account"
                className="nav-link"
                aria-current={path === "/account" ? "page" : undefined}
              >
                Account
              </Link>
              <button
                type="button"
                className="nav-link"
                onClick={() => signOut({ redirectTo: "/browse" })}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="nav-link"
                aria-current={path === "/login" ? "page" : undefined}
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="nav-link"
                aria-current={path === "/signup" ? "page" : undefined}
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
        {sessionError && (
          <span className="muted" role="status">
            Account session unavailable
          </span>
        )}
      </div>
    </header>
  );
}
