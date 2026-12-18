import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Show from '../models/Show.js';
import Movie from '../models/Movie.js';
import Theatre from '../models/Theatre.js';
import User from '../models/User.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatDayKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getAdminStats = async (req, res, next) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const fourteenDaysAgo = new Date(startOfToday);
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);

    const [
      revenueAgg,
      bookingsTodayCount,
      activeShowsCount,
      moviesCount,
      theatresCount,
      topMoviesAgg,
      dailyRevenueAgg,
      occupancyAgg
    ] = await Promise.all([
      Booking.aggregate([
        { $match: { status: 'confirmed' } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$amounts.total' },
            confirmedBookings: { $sum: 1 },
            ticketsSold: { $sum: { $size: '$seats' } }
          }
        }
      ]),
      Booking.countDocuments({ status: 'confirmed', createdAt: { $gte: startOfToday } }),
      Show.countDocuments({ status: 'scheduled', startTime: { $gte: now } }),
      Movie.countDocuments({ status: { $ne: 'archived' } }),
      Theatre.countDocuments(),
      Booking.aggregate([
        { $match: { status: 'confirmed' } },
        {
          $group: {
            _id: '$movie.movieId',
            title: { $first: '$movie.title' },
            revenue: { $sum: '$amounts.total' },
            bookings: { $sum: 1 },
            tickets: { $sum: { $size: '$seats' } }
          }
        },
        { $sort: { revenue: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'movies',
            localField: '_id',
            foreignField: '_id',
            as: 'movieDoc'
          }
        },
        { $unwind: { path: '$movieDoc', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            title: { $ifNull: ['$movieDoc.title', '$title'] },
            posterUrl: '$movieDoc.poster.url',
            revenue: 1,
            bookings: 1,
            tickets: 1
          }
        }
      ]),
      Booking.aggregate([
        { $match: { status: 'confirmed', createdAt: { $gte: fourteenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$amounts.total' },
            bookings: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Show.aggregate([
        { $match: { status: 'scheduled' } },
        { $unwind: '$seats' },
        {
          $group: {
            _id: '$theatre',
            totalSeats: { $sum: 1 },
            bookedSeats: {
              $sum: { $cond: [{ $eq: ['$seats.status', 'booked'] }, 1, 0] }
            }
          }
        },
        {
          $lookup: {
            from: 'theatres',
            localField: '_id',
            foreignField: '_id',
            as: 'theatreDoc'
          }
        },
        { $unwind: '$theatreDoc' },
        {
          $project: {
            _id: 1,
            name: '$theatreDoc.name',
            city: '$theatreDoc.city',
            totalSeats: 1,
            bookedSeats: 1,
            occupancyRate: {
              $cond: [
                { $gt: ['$totalSeats', 0] },
                { $round: [{ $multiply: [{ $divide: ['$bookedSeats', '$totalSeats'] }, 100] }, 1] },
                0
              ]
            }
          }
        },
        { $sort: { occupancyRate: -1, bookedSeats: -1 } }
      ])
    ]);

    const dailyMap = new Map(dailyRevenueAgg.map((d) => [d._id, d]));
    const revenuePerDay = [];
    for (let i = 0; i < 14; i += 1) {
      const date = new Date(fourteenDaysAgo);
      date.setDate(fourteenDaysAgo.getDate() + i);
      const key = formatDayKey(date);
      const found = dailyMap.get(key);
      revenuePerDay.push({
        date: key,
        revenue: found?.revenue || 0,
        bookings: found?.bookings || 0
      });
    }

    const summary = revenueAgg[0] || {
      totalRevenue: 0,
      confirmedBookings: 0,
      ticketsSold: 0
    };

    return res.json({
      success: true,
      message: 'Admin dashboard stats retrieved',
      data: {
        kpis: {
          totalRevenue: summary.totalRevenue,
          confirmedBookings: summary.confirmedBookings,
          ticketsSold: summary.ticketsSold,
          bookingsToday: bookingsTodayCount,
          activeShows: activeShowsCount,
          totalMovies: moviesCount,
          totalTheatres: theatresCount
        },
        topMovies: topMoviesAgg,
        revenuePerDay,
        occupancyByTheatre: occupancyAgg
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const getAdminBookings = async (req, res, next) => {
  try {
    const { status, movie, theatre, date, q, page = 1, limit = 15 } = req.query;
    const filter = {};

    if (status && status !== 'all') filter.status = status;
    if (movie && mongoose.Types.ObjectId.isValid(movie)) {
      filter['movie.movieId'] = new mongoose.Types.ObjectId(movie);
    }
    if (theatre && mongoose.Types.ObjectId.isValid(theatre)) {
      filter['theatre.theatreId'] = new mongoose.Types.ObjectId(theatre);
    }
    if (date) {
      const dayStart = new Date(`${date}T00:00:00.000`);
      const dayEnd = new Date(`${date}T23:59:59.999`);
      if (!Number.isNaN(dayStart.getTime())) {
        filter.showStartTime = { $gte: dayStart, $lte: dayEnd };
      }
    }

    if (q && q.trim()) {
      const rx = new RegExp(escapeRegex(q.trim()), 'i');
      const matchingUsers = await User.find({
        $or: [{ email: rx }, { name: rx }]
      }).select('_id');

      filter.$or = [
        { bookingRef: rx },
        { 'movie.title': rx },
        ...(matchingUsers.length ? [{ user: { $in: matchingUsers.map((u) => u._id) } }] : [])
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('user', 'name email phone')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Booking.countDocuments(filter)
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

export const verifyTicketQr = async (req, res, next) => {
  try {
    const { qrToken } = req.body;

    if (!process.env.TICKET_QR_SECRET) {
      throw new Error('TICKET_QR_SECRET is not configured');
    }

    let decoded;
    try {
      decoded = jwt.verify(String(qrToken).trim(), process.env.TICKET_QR_SECRET);
    } catch {
      return res.status(400).json({
        success: false,
        message: 'Invalid or tampered ticket QR token',
        data: { result: 'invalid', valid: false }
      });
    }

    const booking = await Booking.findById(decoded.bid).populate('user', 'name email phone');
    if (!booking || booking.bookingRef !== decoded.ref) {
      return res.status(404).json({
        success: false,
        message: 'Ticket booking not found',
        data: { result: 'invalid', valid: false }
      });
    }

    if (booking.status === 'cancelled' || booking.status === 'expired') {
      return res.status(409).json({
        success: false,
        message: `Ticket cannot be used because booking is ${booking.status}`,
        data: { result: 'cancelled', valid: false, booking }
      });
    }

    if (booking.status !== 'confirmed') {
      return res.status(400).json({
        success: false,
        message: 'Ticket payment has not been confirmed',
        data: { result: 'invalid', valid: false, booking }
      });
    }

    if (booking.checkedIn) {
      return res.status(409).json({
        success: false,
        message: `Ticket already used (checked in at ${new Date(booking.checkedInAt).toLocaleString('en-IN')})`,
        data: { result: 'already_used', valid: false, booking }
      });
    }

    const show = await Show.findById(booking.show).select('startTime endTime status');
    const now = new Date();
    const showEnd = show?.endTime ? new Date(show.endTime) : new Date(new Date(booking.showStartTime).getTime() + 3 * 60 * 60 * 1000);
    const showStart = new Date(show?.startTime || booking.showStartTime);

    const sameCalendarDay =
      showStart.getFullYear() === now.getFullYear() &&
      showStart.getMonth() === now.getMonth() &&
      showStart.getDate() === now.getDate();

    const withinWindow = showStart.getTime() - now.getTime() <= 18 * 60 * 60 * 1000;

    if (now > showEnd || (!sameCalendarDay && !withinWindow)) {
      return res.status(422).json({
        success: false,
        message: 'Wrong date/time: show has ended or ticket is scheduled for a different day',
        data: { result: 'wrong_date', valid: false, booking }
      });
    }

    booking.checkedIn = true;
    booking.checkedInAt = now;
    booking.checkedInBy = req.user._id;
    await booking.save();

    return res.json({
      success: true,
      message: 'Valid ticket — entry granted and marked checked in',
      data: { result: 'valid', valid: true, booking }
    });
  } catch (error) {
    return next(error);
  }
};

export const lookupTicketByRef = async (req, res, next) => {
  try {
    const ref = String(req.query.bookingRef || '').trim();
    if (!ref) {
      res.status(400);
      throw new Error('bookingRef query parameter is required');
    }

    const booking = await Booking.findOne({
      bookingRef: new RegExp(`^${escapeRegex(ref)}$`, 'i')
    }).populate('user', 'name email phone');

    if (!booking) {
      res.status(404);
      throw new Error(`No booking found with reference ${ref}`);
    }

    return res.json({
      success: true,
      message: 'Booking retrieved for manual verification',
      data: booking
    });
  } catch (error) {
    return next(error);
  }
};
