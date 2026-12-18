import mongoose from 'mongoose';
import Theatre from '../models/Theatre.js';
import Show from '../models/Show.js';
import Booking from '../models/Booking.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeRows = (rows) =>
  (Array.isArray(rows) ? rows : []).map((r) => ({
    label: String(r.label || '').trim().toUpperCase(),
    seatCount: Number(r.seatCount),
    category: ['standard', 'premium', 'recliner'].includes(r.category) ? r.category : 'standard'
  }));

const normalizeAisles = (aisleAfter) =>
  (Array.isArray(aisleAfter) ? aisleAfter : [])
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n > 0);

const hasFutureShowsForTheatre = async (theatreId, screenId = null) => {
  const query = {
    theatre: theatreId,
    status: 'scheduled',
    startTime: { $gte: new Date() }
  };
  if (screenId) query.screenId = screenId;

  const futureShow = await Show.exists(query);
  if (futureShow) return true;

  if (!screenId) {
    const confirmedFutureBooking = await Booking.exists({
      'theatre.theatreId': theatreId,
      status: 'confirmed',
      showStartTime: { $gte: new Date() }
    });
    if (confirmedFutureBooking) return true;
  }

  return false;
};

export const getTheatres = async (req, res, next) => {
  try {
    const { city, q, page = 1, limit = 50 } = req.query;
    const filter = {};

    if (city && city !== 'all') {
      filter.city = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
    }
    if (q && q.trim()) {
      const rx = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [{ name: rx }, { city: rx }, { address: rx }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

    const [theatres, total] = await Promise.all([
      Theatre.find(filter)
        .sort({ city: 1, name: 1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Theatre.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      message: 'Theatres fetched successfully',
      data: theatres,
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

export const getCities = async (req, res, next) => {
  try {
    const citiesAgg = await Theatre.aggregate([
      { $group: { _id: '$city', theatreCount: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    return res.json({
      success: true,
      message: 'Cities fetched successfully',
      data: citiesAgg.map((c) => c._id)
    });
  } catch (error) {
    return next(error);
  }
};

export const getTheatreById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400);
      throw new Error('Invalid theatre ID');
    }

    const theatre = await Theatre.findById(id);
    if (!theatre) {
      res.status(404);
      throw new Error('Theatre not found');
    }

    return res.json({
      success: true,
      message: 'Theatre retrieved successfully',
      data: theatre
    });
  } catch (error) {
    return next(error);
  }
};

export const createTheatre = async (req, res, next) => {
  try {
    const { name, city, address, location, amenities, screens } = req.body;

    const preparedScreens = (Array.isArray(screens) ? screens : []).map((s) => ({
      name: String(s.name || 'Screen 1').trim(),
      rows: normalizeRows(s.rows),
      aisleAfter: normalizeAisles(s.aisleAfter)
    }));

    const theatre = await Theatre.create({
      name: String(name).trim(),
      city: String(city).trim(),
      address: String(address).trim(),
      location: location || null,
      amenities: Array.isArray(amenities) ? amenities.map((a) => String(a).trim()).filter(Boolean) : [],
      screens: preparedScreens
    });

    return res.status(201).json({
      success: true,
      message: 'Theatre created successfully',
      data: theatre
    });
  } catch (error) {
    return next(error);
  }
};

export const updateTheatre = async (req, res, next) => {
  try {
    const theatre = await Theatre.findById(req.params.id);
    if (!theatre) {
      res.status(404);
      throw new Error('Theatre not found');
    }

    const { name, city, address, location, amenities } = req.body;
    if (name !== undefined) theatre.name = String(name).trim();
    if (city !== undefined) theatre.city = String(city).trim();
    if (address !== undefined) theatre.address = String(address).trim();
    if (location !== undefined) theatre.location = location;
    if (amenities !== undefined && Array.isArray(amenities)) {
      theatre.amenities = amenities.map((a) => String(a).trim()).filter(Boolean);
    }

    await theatre.save();

    return res.json({
      success: true,
      message: 'Theatre updated successfully',
      data: theatre
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteTheatre = async (req, res, next) => {
  try {
    const theatre = await Theatre.findById(req.params.id);
    if (!theatre) {
      res.status(404);
      throw new Error('Theatre not found');
    }

    const blocked = await hasFutureShowsForTheatre(theatre._id);
    if (blocked) {
      res.status(409);
      throw new Error('Cannot delete theatre while future shows or confirmed bookings exist');
    }

    await theatre.deleteOne();

    return res.json({
      success: true,
      message: 'Theatre deleted successfully'
    });
  } catch (error) {
    return next(error);
  }
};

export const addScreen = async (req, res, next) => {
  try {
    const theatre = await Theatre.findById(req.params.id);
    if (!theatre) {
      res.status(404);
      throw new Error('Theatre not found');
    }

    const { name, rows, aisleAfter } = req.body;
    theatre.screens.push({
      name: String(name).trim(),
      rows: normalizeRows(rows),
      aisleAfter: normalizeAisles(aisleAfter)
    });

    await theatre.save();

    return res.status(201).json({
      success: true,
      message: 'Screen added successfully',
      data: theatre
    });
  } catch (error) {
    return next(error);
  }
};

export const updateScreen = async (req, res, next) => {
  try {
    const theatre = await Theatre.findById(req.params.id);
    if (!theatre) {
      res.status(404);
      throw new Error('Theatre not found');
    }

    const screen = theatre.screens.id(req.params.screenId);
    if (!screen) {
      res.status(404);
      throw new Error('Screen not found');
    }

    if (req.body.rows !== undefined) {
      const blocked = await hasFutureShowsForTheatre(theatre._id, screen._id);
      if (blocked) {
        res.status(409);
        throw new Error('Cannot modify screen layout while future scheduled shows exist');
      }
    }

    if (req.body.name !== undefined) screen.name = String(req.body.name).trim();
    if (req.body.rows !== undefined) screen.rows = normalizeRows(req.body.rows);
    if (req.body.aisleAfter !== undefined) screen.aisleAfter = normalizeAisles(req.body.aisleAfter);

    await theatre.save();

    return res.json({
      success: true,
      message: 'Screen updated successfully',
      data: theatre
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteScreen = async (req, res, next) => {
  try {
    const theatre = await Theatre.findById(req.params.id);
    if (!theatre) {
      res.status(404);
      throw new Error('Theatre not found');
    }

    const screen = theatre.screens.id(req.params.screenId);
    if (!screen) {
      res.status(404);
      throw new Error('Screen not found');
    }

    const blocked = await hasFutureShowsForTheatre(theatre._id, screen._id);
    if (blocked) {
      res.status(409);
      throw new Error('Cannot delete screen while future scheduled shows exist');
    }

    screen.deleteOne();
    await theatre.save();

    return res.json({
      success: true,
      message: 'Screen deleted successfully',
      data: theatre
    });
  } catch (error) {
    return next(error);
  }
};
