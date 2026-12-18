# Phase 1: Planning & Design

## 1. Requirements & User Roles

IMovies provides an end-to-end digital box-office experience across three access tiers:

1. **Guest:** Browse the curated Now Showing / Coming Soon catalog, filter by city, genre, and language, view full cast/synopsis/trailer metadata, and inspect theatre showtime availability.
2. **Customer (`user`):** Register/sign in, lock 1–8 seats on an interactive map, complete payment within the hold window, download QR-verified PDF e-tickets, manage profile/password, view upcoming/past/cancelled history, and cancel bookings outside the 2-hour pre-show cutoff for a full refund.
3. **Administrator (`admin`):** Seeded/protected operator account capable of uploading movie posters/backdrops, configuring theatres and multi-tier screens (Standard, Premium, Recliner + aisles), scheduling non-overlapping shows, cancelling/refunding shows, analyzing box-office aggregations, and validating gate QR passes.

## 2. Architecture & Design System

- **Backend:** Modular MVC REST API (`routes -> middleware -> controllers -> models -> utils`) in ES Modules (`server/`).
- **Frontend:** Dark cinematic UI (`#0b0d14` navy canvas with frosted `.glass` cards), **Rose/Crimson (`#f43f5e` / `#e11d48` / `#be123c`)** primary actions, **Warm Gold (`#facc15`)** strictly for IMDb-style ratings and Premium seats, and **Violet (`#a78bfa`)** outlines for Recliner seats.
- **Route Architecture:**
  - Storefront (`MainLayout`): `/`, `/movies`, `/movies/:id`, `/shows/:id/seats`, `/checkout/:bookingId`, `/booking/success/:id`, `/bookings`, `/profile`.
  - Admin Console (`DashboardLayout`): `/admin`, `/admin/movies`, `/admin/theatres`, `/admin/shows`, `/admin/bookings`, `/admin/verify`.

## 3. Atomic Concurrency Design

Because ticket holds expire frequently and standalone MongoDB instances do not run replica-set transactions, IMovies enforces double-booking prevention in a single conditional `Show.findOneAndUpdate`:
- Precondition: `$not: { $elemMatch: { seatId: { $in: uniqueSeatIds }, $or: [{ status: 'booked' }, { status: 'held', heldUntil: { $gt: now } }] } }`
- `arrayFilters`: only updates requested seats where `status === 'available'` OR (`status === 'held'` and `heldUntil <= now`).
- Post-check verifies modified lock count matches requested count before persisting `Booking`; otherwise performs immediate compensating release and returns `409 Conflict`.
