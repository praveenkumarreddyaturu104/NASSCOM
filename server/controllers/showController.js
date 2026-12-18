import mongoose from 'mongoose';
import Show, { buildSeatsFromScreen } from '../models/Show.js';
import Movie from '../models/Movie.js';
import Theatre from '../models/Theatre.js';
import Booking from '../models/Booking.js';
import { issuePaymentRefund } from '../utils/razorpay.js';
import { sendBookingCancellationEmail } from '../utils/email.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getAdminShows = async (req, res, next) => {
  try {
    const { movie, theatre, date, status, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (movie && mongoose.Types.ObjectId.isValid(movie)) filter.movie = movie;
    if (theatre && mongoose.Types.ObjectId.isValid(theatre)) filter.theatre = theatre;
    if (status && status !== 'all') filter.status = status;

    if (date) {
      const dayStart = new Date(`${date}T00:00:00.000`);
      const dayEnd = new Date(`${date}T23:59:59.999`);
      if (!Number.isNaN(dayStart.getTime())) {
        filter.startTime = { $gte: dayStart, $lte: dayEnd };
      }
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

    const [shows, total] = await Promise.all([
      Show.find(filter)
        .select('-seats.heldBy -seats.booking')
        .populate('movie', 'title duration certificate poster')
        .populate('theatre', 'name city screens')
        .sort({ startTime: 1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Show.countDocuments(filter)
    ]);

    const now = new Date();
    const formatted = shows.map((s) => {
      const screen = s.theatre?.screens?.find((scr) => String(scr._id) === String(s.screenId));
      const totalSeats = s.seats?.length || 0;
      const bookedSeats = (s.seats || []).filter((seat) => seat.status === 'booked').length;
      const availableSeats = (s.seats || []).filter(
        (seat) => seat.status === 'available' || (seat.status === 'held' && (!seat.heldUntil || seat.heldUntil <= now))
      ).length;

      return {
        _id: s._id,
        movie: s.movie,
        theatre: s.theatre
          ? { _id: s.theatre._id, name: s.theatre.name, city: s.theatre.city }
          : null,
        screenId: s.screenId,
        screenName: screen?.name || 'Screen',
        startTime: s.startTime,
        endTime: s.endTime,
        language: s.language,
        format: s.format,
        pricing: s.pricing,
        status: s.status,
        totalSeats,
        bookedSeats,
        availableSeats
      };
    });

    return res.json({
      success: true,
      message: 'Admin shows fetched successfully',
      data: formatted,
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

export const getShows = async (req, res, next) => {
  try {
    const {
      movie,
      city,
      date,
      theatre,
      language,
      format,
      includePast,
      status
    } = req.query;

    const now = new Date();
    const matchStage = {};

    if (status && status !== 'all') {
      matchStage.status = status;
    } else if (status !== 'all') {
      matchStage.status = 'scheduled';
    }

    if (movie && mongoose.Types.ObjectId.isValid(movie)) {
      matchStage.movie = new mongoose.Types.ObjectId(movie);
    }
    if (theatre && mongoose.Types.ObjectId.isValid(theatre)) {
      matchStage.theatre = new mongoose.Types.ObjectId(theatre);
    }
    if (language && language !== 'all') {
      matchStage.language = new RegExp(`^${escapeRegex(language.trim())}$`, 'i');
    }
    if (format && format !== 'all') {
      matchStage.format = format;
    }

    if (date) {
      const dayStart = new Date(`${date}T00:00:00.000`);
      const dayEnd = new Date(`${date}T23:59:59.999`);
      if (!Number.isNaN(dayStart.getTime())) {
        const lowerBound = includePast === 'true' ? dayStart : new Date(Math.max(dayStart.getTime(), now.getTime()));
        matchStage.startTime = { $gte: lowerBound, $lte: dayEnd };
      }
    } else if (includePast !== 'true') {
      matchStage.startTime = { $gte: now };
    }

    const cityRx = city && city !== 'all' ? new RegExp(`^${escapeRegex(city.trim())}$`, 'i') : null;

    const pipeline = [
      { $match: matchStage },
      {
        $lookup: {
          from: 'theatres',
          localField: 'theatre',
          foreignField: '_id',
          as: 'theatreDoc'
        }
      },
      { $unwind: '$theatreDoc' },
      ...(cityRx ? [{ $match: { 'theatreDoc.city': cityRx } }] : []),
      {
        $lookup: {
          from: 'movies',
          localField: 'movie',
          foreignField: '_id',
          as: 'movieDoc'
        }
      },
      { $unwind: '$movieDoc' },
      {
        $addFields: {
          totalSeats: { $size: '$seats' },
          availableSeats: {
            $size: {
              $filter: {
                input: '$seats',
                as: 's',
                cond: {
                  $or: [
                    { $eq: ['$$s.status', 'available'] },
                    {
                      $and: [
                        { $eq: ['$$s.status', 'held'] },
                        { $lte: ['$$s.heldUntil', now] }
                      ]
                    }
                  ]
                }
              }
            }
          },
          matchedScreen: {
            $first: {
              $filter: {
                input: '$theatreDoc.screens',
                as: 'scr',
                cond: { $eq: ['$$scr._id', '$screenId'] }
              }
            }
          }
        }
      },
      {
        $project: {
          _id: 1,
          movie: {
            _id: '$movieDoc._id',
            title: '$movieDoc.title',
            duration: '$movieDoc.duration',
            certificate: '$movieDoc.certificate',
            poster: '$movieDoc.poster'
          },
          theatreId: '$theatreDoc._id',
          screenId: 1,
          screenName: { $ifNull: ['$matchedScreen.name', 'Screen'] },
          startTime: 1,
          endTime: 1,
          language: 1,
          format: 1,
          pricing: 1,
          status: 1,
          totalSeats: 1,
          availableSeats: 1,
          theatreDoc: {
            _id: '$theatreDoc._id',
            name: '$theatreDoc.name',
            city: '$theatreDoc.city',
            address: '$theatreDoc.address',
            amenities: '$theatreDoc.amenities'
          }
        }
      },
      { $sort: { startTime: 1 } },
      {
        $group: {
          _id: '$theatreDoc._id',
          theatre: { $first: '$theatreDoc' },
          shows: {
            $push: {
              _id: '$_id',
              movie: '$movie',
              screenId: '$screenId',
              screenName: '$screenName',
              startTime: '$startTime',
              endTime: '$endTime',
              language: '$language',
              format: '$format',
              pricing: '$pricing',
              status: '$status',
              totalSeats: '$totalSeats',
              availableSeats: '$availableSeats'
            }
          }
        }
      },
      { $sort: { 'theatre.name': 1 } }
    ];

    const grouped = await Show.aggregate(pipeline);

    return res.json({
      success: true,
      message: 'Shows fetched successfully',
      data: grouped
    });
  } catch (error) {
    return next(error);
  }
};

export const getShowById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400);
      throw new Error('Invalid show ID');
    }

    const show = await Show.findById(id)
      .populate('movie', 'title description genres languages duration releaseDate certificate rating poster backdrop')
      .populate('theatre', 'name city address amenities screens');

    if (!show) {
      res.status(404);
      throw new Error('Show not found');
    }

    const screen = show.theatre?.screens?.id(show.screenId) || null;
    const now = new Date();

    const seatMap = show.seats.map((seat) => {
      const isExpiredHold = seat.status === 'held' && (!seat.heldUntil || seat.heldUntil <= now);
      return {
        seatId: seat.seatId,
        row: seat.row,
        number: seat.number,
        category: seat.category,
        price: seat.price,
        status: isExpiredHold ? 'available' : seat.status,
        heldUntil: isExpiredHold ? null : seat.heldUntil
      };
    });

    const availableCount = seatMap.filter((s) => s.status === 'available').length;

    return res.json({
      success: true,
      message: 'Show details fetched successfully',
      data: {
        _id: show._id,
        movie: show.movie,
        theatre: {
          _id: show.theatre?._id,
          name: show.theatre?.name,
          city: show.theatre?.city,
          address: show.theatre?.address,
          amenities: show.theatre?.amenities || []
        },
        screenId: show.screenId,
        screen: screen
          ? {
              _id: screen._id,
              name: screen.name,
              rows: screen.rows,
              aisleAfter: screen.aisleAfter || [],
              totalSeats: screen.totalSeats
            }
          : null,
        startTime: show.startTime,
        endTime: show.endTime,
        language: show.language,
        format: show.format,
        pricing: show.pricing,
        status: show.status,
        totalSeats: seatMap.length,
        availableSeats: availableCount,
        seats: seatMap
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const createShow = async (req, res, next) => {
  try {
    const { movie: movieId, theatre: theatreId, screenId, startTime, language, format, pricing } = req.body;

    const [movie, theatre] = await Promise.all([
      Movie.findById(movieId),
      Theatre.findById(theatreId)
    ]);

    if (!movie) {
      res.status(404);
      throw new Error('Movie not found');
    }
    if (!theatre) {
      res.status(404);
      throw new Error('Theatre not found');
    }

    const screen = theatre.screens.id(screenId);
    if (!screen) {
      res.status(404);
      throw new Error('Screen not found in this theatre');
    }

    const start = new Date(startTime);
    if (Number.isNaN(start.getTime())) {
      res.status(400);
      throw new Error('Invalid startTime');
    }

    // 20-minute housekeeping & trailer buffer after movie runtime (fallback 150m if TBA)
    const end = new Date(start.getTime() + ((movie.duration || 150) + 20) * 60 * 1000);

    const overlap = await Show.findOne({
      theatre: theatre._id,
      screenId: screen._id,
      status: 'scheduled',
      startTime: { $lt: end },
      endTime: { $gt: start }
    });

    if (overlap) {
      res.status(409);
      throw new Error(
        `Show overlaps with an existing scheduled show (${new Date(overlap.startTime).toISOString()} - ${new Date(overlap.endTime).toISOString()})`
      );
    }

    const sanitizedPricing = {
      standard: Number(pricing?.standard ?? 200),
      premium: Number(pricing?.premium ?? 320),
      recliner: Number(pricing?.recliner ?? 480)
    };

    const seats = buildSeatsFromScreen(screen, sanitizedPricing);

    const show = await Show.create({
      movie: movie._id,
      theatre: theatre._id,
      screenId: screen._id,
      startTime: start,
      endTime: end,
      language: String(language).trim(),
      format: format || '2D',
      pricing: sanitizedPricing,
      seats,
      status: 'scheduled'
    });

    return res.status(201).json({
      success: true,
      message: 'Show scheduled successfully',
      data: show
    });
  } catch (error) {
    return next(error);
  }
};

export const updateShow = async (req, res, next) => {
  try {
    const show = await Show.findById(req.params.id);
    if (!show) {
      res.status(404);
      throw new Error('Show not found');
    }

    const hasConfirmed = await Booking.exists({ show: show._id, status: 'confirmed' });
    if (hasConfirmed) {
      res.status(409);
      throw new Error('Cannot modify a show that already has confirmed bookings. Use cancel show instead.');
    }

    const { startTime, language, format, pricing } = req.body;

    if (startTime) {
      const movie = await Movie.findById(show.movie);
      const nextStart = new Date(startTime);
      const nextEnd = new Date(nextStart.getTime() + ((movie?.duration || 120) + 20) * 60 * 1000);

      const overlap = await Show.findOne({
        _id: { $ne: show._id },
        theatre: show.theatre,
        screenId: show.screenId,
        status: 'scheduled',
        startTime: { $lt: nextEnd },
        endTime: { $gt: nextStart }
      });

      if (overlap) {
        res.status(409);
        throw new Error('Updated time overlaps with another scheduled show on this screen');
      }

      show.startTime = nextStart;
      show.endTime = nextEnd;
    }

    if (language !== undefined) show.language = String(language).trim();
    if (format !== undefined) show.format = format;

    if (pricing) {
      show.pricing = {
        standard: Number(pricing.standard ?? show.pricing.standard),
        premium: Number(pricing.premium ?? show.pricing.premium),
        recliner: Number(pricing.recliner ?? show.pricing.recliner)
      };
      for (const seat of show.seats) {
        if (seat.status === 'available') {
          seat.price = show.pricing[seat.category] ?? show.pricing.standard;
        }
      }
    }

    await show.save();

    return res.json({
      success: true,
      message: 'Show updated successfully',
      data: show
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteShow = async (req, res, next) => {
  try {
    const show = await Show.findById(req.params.id);
    if (!show) {
      res.status(404);
      throw new Error('Show not found');
    }

    const hasConfirmed = await Booking.exists({ show: show._id, status: 'confirmed' });
    if (hasConfirmed) {
      res.status(409);
      throw new Error('Cannot delete a show with confirmed bookings. Cancel the show to issue refunds.');
    }

    await Booking.deleteMany({ show: show._id, status: { $in: ['pending', 'expired'] } });
    await show.deleteOne();

    return res.json({
      success: true,
      message: 'Show deleted successfully'
    });
  } catch (error) {
    return next(error);
  }
};

export const cancelShow = async (req, res, next) => {
  try {
    const show = await Show.findById(req.params.id);
    if (!show) {
      res.status(404);
      throw new Error('Show not found');
    }

    if (show.status === 'cancelled') {
      res.status(400);
      throw new Error('Show is already cancelled');
    }

    const reason = req.body?.reason || 'Show cancelled by theatre administration';
    show.status = 'cancelled';
    for (const seat of show.seats) {
      seat.status = 'available';
      seat.heldBy = null;
      seat.heldUntil = null;
      seat.booking = null;
    }
    await show.save();

    // Expire pending bookings
    await Booking.updateMany(
      { show: show._id, status: 'pending' },
      { $set: { status: 'expired', 'payment.status': 'failed' } }
    );

    // Refund confirmed bookings
    const confirmedBookings = await Booking.find({ show: show._id, status: 'confirmed' }).populate(
      'user',
      'name email'
    );

    let refundedCount = 0;
    for (const booking of confirmedBookings) {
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
      refundedCount += 1;
    }

    return res.json({
      success: true,
      message: `Show cancelled and ${refundedCount} confirmed booking(s) refunded`,
      data: { showId: show._id, refundedCount }
    });
  } catch (error) {
    return next(error);
  }
};
