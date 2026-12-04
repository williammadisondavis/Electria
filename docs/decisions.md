# Architecture decisions

The original T00 ticket is not present in the repository. This document records
the decisions visible in the implementation and does not claim additional T00
outcomes.

## D1 - Application stack

- Next.js App Router and TypeScript provide the application and route-handler
  foundation.
- Prisma 7 with the PostgreSQL driver adapter connects to Supabase PostgreSQL.
- Auth.js Credentials uses JWT sessions; passwords are stored as bcrypt hashes.
- Stripe test mode is not connected because test credentials were unavailable.
  The demo uses an explicitly labeled simulated gateway and never stores card
  data or charges a card.
- Vercel remains the intended deployment platform, but no deployment URL is
  configured in this workspace.

## D2 - Database

- The ten MVP entities in `prisma/schema.prisma` are migrated and populated by
  an idempotent demo seed.
- The legacy baseline is applied only on a fresh database. Existing databases
  require a data review and the migration procedure in `schema-changes.md`.
- `DATABASE_URL` uses the Supabase pooler for app queries; `DIRECT_URL` is used
  for Prisma migrations.

## D3 - Booking state

- Approval is represented by `approvedAt` while status remains `requested`.
  Successful payment changes it to `confirmed`; a failed payment leaves it
  `requested`.
- Date ranges are half-open: a booking ending on a date does not overlap one
  beginning on that same date.
- Booking totals are calculated in integer cents and stored as `Decimal(10,2)`.
- Requests, approval, availability changes, and successful payments re-check
  conflicts in serializable database transactions.

## D4 - Demo authentication and payments

- Seeded accounts share the documented demo password `Password123!`.
- When Stripe test keys are not set, card `4242 4242 4242 4242` succeeds and
  other 16-digit numbers fail through the clearly labeled simulated gateway.
- This simulation is for demonstration only; it is not a payment processor.

## D12 - API conventions

- API responses use JSON, including errors.
- Unknown `/api` paths return HTTP 404 with
  `{"error":"Route not found."}`.
- UUID inputs are shape-validated.
- User responses use explicit public-field projections. Password hashes and
  other users' email, phone, and date of birth are not serialized.
- Authorization is based on the Auth.js session and checked on the server.
