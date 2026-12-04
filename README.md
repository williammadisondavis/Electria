# Electria

Electria is a database-backed marketplace for renting e-bikes, electric
scooters, and electric skateboards. The Next.js App Router application uses
PostgreSQL through Prisma, Credentials authentication through Auth.js, and a
clearly labeled simulated test-payment gateway when Stripe keys are absent.

## Local setup

Requirements: Node.js 24 or newer and access to a PostgreSQL database. Supabase
is used for the shared demo database.

1. Copy `.env.example` to `.env.local`.
2. In Supabase's **Connect** menu, get the transaction-pooler URL and the direct
   PostgreSQL URL. Set the pooler URL as `DATABASE_URL` and the direct URL as
   `DIRECT_URL`. Keep credentials private and URL-encode special characters in
   passwords.
3. Generate an Auth.js secret locally with `openssl rand -base64 32` and set
   it as `AUTH_SECRET` in `.env.local`.
4. Install packages and generate Prisma Client:

   ```sh
   npm ci
   ```

5. Apply committed migrations and seed the demo accounts/listings:

   ```sh
   npm run db:deploy
   npm run db:seed
   ```

   The seed is idempotent. Do not run `db:deploy` against an existing database
   until you have checked its data and migration history. See
   [docs/schema-changes.md](./docs/schema-changes.md).

6. Start the app:

   ```sh
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

Prisma CLI commands load `.env.local`. `npm ci` runs `prisma generate` through
the `postinstall` script. If regenerating manually, run `npm run db:generate`.

## Demo accounts

All seeded demo accounts use the password `Password123!`.

| Email                  | Role                  |
| ---------------------- | --------------------- |
| `rider@electria.demo`  | Rider only            |
| `renter@electria.demo` | Renter only           |
| `both@electria.demo`   | Both rider and renter |
| `dana@electria.demo`   | Renter                |
| `alex@electria.demo`   | Renter                |

Payments use a simulated gateway until valid Stripe test-mode keys are
configured. The demo success number is `4242 4242 4242 4242`; any other
16-digit number is declined. The app stores payment attempts but never card
data, and the simulated flow does not charge a card.

## Useful commands

| Command                                   | Purpose                                 |
| ----------------------------------------- | --------------------------------------- |
| `npm run dev`                             | Start the development server            |
| `npm run lint`                            | Run ESLint                              |
| `npm run typecheck`                       | Run TypeScript checks                   |
| `npm test`                                | Run focused unit and API contract tests |
| `npm run build`                           | Create the production build             |
| `npm run format` / `npm run format:check` | Format/check supported source and docs  |
| `npm run db:status`                       | Check migration status                  |
| `npm run db:deploy`                       | Apply committed migrations              |
| `npm run db:seed`                         | Idempotently seed demo data             |
| `npm run db:validate`                     | Validate Prisma schema                  |

## Architecture and documentation

- `app/` contains App Router pages and API route handlers.
- `lib/` contains the shared Prisma client and pure booking/payment rules.
- `prisma/` contains the ten-entity MVP schema, migrations, and seed script.
- `docs/demo-script.md` and `docs/requirements-status.md` describe the live
  demonstration and the honest implementation status.
- `docs/design/` contains the source wireframes and ERD.
- `legacy/` is the preserved Express prototype and is not used by the app.

See [docs/tech-stack.md](./docs/tech-stack.md),
[docs/decisions.md](./docs/decisions.md), and
[docs/schema-changes.md](./docs/schema-changes.md) for implementation details.
No live Vercel URL is configured in this repository yet.
