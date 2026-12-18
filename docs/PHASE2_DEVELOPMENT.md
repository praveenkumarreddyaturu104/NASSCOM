# Phase 2: Backend & Frontend Development

## 1. Starter Hardening & Security

- Removed insecure fallback JWT secret in `authMiddleware.js` and `generateToken.js`; `server.js` aborts boot if `JWT_SECRET` or `TICKET_QR_SECRET` is omitted.
- Extended `User` schema with `role` (`user | admin`), `phone`, and `avatar`; public `/api/auth/register` always coerces `role: 'user'`.
- Added `authorize(...roles)` returning `403`, `helmet`, strict `CLIENT_URL` CORS origin validation, `express-rate-limit` (stricter limiters on `/api/auth/login` and `/api/auth/register`), and centralized `express-validator` middleware (`validateMiddleware.js`).

## 2. Core Backend Modules Built

- **Movies (`movieController.js`):** Aggregation pipelines (`$match`, `$lookup` on scheduled shows with city match, `$facet` pagination), distinct metadata aggregation (`$unwind` + `$group`), and `multer` memory buffer uploads (`imageStorage.js`) supporting Cloudinary and local disk fallback with old-asset cleanup.
- **Theatres (`theatreController.js`):** CRUD + screen layout subdocuments computing `totalSeats` on validation and blocking deletes/layout changes (`409`) when future shows or confirmed bookings exist.
- **Shows (`showController.js`):** Show scheduling with `startTime`/`endTime` overlap detection, seat generation from screen layout (`buildSeatsFromScreen`), theatre-grouped public listing aggregation, edit/delete protection on booked shows, and `PATCH /:id/cancel` batch refunds.
- **Bookings & Payments (`bookingController.js`):** Atomic seat locks, server-computed amounts (`subtotal + ₹25/seat + 18% GST`), Razorpay Orders creation (`razorpay.js`), constant-time HMAC-SHA256 verification (`crypto.timingSafeEqual`), JWT QR token generation, PDFKit streaming ticket (`ticketPdf.js`), Nodemailer dispatch (`email.js`), 2-hour cutoff cancellation/refunds, and 60s `holdExpiryJob.js`.
- **Admin (`adminController.js`):** Aggregation pipelines for KPIs, 14-day daily revenue series, top 5 grossing movies, theatre seat occupancy percentages, booking explorer, and single-use gate QR/ref verification.

## 3. Frontend Implementation Built

- Extended `AuthContext` with city persistence and profile/password mutation helpers.
- Built `useCountdown` hold timer hook, `format.js` INR/India datetime utilities, and resource services (`movieService`, `theatreService`, `showService`, `bookingService`, `adminService`).
- Built public storefront (`Home`, `Movies`, `MovieDetails`), protected booking flow (`SeatSelection` accessible horizontal-scroll seat matrix, `Checkout` with dynamic Razorpay script & test sandbox, `BookingSuccess` QR pass & PDF downloader, `MyBookings` tabs + cancel dialog), and the 6 Admin management views including a pure-SVG revenue chart and live screen layout preview editor.
