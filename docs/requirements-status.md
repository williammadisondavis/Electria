# Requirements status

Status reflects implementation in this repository. Where browser or deployed
verification has not been run, that is called out rather than assumed.

## Functional requirements

| Requirement                                        | Status  | Evidence / limitation                                                                                                                                                                       |
| -------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1 - Sign up, log in, log out, and roles          | Partial | Auth.js Credentials, bcrypt password hashes, JWT role claims, signup/login UI, and server-side role guards are implemented; end-to-end auth has not been runtime-tested.                    |
| FR2 - Vehicles, listings, photos, and availability | Partial | Owner APIs/UI create and edit vehicles/listings, pause/publish listings, and manage blocks; end-to-end UI writes have not been runtime-tested.                                              |
| FR3 - Browse and search                            | Partial | Browse uses DB-backed listing API filters for city, category, price, and sort; the under-2-second target has not been measured.                                                             |
| FR4 - Booking request and approval                 | Partial | Booking requests and renter decisions use serializable transactions, price snapshots, ownership checks, and overlap checks; full API lifecycle has not been runtime-tested.                 |
| FR5 - Payment                                      | Changed | Stripe is not configured. A labeled simulated test gateway persists success/decline attempts; `4242 4242 4242 4242` succeeds and other 16-digit numbers decline. No real charge occurs.     |
| FR6 - Messages                                     | Partial | Messages persist in PostgreSQL and the booking screen polls every four seconds; two-party browser exchange has not been runtime-tested.                                                     |
| FR7 - Cancellation and completion                  | Partial | Rider cancellation and renter completion are enforced server-side, with completion blocked until `endAt`; browser lifecycle has not been runtime-tested.                                    |
| FR8 - Reviews                                      | Partial | Both booking participants can submit one 1–5 review after completion; the database unique constraint and server checks enforce eligibility. Browser submission has not been runtime-tested. |
| FR9 - Booking perspectives and account             | Partial | Booking list includes rider and renter perspectives; account supports profile updates, role, average rating, and recent reviews. Browser flows have not been runtime-tested.                |

## Non-functional requirements

| Requirement                                | Status  | Evidence / limitation                                                                                                            |
| ------------------------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Real PostgreSQL database                   | Done    | Supabase migrations applied; idempotent seed was run twice and migration status is up to date.                                   |
| Password security                          | Partial | bcrypt hashing and password-free user projections are implemented; an end-to-end credential test remains.                        |
| Server-side authorization and private data | Partial | Route handlers derive identity from the Auth.js session and enforce role/ownership checks; route-level integration tests remain. |
| Search response under 2 seconds            | Partial | Active-listing/status-city indexes are used; latency has not been measured against a formal threshold.                           |
| Booking integrity and transactional writes | Partial | Conflict checks run in serializable transactions and pure pricing/state tests pass; concurrent integration testing remains.      |
| Payment reliability                        | Changed | Simulated success and decline paths are implemented and covered by pure tests; no Stripe processor is connected.                 |
| HTTPS                                      | Partial | No Vercel deployment or live URL is configured, so HTTPS has not been verified.                                                  |
| Current Chrome, Safari, and Firefox        | Partial | No cross-browser manual run has been completed.                                                                                  |
| Accessible forms and error states          | Partial | Forms have labels and visible errors in code; screen-reader and keyboard testing remains.                                        |
| Demo duration under 10 minutes             | Partial | The demo script is prepared; a timed rehearsal has not been performed.                                                           |

## Stretch requirements

| Item                                   | Status  | Note                                        |
| -------------------------------------- | ------- | ------------------------------------------- |
| Admin dashboard                        | Dropped | Outside MVP scope.                          |
| ID verification                        | Dropped | Outside MVP scope.                          |
| Disputes                               | Dropped | Outside MVP scope.                          |
| Maintenance log                        | Dropped | Outside MVP scope.                          |
| Earnings summary                       | Dropped | Outside MVP scope.                          |
| WebSocket realtime messaging           | Dropped | Four-second polling is used instead.        |
| Photo file upload                      | Dropped | Listings use bundled images or a URL field. |
| Payouts, refunds, taxes, and insurance | Dropped | Outside MVP scope.                          |
