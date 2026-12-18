# Phase 3: Testing, Responsiveness & Demo Readiness

## 1. Automated Backend Integration Suite (`server/tests/integration.test.js`)

Run command: `cd server && npm test` (uses Node built-in `node:test` + `fetch` against isolated `imovies_test` database).

**Latest recorded run result:** **8/8 passed, 0 failed** (`7796.76 ms`)

| Scenario | Verified Coverage | Status |
|---|---|---|
| 1 | Register (ignores injected `role: 'admin'`), login, wrong password (`401`), expired JWT (`401`), customer calling `/api/admin/stats` (`403`) | Pass |
| 2 | Concurrent atomic seat hold race (`Promise.all` on overlapping seat `A2`) → exactly one `201` and one `409 Conflict` listing `unavailableSeats: ['A2']` | Pass |
| 3 | Expired hold → `POST /pay` rejected (`409`); `releaseExpiredHolds()` returns seat `A4` to `available` | Pass |
| 4 | Tampered Razorpay signature → `400`, payment rejected and held seat `A5` released | Pass |
| 5 & 6 | Server ignores spoofed `price: 1` / `category: 'standard'` on recliner seat `G1` (computes `₹600 + ₹25 + ₹5 = ₹630`); valid HMAC confirms booking, logs confirmation email, returns PNG QR data URL, and streams `%PDF` ticket | Pass |
| 7 | Cancellation before 2h cutoff succeeds and sets `payment.status = 'refunded'`; cancellation within cutoff (`+45m`) rejected (`422`) | Pass |
| 8 | Admin gate QR verify: 1st scan `200 valid`, 2nd scan `409 already_used`, tampered token `400 invalid`, future show `+4d` `422 wrong_date`, cancelled ticket `409 cancelled` | Pass |
| 9 | Overlapping show creation rejected (`409`); deleting show/theatre with confirmed bookings rejected (`409`); `PATCH /cancel` refunds confirmed bookings | Pass |
| 10 | Movie search/genre/language/city/pagination aggregation, theatre-grouped shows endpoint, and `/api/admin/stats` 14-day revenue series | Pass |

> **Bug caught & fixed during testing:** MongoDB rejected `$or` mixing `targetSeat.status` and `targetSeat.heldUntil` inside the same `arrayFilters` object (`Expected a single top-level field name`). Atomic exclusion remains strictly enforced in the `findOneAndUpdate` query predicate (`$not: { $elemMatch: ... }`), while `arrayFilters` now cleanly filters `{ 'targetSeat.seatId': { $in: uniqueSeatIds }, 'targetSeat.status': { $in: ['available', 'held'] } }`. Also switched `express-rate-limit` to named import `{ rateLimit }` to remove deprecation warnings.

## 2. Live UI & Responsiveness Verification (Headless Chrome CDP)

Verified across **360 px**, **768 px**, and **1280 px** viewports with **zero console runtime errors** and **zero unexpected HTTP >= 400 responses**:

| Page / Flow | Width | `scrollWidth` / `innerWidth` | Overflow |
|---|---|---|---|
| Home (`/`) | 1280 px | `1280 / 1280` | None |
| Home (`/`) | 768 px | `762 / 768` | None |
| Home (`/`) | 360 px | `360 / 360` | None |
| Browse Movies (`/movies`) | 1280 px | `1274 / 1280` | None |
| Movie Details (`/movies/:id`) | 1280 px | `1274 / 1280` | None |
| Seat Map (`/shows/:id/seats`) | 1280 px | `1274 / 1280` | None |
| Seat Map (`/shows/:id/seats`) | 768 px | `762 / 768` | None |
| Seat Map (`/shows/:id/seats`) | 360 px | `360 / 360` | None (internal horizontal seat scroll) |
| Checkout (`/checkout/:bookingId`) | 1280 px | `1280 / 1280` | None |
| My Bookings (`/bookings`) | 1280 px | `1274 / 1280` | None |
| Admin Dashboard (`/admin`) | 1280 px | `1274 / 1280` | None |
| Admin Dashboard (`/admin`) | 360 px | `360 / 360` | None |

End-to-end live flow verified via automated UI script:
- Customer login → seat selection (`A1`, `A2`) → atomic hold (`Hold & Pay`) → live countdown timer (`07:58`) → Razorpay sandbox authorization → `Booking Confirmed` QR pass (`IM-20261217-C2C435`) → `My Bookings`.
- Admin login → KPI & 14-day SVG revenue chart → `Verify Ticket` (`IM-20261217-C2C435`): 1st check returned **ADMIT**, 2nd check returned **REJECTED — ALREADY USED**.

## 3. Captured Screenshots (`docs/screenshots/`)

- `02-home-mobile.png` — Mobile storefront (360 px)
- `04-seat-map-desktop.png` — Interactive seat map (Standard, Gold Premium, Violet Recliner)
- `05-seat-map-mobile.png` — Scrollable mobile seat map (360 px)
- `06-checkout-timer.png` — Checkout breakdown & live countdown timer
- `07-booking-success.png` — Confirmation banner, QR pass & PDF download
- `08-admin-dashboard.png` — Admin KPIs, 14-day SVG chart & top movies
- `09-admin-verify.png` — Gate verification & rejected duplicate scan
