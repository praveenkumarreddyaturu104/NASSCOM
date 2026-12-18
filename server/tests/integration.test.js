import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key';
process.env.TICKET_QR_SECRET = process.env.TICKET_QR_SECRET || 'test_qr_secret_key';
process.env.RAZORPAY_KEY_ID = 'rzp_test_placeholder';
process.env.RAZORPAY_KEY_SECRET = 'test_razorpay_secret_key';
process.env.SEAT_HOLD_MINUTES = '8';
process.env.CANCEL_CUTOFF_HOURS = '2';

import app from '../app.js';
import User from '../models/User.js';
import Movie from '../models/Movie.js';
import Theatre from '../models/Theatre.js';
import Show, { buildSeatsFromScreen } from '../models/Show.js';
import Booking from '../models/Booking.js';
import { emailLog } from '../utils/email.js';
import { releaseExpiredHolds } from '../utils/holdExpiryJob.js';

let server;
let baseUrl;
let adminToken;
let user1Token;
let user2Token;
let movieDoc;
let theatreDoc;
let screenDoc;
let todayShowDoc;
let nearShowDoc;
let futureShowDoc;

const request = async (path, { method = 'GET', token, body } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, buffer: buf };
  }

  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, data };
};

const signRzp = (orderId, paymentId) =>
  crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

before(async () => {
  await mongoose.connect('mongodb://localhost:27017/imovies_test');
  await Promise.all([
    Booking.deleteMany({}),
    Show.deleteMany({}),
    Theatre.deleteMany({}),
    Movie.deleteMany({}),
    User.deleteMany({})
  ]);

  await User.create({
    name: 'Test Admin',
    email: 'admin@testimovies.com',
    password: 'Password123',
    role: 'admin'
  });

  movieDoc = await Movie.create({
    title: 'Quantum Horizon',
    description: 'Sci-fi thriller test fixture movie.',
    genres: ['Sci-Fi', 'Thriller'],
    languages: ['English', 'Hindi'],
    duration: 130,
    releaseDate: new Date(),
    certificate: 'UA',
    rating: 8.8,
    director: 'Test Director',
    cast: [{ name: 'Alex Rao', role: 'Lead' }],
    status: 'now_showing'
  });

  theatreDoc = await Theatre.create({
    name: 'Test IMAX Central',
    city: 'Mumbai',
    address: 'Lower Parel, Mumbai',
    amenities: ['IMAX', 'Dolby Atmos'],
    screens: [
      {
        name: 'Screen 1',
        aisleAfter: [3],
        rows: [
          { label: 'A', seatCount: 6, category: 'standard' },
          { label: 'B', seatCount: 6, category: 'premium' },
          { label: 'G', seatCount: 4, category: 'recliner' }
        ]
      }
    ]
  });
  screenDoc = theatreDoc.screens[0];

  const now = Date.now();
  const pricing = { standard: 200, premium: 350, recliner: 600 };

  todayShowDoc = await Show.create({
    movie: movieDoc._id,
    theatre: theatreDoc._id,
    screenId: screenDoc._id,
    startTime: new Date(now + 4 * 60 * 60 * 1000),
    endTime: new Date(now + 6.5 * 60 * 60 * 1000),
    language: 'English',
    format: 'IMAX',
    pricing,
    seats: buildSeatsFromScreen(screenDoc, pricing)
  });

  // Starts in 45 min (< 2h cutoff) for cutoff cancellation test
  nearShowDoc = await Show.create({
    movie: movieDoc._id,
    theatre: theatreDoc._id,
    screenId: screenDoc._id,
    startTime: new Date(now + 45 * 60 * 1000),
    endTime: new Date(now + 3 * 60 * 60 * 1000),
    language: 'Hindi',
    format: '2D',
    pricing,
    seats: buildSeatsFromScreen(screenDoc, pricing)
  });

  // Starts 4 days later for wrong_date QR test
  futureShowDoc = await Show.create({
    movie: movieDoc._id,
    theatre: theatreDoc._id,
    screenId: screenDoc._id,
    startTime: new Date(now + 4 * 24 * 60 * 60 * 1000),
    endTime: new Date(now + (4 * 24 + 2.5) * 60 * 60 * 1000),
    language: 'English',
    format: '2D',
    pricing,
    seats: buildSeatsFromScreen(screenDoc, pricing)
  });

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  if (server) await new Promise((resolve) => server.close(resolve));
});

test('Scenario 1: Register, login, wrong password, expired token, customer calling admin -> 403', async () => {
  // Register ignoring attempted role injection
  const reg1 = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'User One',
      email: 'u1@testimovies.com',
      password: 'User@1234',
      role: 'admin'
    }
  });
  assert.equal(reg1.status, 201);
  assert.equal(reg1.data.data.role, 'user');
  user1Token = reg1.data.data.token;

  const reg2 = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'User Two', email: 'u2@testimovies.com', password: 'User@1234' }
  });
  assert.equal(reg2.status, 201);
  user2Token = reg2.data.data.token;

  // Wrong password
  const badLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'u1@testimovies.com', password: 'WrongPassword' }
  });
  assert.equal(badLogin.status, 401);

  // Admin login
  const adminLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@testimovies.com', password: 'Password123' }
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.data.role, 'admin');
  adminToken = adminLogin.data.data.token;

  // Expired token check
  const expiredToken = jwt.sign({ id: reg1.data.data._id }, process.env.JWT_SECRET, {
    expiresIn: -10
  });
  const expiredRes = await request('/api/auth/me', { token: expiredToken });
  assert.equal(expiredRes.status, 401);

  // Customer calling admin route -> 403
  const forbiddenStats = await request('/api/admin/stats', { token: user1Token });
  assert.equal(forbiddenStats.status, 403);
});

test('Scenario 2: Concurrent seat hold race -> one succeeds (201), one gets 409', async () => {
  const [resA, resB] = await Promise.all([
    request('/api/bookings/hold', {
      method: 'POST',
      token: user1Token,
      body: { showId: todayShowDoc._id, seatIds: ['A1', 'A2'] }
    }),
    request('/api/bookings/hold', {
      method: 'POST',
      token: user2Token,
      body: { showId: todayShowDoc._id, seatIds: ['A2', 'A3'] }
    })
  ]);

  const statuses = [resA.status, resB.status].sort();
  assert.deepEqual(statuses, [201, 409]);

  const conflictRes = resA.status === 409 ? resA : resB;
  assert.ok(conflictRes.data.data.unavailableSeats.includes('A2'));

  // Release winning hold cleanly
  const winRes = resA.status === 201 ? resA : resB;
  const winToken = resA.status === 201 ? user1Token : user2Token;
  await request(`/api/bookings/${winRes.data.data._id}/hold`, {
    method: 'DELETE',
    token: winToken
  });
});

test('Scenario 3: Hold expires -> payment rejected & seats return to available', async () => {
  const holdRes = await request('/api/bookings/hold', {
    method: 'POST',
    token: user1Token,
    body: { showId: todayShowDoc._id, seatIds: ['A4'] }
  });
  assert.equal(holdRes.status, 201);
  const bookingId = holdRes.data.data._id;

  // Backdate expiry timestamps in DB
  const past = new Date(Date.now() - 60 * 1000);
  await Booking.updateOne({ _id: bookingId }, { $set: { holdExpiresAt: past } });
  await Show.updateOne(
    { _id: todayShowDoc._id },
    { $set: { 'seats.$[s].heldUntil': past } },
    { arrayFilters: [{ 's.seatId': 'A4' }] }
  );

  // Payment on expired hold rejected
  const payRes = await request(`/api/bookings/${bookingId}/pay`, {
    method: 'POST',
    token: user1Token
  });
  assert.equal(payRes.status, 409);

  // Run background expiry helper too and verify seat A4 is available again
  await releaseExpiredHolds();
  const showAfter = await request(`/api/shows/${todayShowDoc._id}`);
  const a4 = showAfter.data.data.seats.find((s) => s.seatId === 'A4');
  assert.equal(a4.status, 'available');
});

test('Scenario 4: Tampered Razorpay signature -> rejected & seats released', async () => {
  const holdRes = await request('/api/bookings/hold', {
    method: 'POST',
    token: user1Token,
    body: { showId: todayShowDoc._id, seatIds: ['A5'] }
  });
  assert.equal(holdRes.status, 201);
  const bookingId = holdRes.data.data._id;

  const payRes = await request(`/api/bookings/${bookingId}/pay`, {
    method: 'POST',
    token: user1Token
  });
  assert.equal(payRes.status, 200);

  const badVerify = await request(`/api/bookings/${bookingId}/verify`, {
    method: 'POST',
    token: user1Token,
    body: {
      razorpay_order_id: payRes.data.data.orderId,
      razorpay_payment_id: 'pay_tampered_123',
      razorpay_signature: 'tampered_bad_sig'
    }
  });
  assert.equal(badVerify.status, 400);

  const showAfter = await request(`/api/shows/${todayShowDoc._id}`);
  const a5 = showAfter.data.data.seats.find((s) => s.seatId === 'A5');
  assert.equal(a5.status, 'available');
});

test('Scenario 5, 6 & 8: Server ignores spoofed prices, verifies HMAC -> PDF/QR/email & Admin QR scan rules', async () => {
  const emailCountBefore = emailLog.length;

  // Scenario 6: try spoofing price=1 & standard category on recliner seat G1 (600 INR)
  const holdRes = await request('/api/bookings/hold', {
    method: 'POST',
    token: user1Token,
    body: {
      showId: todayShowDoc._id,
      seatIds: ['G1'],
      price: 1,
      category: 'standard',
      amounts: { subtotal: 1, total: 1 }
    }
  });
  assert.equal(holdRes.status, 201);
  const booking = holdRes.data.data;
  assert.equal(booking.seats[0].category, 'recliner');
  assert.equal(booking.seats[0].price, 600);
  assert.equal(booking.amounts.subtotal, 600);
  assert.equal(booking.amounts.convenienceFee, 25);
  assert.equal(booking.amounts.tax, 5);
  assert.equal(booking.amounts.total, 630);

  // Pay + valid HMAC verification
  const payRes = await request(`/api/bookings/${booking._id}/pay`, {
    method: 'POST',
    token: user1Token
  });
  const paymentId = 'pay_valid_test_001';
  const verifyRes = await request(`/api/bookings/${booking._id}/verify`, {
    method: 'POST',
    token: user1Token,
    body: {
      razorpay_order_id: payRes.data.data.orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signRzp(payRes.data.data.orderId, paymentId)
    }
  });
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.data.data.status, 'confirmed');
  const qrToken = verifyRes.data.data.qrToken;
  assert.ok(qrToken);
  assert.ok(verifyRes.data.data.qrDataUrl.startsWith('data:image/png;base64,'));
  assert.ok(emailLog.length > emailCountBefore);

  // Download PDF Ticket
  const pdfRes = await request(`/api/bookings/${booking._id}/ticket`, { token: user1Token });
  assert.equal(pdfRes.status, 200);
  assert.ok(pdfRes.buffer.subarray(0, 4).toString('utf8') === '%PDF');

  // Scenario 8: Admin verify first scan OK, second scan already_used, invalid rejected
  const scan1 = await request('/api/admin/tickets/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken }
  });
  assert.equal(scan1.status, 200);
  assert.equal(scan1.data.data.result, 'valid');

  const scan2 = await request('/api/admin/tickets/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken }
  });
  assert.equal(scan2.status, 409);
  assert.equal(scan2.data.data.result, 'already_used');

  const scanFake = await request('/api/admin/tickets/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken: 'bad.jwt.token' }
  });
  assert.equal(scanFake.status, 400);
  assert.equal(scanFake.data.data.result, 'invalid');

  // Wrong-date QR check (+4 days future show)
  const futureHold = await request('/api/bookings/hold', {
    method: 'POST',
    token: user1Token,
    body: { showId: futureShowDoc._id, seatIds: ['A1'] }
  });
  const futurePay = await request(`/api/bookings/${futureHold.data.data._id}/pay`, {
    method: 'POST',
    token: user1Token
  });
  const futureVerify = await request(`/api/bookings/${futureHold.data.data._id}/verify`, {
    method: 'POST',
    token: user1Token,
    body: {
      razorpay_order_id: futurePay.data.data.orderId,
      razorpay_payment_id: 'pay_future_1',
      razorpay_signature: signRzp(futurePay.data.data.orderId, 'pay_future_1')
    }
  });
  const wrongDateScan = await request('/api/admin/tickets/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken: futureVerify.data.data.qrToken }
  });
  assert.equal(wrongDateScan.status, 422);
  assert.equal(wrongDateScan.data.data.result, 'wrong_date');
});

test('Scenario 7 & 8 (cancelled QR): Cancel before cutoff succeeds & refunds; after cutoff rejected', async () => {
  // Confirm booking on todayShow (+4h > 2h cutoff)
  const hold1 = await request('/api/bookings/hold', {
    method: 'POST',
    token: user2Token,
    body: { showId: todayShowDoc._id, seatIds: ['B1'] }
  });
  const pay1 = await request(`/api/bookings/${hold1.data.data._id}/pay`, {
    method: 'POST',
    token: user2Token
  });
  const conf1 = await request(`/api/bookings/${hold1.data.data._id}/verify`, {
    method: 'POST',
    token: user2Token,
    body: {
      razorpay_order_id: pay1.data.data.orderId,
      razorpay_payment_id: 'pay_cancel_ok',
      razorpay_signature: signRzp(pay1.data.data.orderId, 'pay_cancel_ok')
    }
  });
  assert.equal(conf1.status, 200);

  const cancelOk = await request(`/api/bookings/${conf1.data.data._id}/cancel`, {
    method: 'POST',
    token: user2Token
  });
  assert.equal(cancelOk.status, 200);
  assert.equal(cancelOk.data.data.status, 'cancelled');
  assert.equal(cancelOk.data.data.payment.status, 'refunded');

  // Cancelled QR scan rejected
  const cancelledScan = await request('/api/admin/tickets/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken: conf1.data.data.qrToken }
  });
  assert.equal(cancelledScan.status, 409);
  assert.equal(cancelledScan.data.data.result, 'cancelled');

  // Near show (+45m < 2h cutoff) cancellation rejected
  const holdNear = await request('/api/bookings/hold', {
    method: 'POST',
    token: user2Token,
    body: { showId: nearShowDoc._id, seatIds: ['A1'] }
  });
  const payNear = await request(`/api/bookings/${holdNear.data.data._id}/pay`, {
    method: 'POST',
    token: user2Token
  });
  const confNear = await request(`/api/bookings/${holdNear.data.data._id}/verify`, {
    method: 'POST',
    token: user2Token,
    body: {
      razorpay_order_id: payNear.data.data.orderId,
      razorpay_payment_id: 'pay_near_1',
      razorpay_signature: signRzp(payNear.data.data.orderId, 'pay_near_1')
    }
  });
  const cancelLate = await request(`/api/bookings/${confNear.data.data._id}/cancel`, {
    method: 'POST',
    token: user2Token
  });
  assert.equal(cancelLate.status, 422);
});

test('Scenario 9: Delete guards on confirmed bookings & overlapping show rejected', async () => {
  // Overlapping show on same screen
  const overlapStart = new Date(todayShowDoc.startTime.getTime() + 30 * 60 * 1000);
  const overlapRes = await request('/api/shows', {
    method: 'POST',
    token: adminToken,
    body: {
      movie: movieDoc._id,
      theatre: theatreDoc._id,
      screenId: screenDoc._id,
      startTime: overlapStart.toISOString(),
      language: 'English',
      format: '2D',
      pricing: { standard: 200, premium: 300, recliner: 450 }
    }
  });
  assert.equal(overlapRes.status, 409);

  // Delete show & theatre with confirmed bookings -> 409
  const delShow = await request(`/api/shows/${todayShowDoc._id}`, {
    method: 'DELETE',
    token: adminToken
  });
  assert.equal(delShow.status, 409);

  const delTheatre = await request(`/api/theatres/${theatreDoc._id}`, {
    method: 'DELETE',
    token: adminToken
  });
  assert.equal(delTheatre.status, 409);

  // Cancel show refunds confirmed bookings
  const cancelShowRes = await request(`/api/shows/${todayShowDoc._id}/cancel`, {
    method: 'PATCH',
    token: adminToken
  });
  assert.equal(cancelShowRes.status, 200);
  assert.ok(cancelShowRes.data.data.refundedCount >= 1);
});

test('Scenario 10: Movie search/filter/pagination, grouped shows & admin stats aggregation', async () => {
  const moviesRes = await request(
    '/api/movies?q=Quantum&genre=Sci-Fi&language=English&city=Mumbai&page=1&limit=5'
  );
  assert.equal(moviesRes.status, 200);
  assert.equal(moviesRes.data.data.length, 1);
  assert.equal(moviesRes.data.pagination.total, 1);

  const showsRes = await request(`/api/shows?movie=${movieDoc._id}&city=Mumbai`);
  assert.equal(showsRes.status, 200);
  assert.ok(showsRes.data.data.length >= 1);

  const statsRes = await request('/api/admin/stats', { token: adminToken });
  assert.equal(statsRes.status, 200);
  assert.equal(statsRes.data.data.revenuePerDay.length, 14);
  assert.ok(statsRes.data.data.kpis.totalRevenue > 0);
});
