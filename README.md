# IMovies — Full-Stack Movie Ticket Booking System

> Built on the **StarterPack** foundation using **MongoDB, Express 4, React 18, Vite 5, Tailwind CSS 3, Razorpay, Cloudinary / Local Storage, PDFKit, QRCode, and Nodemailer**.

---

## Key Features

- **Role-Based Platform (Guest / Customer / Admin):**
  - **Guest:** Browse curated hero carousel, filter movies by city, genre, language, status (`Now Showing` / `Coming Soon`), sort, paginate, and explore theatre showtimes across a 7-day date strip.
  - **Customer:** Pick up to 8 seats on an interactive accessible auditorium map (Standard, Gold-outlined Premium, Violet-outlined Recliner seats with aisle gaps), lock seats atomically for 8 minutes, pay securely via Razorpay, receive an emailed & downloadable **PDFKit e-ticket with signed JWT QR code**, and cancel bookings before the cutoff window (`2 hours`) for an instant refund.
  - **Admin:** Monitor box-office analytics (KPIs, SVG 14-day revenue chart, top 5 grossing movies, theatre occupancy via MongoDB aggregations), manage movies with poster/backdrop uploads, design theatres and screen seat matrices with a live preview editor, schedule non-overlapping shows, cancel/refund shows, inspect bookings, and verify single-use gate QR passes.

- **Concurrency & Security Engineering:**
  - Single atomic `Show.findOneAndUpdate(..., { arrayFilters })` prevents double-booking race conditions (`201` winner vs `409 Conflict`).
  - **Zero client price trust:** Ticket prices, convenience fees (`₹25/seat`), and `18%` GST are always recomputed server-side from `Show`.
  - Fail-fast env checks on startup, removed hardcoded fallback JWT secret, `helmet`, strict `CLIENT_URL` CORS, `express-rate-limit` (stricter on auth endpoints), `express-validator` validation middleware, and constant-time HMAC-SHA256 `crypto.timingSafeEqual` payment signature verification.
  - 60-second background job (`holdExpiryJob`) releases expired holds and marks stale `pending` bookings as `expired`.

---

## Project Structure

```text
imovies/
├── docs/
│   ├── API.md
│   ├── SCHEMA.md
│   ├── PHASE1_PLANNING_DESIGN.md
│   ├── PHASE2_DEVELOPMENT.md
│   ├── PHASE3_TESTING_DEMO.md
│   └── DEMO_SCRIPT.md
├── server/
│   ├── config/          # MongoDB connection
│   ├── controllers/     # Auth, Movies, Theatres, Shows, Bookings, Admin
│   ├── middleware/      # protect, authorize, validate, errorHandler
│   ├── models/          # User, Movie, Theatre, Show, Booking
│   ├── routes/          # Express REST API routes
│   ├── seed/            # Idempotent demo seeder (`npm run seed`)
│   ├── tests/           # Node built-in integration test suite
│   ├── utils/           # imageStorage, razorpay, ticketPdf, email, holdExpiryJob
│   ├── app.js
│   └── server.js
└── client/
    └── src/
        ├── components/  # Reusable UI components + MovieCard
        ├── context/     # AuthContext (JWT session + active city filter)
        ├── hooks/       # useCountdown hold timer hook
        ├── layouts/     # MainLayout (storefront) & DashboardLayout (admin)
        ├── pages/       # Customer & Admin routes
        ├── services/    # Axios API clients per resource
        └── utils/       # INR currency & India date/time formatters
```

---

## Environment Setup

### 1. Server (`server/.env`)

Copy `server/.env.example` to `server/.env` and configure values:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/imovies

JWT_SECRET=replace_with_strong_random_secret
JWT_EXPIRES_IN=7d
TICKET_QR_SECRET=replace_with_strong_qr_secret

CLIENT_URL=http://localhost:5173

RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_USER=your_smtp_user
SMTP_PASS=your_smtp_pass
MAIL_FROM=IMovies <no-reply@imovies.local>

SEAT_HOLD_MINUTES=8
CANCEL_CUTOFF_HOURS=2
```

### 2. Client (`client/.env`)

Copy `client/.env.example` to `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
VITE_RAZORPAY_KEY_ID=rzp_test_your_key_id
```

---

## Installation & Running

### Install Dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### Seed Sample Data (Idempotent)

```bash
cd server
npm run seed
```

Creates:
- **Admin:** `admin@imovies.com` / `Admin@123`
- **Customer:** `customer@imovies.com` / `User@123`
- **12 Movies** (9 `now_showing`, 3 `upcoming`, SVG poster/backdrop artwork)
- **4 Theatres** across **3 cities** (`Mumbai`, `Bengaluru`, `Delhi`), **8 screens** total
- **224 Shows** across 7 consecutive days (4 shows per screen/day)
- **3 Sample Confirmed Bookings**

### Run Development Servers

```bash
# Terminal 1 (Backend API on port 5000)
cd server
npm run dev

# Terminal 2 (Frontend Vite dev server on port 5173)
cd client
npm run dev
```

### Run Tests & Production Build

```bash
# Backend integration suite (Scenarios 1–10)
cd server
npm test

# Frontend production bundle
cd ../client
npm run build
```

---

## Documentation & Canva Showcase

- [API Reference](docs/API.md)
- [Database Schema & ERD](docs/SCHEMA.md)
- [Phase 1: Planning & Design](docs/PHASE1_PLANNING_DESIGN.md)
- [Phase 2: Backend & Frontend Development](docs/PHASE2_DEVELOPMENT.md)
- [Phase 3: Testing, Responsiveness & Demo](docs/PHASE3_TESTING_DEMO.md)
- [Demo Video Script](docs/DEMO_SCRIPT.md)
- **Canva Presentation:** Link updated upon completion of Canva deck generation.

---

## Assumptions

1. **Razorpay Local Dev Fallback:** Real `razorpay` Orders & Refunds SDK calls execute whenever valid `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` (`rzp_test_...`) are supplied. If placeholder/blank keys are used in non-production environments, `POST /api/bookings/:id/pay` issues a synthetic test order and the checkout modal runs a local sandbox callback while still enforcing real HMAC-SHA256 `crypto.timingSafeEqual` verification against `RAZORPAY_KEY_SECRET` (never bypassed).
2. **Cloudinary Local Media Fallback:** When `CLOUDINARY_*` credentials are omitted or left blank in development, uploaded `multer` memory buffers safely save to `server/uploads/` and are served statically at `/uploads/*`, with matching cleanup on replace/delete.
3. **Nodemailer Local Preview:** When SMTP credentials (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`) are unconfigured, welcome, confirmation (with PDF buffer attachment), and cancellation emails are recorded safely in memory and logged in dev preview without blocking bookings.
4. **MongoDB Standalone Atomic Guarantees:** Because standard local Windows MongoDB services run standalone (not a replica set), seat reservation atomicity uses a single-document conditional `Show.findOneAndUpdate` with `arrayFilters` and post-write lock-count verification + compensating rollback, per specification.
5. **Pricing Formula:** Server computes `subtotal = sum(seat.price)`, `convenienceFee = seatCount * 25` (INR), `tax = Math.round(convenienceFee * 0.18)`, and `total = subtotal + convenienceFee + tax`.
6. **Admin Gate Check-In Window:** `POST /api/admin/tickets/verify` permits entry before the show ends on the scheduled show day (or within 18 hours prior for midnight crossings), returning explicit `valid`, `already_used`, `cancelled`, `wrong_date`, or `invalid` outcomes.
