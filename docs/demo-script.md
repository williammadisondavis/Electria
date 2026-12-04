# Electria demo script (8–10 minutes)

Use the local app at `http://localhost:3000` after applying migrations and
running `npm run db:seed`. The Supabase project has the database rows used by
the demo. No deployed URL is configured yet.

All seed accounts use `Password123!`.

| Email                  | Perspective                |
| ---------------------- | -------------------------- |
| `rider@electria.demo`  | Rider only                 |
| `renter@electria.demo` | Renter only                |
| `both@electria.demo`   | Rider and renter           |
| `dana@electria.demo`   | Extra renter/listing owner |
| `alex@electria.demo`   | Extra renter/listing owner |

## Walkthrough

1. **Database proof (1 min).** Open Supabase's table editor and show `users`,
   `listings`, `bookings`, and `payments`. Explain that the app reads and writes
   these PostgreSQL rows.
2. **Visitor and signup (1 min).** At `/browse`, filter by city, vehicle type,
   and max price, then open a ride. Requesting while signed out routes through
   `/signup`; sign up as Both and return to the listing.
3. **Rider and booking request (2 min).** Log in as
   `rider@electria.demo`. Request future dates and show the new `requested`
   booking in `/bookings` and Supabase. Try an unavailable date range. Log in
   as `both@electria.demo` and try to book a listing owned by that account to
   show the server-side self-booking guard.
4. **Renter tools (1.5 min).** Log in as `renter@electria.demo`, open `/host`,
   approve a pending request, block dates, and pause or edit a listing. Point
   out that approval keeps status `requested` and records `approvedAt`.
5. **Payment paths (1.5 min).** Log back in as the booking's rider and open
   `/bookings/<id>/pay`. This build uses a **simulated test gateway**, not
   Stripe: use any other 16-digit number to demonstrate a declined attempt,
   then `4242 4242 4242 4242` for success. Show the failed and succeeded
   `payments` rows and the booking moving to `confirmed`. No card is charged.
6. **Messages (0.5 min).** Open the booking's messages and exchange a short
   pickup message from the rider and renter accounts. Messages persist and
   refresh by polling.
7. **Completion and reviews (1 min).** As the renter, open `/host` and mark
   the seeded past confirmed booking for the Decatur town e-bike completed.
   As both participants, open that booking and leave one review each. Show the
   new average and review count on `/account`.
8. **Both-role account (0.5 min).** Log in as `both@electria.demo` and show
   both the booking and hosting perspectives.

## Presenter notes

- The seed includes examples of every database booking status, a past
  confirmed booking for the completion walkthrough, messages, a successful
  payment row, failed payment rows, reviews, and availability blocks.
- When Stripe credentials are absent, clearly call the payment demonstration
  simulated. It does not process or charge a real payment.
- The browser flows have not yet been rehearsed end-to-end; allow time to
  validate the app and rehearse before presenting.
