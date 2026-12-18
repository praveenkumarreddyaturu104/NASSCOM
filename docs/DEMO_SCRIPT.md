# Demo Video Script — IMovies Walkthrough

**Estimated duration:** ~3–4 minutes  
**Pre-flight:** Start MongoDB, seed fresh data (`cd server && npm run seed`), run backend (`npm run dev` on `:5000`) and frontend (`npm run dev` on `:5173`).

---

## Scene 1: Discovery & Guest Storefront (0:00 – 0:45)
1. Open `http://localhost:5173`. Show the dark-cinema UI, **Featured This Week** hero carousel, city dropdown in the Navbar (switch between `All Cities`, `Mumbai`, `Bengaluru`), and `Now Showing` / `Coming Soon` tabs.
2. Click genre chips (`Sci-Fi`, `Thriller`) or navigate to **Explore All (`/movies`)**, search for a movie, demonstrate sort (`Top Rated`) and `Pagination`.

## Scene 2: Registration & Showtime Selection (0:45 – 1:15)
1. Click **Register** (or use **Sign In** -> Demo Customer `customer@imovies.com` / `User@123`).
2. Open a seeded film (e.g., **Eclipse Horizon**) to view ratings badge, cast initials, synopsis, and **Book Tickets**.
3. Pick **Today** on the 7-day date strip, filter format/language, inspect show availability indicators (`Available` / `Filling Fast`), and click a showtime pill.

## Scene 3: Interactive Seat Map & Atomic Lock (1:15 – 1:55)
1. On `/shows/:id/seats`, highlight seat tiers: Standard (outline), Premium (Gold outline), Recliner (Violet outline), aisle spacing, and max 8-seat selection limit.
2. Select 2 Premium/Recliner seats, point out live fee breakdown (`Subtotal + Convenience Fee ₹25/seat + 18% GST`), and click **Hold & Pay** (`POST /api/bookings/hold` locks seats atomically).

## Scene 4: Timed Checkout & Payment Verification (1:55 – 2:35)
1. Show the live `MM:SS` countdown timer on `/checkout/:bookingId`.
2. Click **Pay** -> walk through Razorpay checkout (or local test card `4111 1111 1111 1111` sandbox invoking HMAC-SHA256 `timingSafeEqual` verification on `/api/bookings/:id/verify`).
3. Land on `/booking/success/:id`, display the QR pass, copy the `qrToken` to clipboard for gate check, and click **Download Ticket (PDF)** to open the generated PDFKit ticket.

## Scene 5: Booking History & Cancellation Cutoff (2:35 – 3:05)
1. Visit **My Bookings (`/bookings`)**, browse `Upcoming`, `Past`, and `Cancelled` tabs.
2. Click **Cancel** on a qualifying booking (`> 2 hours` before start), confirm via modal, and highlight the updated `Cancelled` & `Refunded` badges.

## Scene 6: Admin Operations & Gate Verification (3:05 – 3:45)
1. Log in as **Demo Admin** (`admin@imovies.com` / `Admin@123`), visit `/admin`.
2. Showcase KPI cards, 14-day SVG revenue chart, top movies, and theatre occupancy bars.
3. Briefly show **Theatres & Screens** interactive layout editor (`/admin/theatres`) and **Shows** scheduling overlap check.
4. Open **Verify Ticket (`/admin/verify`)**, paste the copied `qrToken` (or lookup `BookingRef`), click **Verify & Check In** -> display green **ADMIT** pass; click a second time -> demonstrate **REJECTED — Already Used** enforcement.
