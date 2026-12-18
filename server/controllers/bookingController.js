import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Show from '../models/Show.js';
import Movie from '../models/Movie.js';
import Theatre from '../models/Theatre.js';
import {
  createPaymentOrder,
  verifyPaymentSignature,
  issuePaymentRefund,
  isRazorpayLiveConfigured
} from '../utils/razorpay.js';
import { generateTicketPdfBuffer, generateTicketQrDataUrl } from '../utils/ticketPdf.js';
import {
  sendBookingConfirmationEmail,
  sendBookingCancellationEmail
} from '../utils/email.js';

const MAX_SEATS_PER_BOOKING = 8;

const generateBookingRef = () => {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
    d.getDate()
  ).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `IM-${ymd}-${rand}`;
};

const releaseBookingSeatsOnShow = async (showId, bookingId) => {
  await Show.updateOne(
    { _id: showId },
    {
      $set: {
        'seats.$[heldSeat].status': 'available',
        'seats.$[heldSeat].heldBy': null,
        'seats.$[heldSeat].heldUntil': null,
        'seats.$[heldSeat].booking': null
      }
    },
    {
      arrayFilters: [{ 'heldSeat.booking': bookingId }]
    }
  );
};

export const holdSeats = async (req, res, next) => {
  try {
    const { showId, seatIds } = req.body;
    const uniqueSeatIds = [...new Set((seatIds || []).map((s) => String(s).trim().toUpperCase()).filter(Boolean))];

    if (uniqueSeatIds.length === 0 || uniqueSeatIds.length > MAX_SEATS_PER_BOOKING) {
      res.status(400);
      throw new Error(`Please select between 1 and ${MAX_SEATS_PER_BOOKING} unique seats`);
    }

    const show = await Show.findById(showId);
    if (!show) {
      res.status(404);
      throw new Error('Show not found');
    }

    const now = new Date();
    if (show.status !== 'scheduled' || show.startTime <= now) {
      res.status(400);
      throw new Error('Cannot book seats for a cancelled or past show');
    }

    const existingSeatSet = new Set(show.seats.map((s) => s.seatId));
    const invalidSeats = uniqueSeatIds.filter((id) => !existingSeatSet.has(id));
    if (invalidSeats.length > 0) {
      res.status(400);
      throw new Error(`Invalid seat ID(s): ${invalidSeats.join(', ')}`);
    }

    const holdMinutes = Math.max(1, Number(process.env.SEAT_HOLD_MINUTES || 8));
    const holdUntil = new Date(now.getTime() + holdMinutes * 60 * 1000);
    const bookingId = new mongoose.Types.ObjectId();

    const updatedShow = await Show.findOneAndUpdate(
      {
        _id: show._id,
        status: 'scheduled',
        startTime: { $gt: now },
        seats: {
          $not: {
            $elemMatch: {
              seatId: { $in: uniqueSeatIds },
              $or: [
                { status: 'booked' },
                { status: 'held', heldUntil: { $gt: now } }
              ]
            }
          }
        }
      },
      {
        $set: {
          'seats.$[targetSeat].status': 'held',
          'seats.$[targetSeat].heldBy': req.user._id,
          'seats.$[targetSeat].heldUntil': holdUntil,
          'seats.$[targetSeat].booking': bookingId
        }
      },
      {
        new: true,
        arrayFilters: [
          {
            'targetSeat.seatId': { $in: uniqueSeatIds },
            'targetSeat.status': { $in: ['available', 'held'] }
          }
        ]
      }
    );

    if (!updatedShow) {
      const latestShow = await Show.findById(show._id).select('seats');
      const unavailableSeats = (latestShow?.seats || [])
        .filter(
          (s) =>
            uniqueSeatIds.includes(s.seatId) &&
            (s.status === 'booked' || (s.status === 'held' && s.heldUntil && s.heldUntil > now))
        )
        .map((s) => s.seatId);

      return res.status(409).json({
        success: false,
        message: 'One or more selected seats are already held or booked',
        data: { unavailableSeats }
      });
    }

    // Verify full seat lock count and recompute prices strictly from Show seats
    const heldSeats = updatedShow.seats.filter(
      (s) => uniqueSeatIds.includes(s.seatId) && s.booking && s.booking.equals(bookingId)
    );

    if (heldSeats.length !== uniqueSeatIds.length) {
      await releaseBookingSeatsOnShow(show._id, bookingId);
      return res.status(409).json({
        success: false,
        message: 'Could not lock all requested seats atomically. Please retry.'
      });
    }

    const [movie, theatre] = await Promise.all([
      Movie.findById(updatedShow.movie).select('title poster duration certificate'),
      Theatre.findById(updatedShow.theatre).select('name city address screens')
    ]);
    const screen = theatre?.screens?.id(updatedShow.screenId);

    const bookedSeats = heldSeats.map((s) => ({
      seatId: s.seatId,
      category: s.category,
      price: Number(updatedShow.pricing?.[s.category] ?? s.price)
    }));

    const subtotal = bookedSeats.reduce((sum, s) => sum + s.price, 0);
    const convenienceFee = bookedSeats.length * 25;
    const tax = Math.round(convenienceFee * 0.18);
    const total = subtotal + convenienceFee + tax;

    try {
      const booking = await Booking.create({
        _id: bookingId,
        bookingRef: generateBookingRef(),
        user: req.user._id,
        show: updatedShow._id,
        movie: {
          movieId: movie?._id || updatedShow.movie,
          title: movie?.title || 'Movie',
          posterUrl: movie?.poster?.url || '',
          duration: movie?.duration || 0,
          certificate: movie?.certificate || 'UA',
          language: updatedShow.language,
          format: updatedShow.format
        },
        theatre: {
          theatreId: theatre?._id || updatedShow.theatre,
          name: theatre?.name || 'Theatre',
          city: theatre?.city || '',
          address: theatre?.address || '',
          screenName: screen?.name || 'Screen'
        },
        showStartTime: updatedShow.startTime,
        seats: bookedSeats,
        amounts: {
          subtotal,
          convenienceFee,
          tax,
          total
        },
        status: 'pending',
        holdExpiresAt: holdUntil
      });

      return res.status(201).json({
        success: true,
        message: `Held ${bookedSeats.length} seat(s) for ${holdMinutes} minutes`,
        data: booking
      });
    } catch (createErr) {
      await releaseBookingSeatsOnShow(show._id, bookingId);
      throw createErr;
    }
  } catch (error) {
    return next(error);
  }
};

export const createOrderForBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      res.status(404);
      throw new Error('Booking not found');
    }

    if (!booking.user.equals(req.user._id)) {
      res.status(403);
      throw new Error('Forbidden: not your booking');
    }

    if (booking.status !== 'pending') {
      res.status(409);
      throw new Error(`Booking cannot be paid because its status is ${booking.status}`);
    }

    const now = new Date();
    if (!booking.holdExpiresAt || booking.holdExpiresAt <= now) {
      await releaseBookingSeatsOnShow(booking.show, booking._id);
      booking.status = 'expired';
      booking.payment.status = 'failed';
      await booking.save();

      res.status(409);
      throw new Error('Seat hold has expired. Please select seats again.');
    }

    const order = await createPaymentOrder({
      amountInRupees: booking.amounts.total,
      bookingRef: booking.bookingRef,
      bookingId: booking._id
    });

    booking.payment.razorpayOrderId = order.orderId;
    booking.payment.status = 'created';
    await booking.save();

    return res.json({
      success: true,
      message: 'Payment order created successfully',
      data: {
        orderId: order.orderId,
        amount: order.amount,
        currency: order.currency,
        keyId: order.keyId,
        bookingRef: booking.bookingRef,
        isSimulated: order.isSimulated
      }
    });
  } catch (error) {
    return next(error);
  }
};

// Local test-mode helper ONLY active when real Razorpay keys are not set in non-production
export const simulateTestSignature = async (req, res, next) => {
  try {
    if (process.env.NODE_ENV === 'production' || isRazorpayLiveConfigured()) {
      res.status(403);
      throw new Error('Payment simulation endpoint is disabled when live Razorpay keys are configured');
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      res.status(404);
      throw new Error('Booking not found');
    }
    if (!booking.user.equals(req.user._id)) {
      res.status(403);
      throw new Error('Forbidden: not your booking');
    }
    if (!booking.payment?.razorpayOrderId) {
      res.status(400);
      throw new Error('Initiate payment order before completing test payment');
    }

    const razorpay_order_id = booking.payment.razorpayOrderId;
    const razorpay_payment_id = `pay_test_${crypto.randomBytes(6).toString('hex')}`;
    const razorpay_signature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    return res.json({
      success: true,
      message: 'Test Razorpay payload generated',
      data: {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const verifyPaymentAndConfirm = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      res.status(404);
      throw new Error('Booking not found');
    }

    if (!booking.user.equals(req.user._id)) {
      res.status(403);
      throw new Error('Forbidden: not your booking');
    }

    if (booking.status === 'confirmed') {
      return res.json({
        success: true,
        message: 'Booking is already confirmed',
        data: booking
      });
    }

    if (booking.status !== 'pending') {
      res.status(409);
      throw new Error(`Cannot complete payment on a ${booking.status} booking`);
    }

    const now = new Date();
    if (!booking.holdExpiresAt || booking.holdExpiresAt <= now) {
      await releaseBookingSeatsOnShow(booking.show, booking._id);
      booking.status = 'expired';
      booking.payment.status = 'failed';
      await booking.save();

      res.status(409);
      throw new Error('Seat hold has expired. Payment rejected and seats released.');
    }

    const orderIdToCheck = booking.payment?.razorpayOrderId || razorpay_order_id;
    const orderMatches =
      !booking.payment?.razorpayOrderId || booking.payment.razorpayOrderId === razorpay_order_id;

    const validSig =
      orderMatches &&
      verifyPaymentSignature({
        orderId: orderIdToCheck,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature
      });

    if (!validSig) {
      await releaseBookingSeatsOnShow(booking.show, booking._id);
      booking.status = 'expired';
      booking.payment.status = 'failed';
      booking.payment.razorpayPaymentId = razorpay_payment_id || '';
      booking.payment.razorpaySignature = razorpay_signature || '';
      await booking.save();

      res.status(400);
      throw new Error('Invalid payment signature. Booking cancelled and seats released.');
    }

    const seatIds = booking.seats.map((s) => s.seatId);

    const lockedShow = await Show.findOneAndUpdate(
      {
        _id: booking.show,
        status: 'scheduled',
        seats: {
          $all: seatIds.map((id) => ({
            $elemMatch: {
              seatId: id,
              status: 'held',
              booking: booking._id
            }
          }))
        }
      },
      {
        $set: {
          'seats.$[bookedSeat].status': 'booked',
          'seats.$[bookedSeat].heldUntil': null
        }
      },
      {
        new: true,
        arrayFilters: [
          {
            'bookedSeat.booking': booking._id,
            'bookedSeat.status': 'held'
          }
        ]
      }
    );

    if (!lockedShow) {
      await releaseBookingSeatsOnShow(booking.show, booking._id);
      booking.status = 'expired';
      booking.payment.status = 'failed';
      await booking.save();

      res.status(409);
      throw new Error('Held seats are no longer locked by this booking');
    }

    if (!process.env.TICKET_QR_SECRET) {
      throw new Error('TICKET_QR_SECRET is not configured');
    }

    const qrToken = jwt.sign(
      {
        bid: String(booking._id),
        ref: booking.bookingRef
      },
      process.env.TICKET_QR_SECRET,
      { expiresIn: '365d' }
    );

    booking.status = 'confirmed';
    booking.holdExpiresAt = null;
    booking.qrToken = qrToken;
    booking.payment.razorpayOrderId = orderIdToCheck;
    booking.payment.razorpayPaymentId = razorpay_payment_id;
    booking.payment.razorpaySignature = razorpay_signature;
    booking.payment.status = 'paid';
    booking.payment.paidAt = new Date();
    await booking.save();

    const [pdfBuffer, qrDataUrl] = await Promise.all([
      generateTicketPdfBuffer(booking),
      generateTicketQrDataUrl(qrToken)
    ]);

    sendBookingConfirmationEmail({ user: req.user, booking, pdfBuffer });

    const bookingObj = booking.toObject();
    bookingObj.qrDataUrl = qrDataUrl;

    return res.json({
      success: true,
      message: 'Payment verified and booking confirmed',
      data: bookingObj
    });
  } catch (error) {
    return next(error);
  }
};

export const releaseHold = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      res.status(404);
      throw new Error('Booking not found');
    }

    if (!booking.user.equals(req.user._id) && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Forbidden');
    }

    if (booking.status !== 'pending') {
      return res.json({
        success: true,
        message: `Booking is already ${booking.status}`,
        data: booking
      });
    }

    await releaseBookingSeatsOnShow(booking.show, booking._id);
    booking.status = 'expired';
    booking.payment.status = 'failed';
    await booking.save();

    return res.json({
      success: true,
      message: 'Seat hold released successfully',
      data: booking
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyBookings = async (req, res, next) => {
  try {
    const { filter = 'all', page = 1, limit = 10 } = req.query;
    const now = new Date();
    const query = { user: req.user._id };

    if (filter === 'upcoming') {
      query.status = 'confirmed';
      query.showStartTime = { $gte: now };
    } else if (filter === 'past') {
      query.status = 'confirmed';
      query.showStartTime = { $lt: now };
    } else if (filter === 'cancelled') {
      query.status = { $in: ['cancelled', 'expired'] };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

    const [bookings, total] = await Promise.all([
      Booking.find(query)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Booking.countDocuments(query)
    ]);

    return res.json({
      success: true,
      message: 'Bookings fetched successfully',
      data: bookings,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.max(1, Math.ceil(total / limitNum))
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const getBookingById = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('user', 'name email phone');
    if (!booking) {
      res.status(404);
      throw new Error('Booking not found');
    }

    const ownerId = booking.user?._id || booking.user;
    if (!ownerId.equals(req.user._id) && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Forbidden: not authorized to view this booking');
    }

    const obj = booking.toObject();
    if (booking.status === 'confirmed' && booking.qrToken) {
      obj.qrDataUrl = await generateTicketQrDataUrl(booking.qrToken);
    }

    return res.json({
      success: true,
      message: 'Booking retrieved successfully',
      data: obj
    });
  } catch (error) {
    return next(error);
  }
};

export const downloadBookingTicket = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      res.status(404);
      throw new Error('Booking not found');
    }

    if (!booking.user.equals(req.user._id) && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Forbidden: not authorized to download this ticket');
    }

    if (booking.status !== 'confirmed') {
      res.status(400);
      throw new Error('Ticket PDF is only available for confirmed bookings');
    }

    const pdfBuffer = await generateTicketPdfBuffer(booking);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${booking.bookingRef}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    return res.send(pdfBuffer);
  } catch (error) {
    return next(error);
  }
};

export const cancelBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('user', 'name email');
    if (!booking) {
      res.status(404);
      throw new Error('Booking not found');
    }

    const ownerId = booking.user?._id || booking.user;
    if (!ownerId.equals(req.user._id) && req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Forbidden: not authorized to cancel this booking');
    }

    if (booking.status !== 'confirmed') {
      res.status(400);
      throw new Error(`Only confirmed bookings can be cancelled (current status: ${booking.status})`);
    }

    const cutoffHours = Math.max(0, Number(process.env.CANCEL_CUTOFF_HOURS || 2));
    const cutoffDeadline = new Date(
      new Date(booking.showStartTime).getTime() - cutoffHours * 60 * 60 * 1000
    );

    if (new Date() >= cutoffDeadline) {
      res.status(422);
      throw new Error(
        `Cancellation is closed within ${cutoffHours} hour(s) of show start time`
      );
    }

    await releaseBookingSeatsOnShow(booking.show, booking._id);

    const reason = req.body?.reason || 'Cancelled by customer';
    const refund = await issuePaymentRefund({
      paymentId: booking.payment?.razorpayPaymentId,
      amountInRupees: booking.amounts?.total,
      reason
    });

    booking.status = 'cancelled';
    booking.cancelledAt = new Date();
    booking.cancelReason = reason;
    booking.payment.status = 'refunded';
    booking.payment.refundId = refund.refundId;
    await booking.save();

    if (booking.user) {
      sendBookingCancellationEmail({ user: booking.user, booking });
    }

    return res.json({
      success: true,
      message: 'Booking cancelled and refund initiated',
      data: booking
    });
  } catch (error) {
    return next(error);
  }
};
