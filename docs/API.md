# IMovies REST API Documentation

Base URL: `http://localhost:5000/api`

All JSON responses follow the contract:

```json
{
  "success": true,
  "message": "Human readable message",
  "data": {},
  "pagination": { "page": 1, "limit": 12, "total": 24, "pages": 2 }
}
```

Errors return HTTP `400 | 401 | 403 | 404 | 409 | 422 | 500` with `{ "success": false, "message": "...", "errors"?: [...] }`.

---

## 1. Auth (`/api/auth`)

| Method | Path | Access | Body / Query | Response |
|---|---|---|---|---|
| `POST` | `/auth/register` | Public (rate-limited) | `{ name, email, password, phone? }` | `201` User + JWT (`role` always `'user'`) |
| `POST` | `/auth/login` | Public (rate-limited) | `{ email, password }` | `200` User + JWT |
| `GET` | `/auth/me` | Protected | — | `200` Current user (`-password`) |
| `PUT` | `/auth/me` | Protected | `{ name?, phone?, avatar? }` | `200` Updated user profile |
| `PUT` | `/auth/me/password` | Protected | `{ currentPassword, newPassword }` | `200` Password updated |

---

## 2. Movies (`/api/movies`)

| Method | Path | Access | Parameters | Description |
|---|---|---|---|---|
| `GET` | `/movies` | Public | Query: `q, genre, language, status, city, sort (releaseDate\|rating\|title), page, limit` | Aggregation with `$match`, `$lookup` on scheduled future shows, `$facet` pagination |
| `GET` | `/movies/meta/filters` | Public | — | Distinct genres and languages via `$unwind` + `$group` |
| `GET` | `/movies/:id` | Public | Query: `city?` | Movie document + theatres with upcoming shows via `$group` |
| `POST` | `/movies` | Admin (`multipart/form-data`) | Fields + files `poster`, `backdrop` | Uploads media via `multer` memory -> Cloudinary (or `/uploads` fallback) |
| `PUT` | `/movies/:id` | Admin (`multipart/form-data`) | Partial movie fields / replacement images | Replaces movie fields & removes previous Cloudinary/local media |
| `DELETE` | `/movies/:id` | Admin | — | Deletes movie & stored images; `409` if future scheduled shows exist |

---

## 3. Theatres & Screens (`/api/theatres`)

| Method | Path | Access | Parameters | Description |
|---|---|---|---|---|
| `GET` | `/theatres` | Public | Query: `city?, q?, page?, limit?` | List theatres |
| `GET` | `/theatres/cities` | Public | — | Distinct city names |
| `GET` | `/theatres/:id` | Public | — | Theatre + embedded `screens[]` |
| `POST` | `/theatres` | Admin | `{ name, city, address, location?, amenities?, screens? }` | Create theatre |
| `PUT` | `/theatres/:id` | Admin | Partial theatre fields | Update theatre info |
| `DELETE` | `/theatres/:id` | Admin | — | `409` if future scheduled shows or confirmed future bookings exist |
| `POST` | `/theatres/:id/screens` | Admin | `{ name, rows: [{ label, seatCount, category }], aisleAfter[] }` | Add auditorium screen (`totalSeats` computed) |
| `PUT` | `/theatres/:id/screens/:screenId` | Admin | Partial screen layout | Blocks `rows` change (`409`) if future shows exist |
| `DELETE` | `/theatres/:id/screens/:screenId` | Admin | — | `409` if future shows exist |

---

## 4. Shows (`/api/shows`)

| Method | Path | Access | Parameters | Description |
|---|---|---|---|---|
| `GET` | `/shows` | Public | Query: `movie?, city?, date?, theatre?, language?, format?` | Aggregation grouped by theatre, shows sorted by `startTime`, with `availableSeats / totalSeats` |
| `GET` | `/shows/:id` | Public | — | Show + movie + theatre + screen layout + live seat map (expired holds auto-normalized as `available`) |
| `GET` | `/shows/admin/list` | Admin | Query: `date?, theatre?, movie?, status?, page?, limit?` | Flat paginated show list for admin operations |
| `POST` | `/shows` | Admin | `{ movie, theatre, screenId, startTime, language, format, pricing }` | Builds `seats[]` from Screen layout; rejects overlapping shows on same screen (`409`) |
| `PUT` | `/shows/:id` | Admin | `{ startTime?, language?, format?, pricing? }` | Rejected (`409`) if confirmed bookings exist |
| `DELETE` | `/shows/:id` | Admin | — | Rejected (`409`) if confirmed bookings exist |
| `PATCH` | `/shows/:id/cancel` | Admin | `{ reason? }` | Marks show `cancelled`, releases seats, refunds all confirmed bookings & emails users |

---

## 5. Bookings & Payments (`/api/bookings`, Protected)

| Method | Path | Body / Query | Description |
|---|---|---|---|
| `POST` | `/bookings/hold` | `{ showId, seatIds[] }` (1–8 seats) | Atomically holds requested seats (`Show.findOneAndUpdate` + `arrayFilters`) for `SEAT_HOLD_MINUTES` (default 8). Computes amounts strictly server-side (`total = subtotal + ₹25/seat + 18% GST on fee`). Returns `201` or `409` with `unavailableSeats`. |
| `POST` | `/bookings/:id/pay` | — | Rejects if hold expired (`409`). Creates Razorpay order (`amount` in paise, `receipt = bookingRef`), returns `{ orderId, amount, currency, keyId, isSimulated }`. |
| `POST` | `/bookings/:id/simulate-checkout` | — | Non-production test helper (disabled in production or when live Razorpay keys are set) returning signed test callback fields. |
| `POST` | `/bookings/:id/verify` | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` | Verifies HMAC-SHA256 using `crypto.timingSafeEqual`. If valid & hold active: books seats, creates signed JWT `qrToken` (`{ bid, ref }`), sends confirmation email + PDFKit ticket, returns booking + `qrDataUrl`. Invalid signature rejects (`400`) & releases seats. |
| `DELETE` | `/bookings/:id/hold` | — | Releases held seats & marks pending booking `expired`. |
| `GET` | `/bookings/mine` | Query: `filter (upcoming\|past\|cancelled\|all), page, limit` | Customer paginated booking history |
| `GET` | `/bookings/:id` | Owner or Admin | Booking details + generated `qrDataUrl` if confirmed |
| `GET` | `/bookings/:id/ticket` | Owner or Admin | Streams `application/pdf` PDFKit e-ticket with movie details, venue, seats, breakdown, and embedded QR image |
| `POST` | `/bookings/:id/cancel` | `{ reason? }` | Requires `confirmed` and `now < showStartTime - CANCEL_CUTOFF_HOURS` (else `422`). Releases seats, triggers Razorpay refund, sets payment `refunded`, sends cancellation email. |

---

## 6. Admin Analytics & Gate Verification (`/api/admin`, Admin Only)

| Method | Path | Parameters | Description |
|---|---|---|---|
| `GET` | `/admin/stats` | — | Aggregation pipeline stats: KPIs (`totalRevenue`, `confirmedBookings`, `ticketsSold`, `bookingsToday`, `activeShows`), `topMovies` (top 5 via `$group` + `$lookup`), `revenuePerDay` (14-day series), `occupancyByTheatre` (`$unwind` seats + `$group`) |
| `GET` | `/admin/bookings` | Query: `status?, movie?, theatre?, date?, q?, page?, limit?` | Paginated booking explorer across users & theatres |
| `POST` | `/admin/tickets/verify` | `{ qrToken }` | Verifies `TICKET_QR_SECRET` JWT, enforces `confirmed`, valid show window, and `!checkedIn`; returns explicit `result` (`valid`, `already_used`, `cancelled`, `wrong_date`, `invalid`) |
| `GET` | `/admin/tickets/lookup` | Query: `bookingRef` | Manual booking reference lookup for box-office verification |
