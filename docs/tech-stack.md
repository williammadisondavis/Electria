# Electria technology stack

```mermaid
flowchart TD
  Browser[Browser: React UI]
  Next[Next.js App Router]
  Routes[Route Handlers: validation, auth, business rules]
  Services[lib: pricing, booking state, payment gateway]
  Prisma[Prisma Client with PostgreSQL adapter]
  Postgres[(PostgreSQL on Supabase)]
  Auth[Auth.js Credentials: bcrypt + JWT]
  Payment[Simulated test gateway<br/>Stripe test integration not configured]
  Deploy[Vercel<br/>deployment not configured]

  Browser --> Next
  Next --> Routes
  Routes --> Services
  Services --> Prisma
  Prisma --> Postgres
  Routes --> Auth
  Routes --> Payment
  Next -. intended hosting .-> Deploy
```

## Why these technologies

- **Next.js App Router:** provides the page and server route-handler structure
  used for the marketplace UI and JSON API.
- **TypeScript:** checks route inputs, roles, booking states, and UI/API
  contracts at build time.
- **Prisma:** gives the application a typed client and versioned migrations for
  the relational MVP schema.
- **PostgreSQL / Supabase:** stores users, vehicles, listings, bookings,
  payments, messages, and reviews in a real relational database that can be
  shown during the demo.
- **Auth.js Credentials:** supports the required email/password demo accounts
  with JWT sessions; bcrypt hashes are stored instead of passwords.
- **Stripe:** planned for test-mode payments, but no Stripe test keys were
  available. The implemented fallback is explicitly labeled simulated and
  never charges or stores a card.
- **Vercel:** intended deployment target for the Next.js app; this workspace
  does not currently have a configured deployment or live URL.
