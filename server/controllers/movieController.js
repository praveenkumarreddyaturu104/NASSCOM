import mongoose from 'mongoose';
import Movie from '../models/Movie.js';
import Show from '../models/Show.js';
import { uploadImageBuffer, deleteStoredImage } from '../utils/imageStorage.js';

const parseStringArray = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
      } catch {
        // fallback to comma split
      }
    }
    return trimmed.split(',').map((v) => v.trim()).filter(Boolean);
  }
  return [];
};

const parseCastArray = (val) => {
  if (!val) return [];
  let raw = val;
  if (typeof val === 'string') {
    try {
      raw = JSON.parse(val);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && item.name)
    .map((item) => ({
      name: String(item.name).trim(),
      role: item.role ? String(item.role).trim() : ''
    }));
};

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getMovies = async (req, res, next) => {
  try {
    const {
      q,
      genre,
      language,
      status,
      city,
      sort = 'releaseDate',
      page = 1,
      limit = 12
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const matchStage = {};

    if (status && status !== 'all') {
      matchStage.status = status === 'upcoming' ? { $in: ['upcoming', 'coming_soon'] } : status;
    } else if (!status) {
      matchStage.status = { $ne: 'archived' };
    }

    if (genre && genre !== 'all') {
      matchStage.genres = { $regex: new RegExp(`^${escapeRegex(genre.trim())}$`, 'i') };
    }

    if (language && language !== 'all') {
      matchStage.languages = { $regex: new RegExp(`^${escapeRegex(language.trim())}$`, 'i') };
    }

    if (q && q.trim()) {
      const rx = new RegExp(escapeRegex(q.trim()), 'i');
      matchStage.$or = [
        { title: rx },
        { genres: rx },
        { 'cast.name': rx },
        { director: rx }
      ];
    }

    const sortStage =
      sort === 'rating'
        ? { rating: -1, releaseDate: -1 }
        : sort === 'title'
          ? { title: 1 }
          : { releaseDate: -1, rating: -1 };

    const now = new Date();
    const cityRx = city && city.trim() && city !== 'all' ? new RegExp(`^${escapeRegex(city.trim())}$`, 'i') : null;

    const pipeline = [
      { $match: matchStage },
      {
        $lookup: {
          from: 'shows',
          let: { movieId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$movie', '$$movieId'] },
                    { $eq: ['$status', 'scheduled'] },
                    { $gte: ['$startTime', now] }
                  ]
                }
              }
            },
            {
              $lookup: {
                from: 'theatres',
                localField: 'theatre',
                foreignField: '_id',
                as: 'theatreDoc'
              }
            },
            { $unwind: { path: '$theatreDoc', preserveNullAndEmptyArrays: true } },
            ...(cityRx ? [{ $match: { 'theatreDoc.city': cityRx } }] : []),
            { $project: { _id: 1, city: '$theatreDoc.city' } }
          ],
          as: 'upcomingShows'
        }
      },
      ...(cityRx ? [{ $match: { 'upcomingShows.0': { $exists: true } } }] : []),
      {
        $addFields: {
          upcomingShowsCount: { $size: '$upcomingShows' }
        }
      },
      { $project: { upcomingShows: 0 } },
      { $sort: sortStage },
      {
        $facet: {
          results: [{ $skip: skip }, { $limit: limitNum }],
          totalCount: [{ $count: 'count' }]
        }
      }
    ];

    const [aggResult] = await Movie.aggregate(pipeline);
    const movies = aggResult?.results || [];
    const total = aggResult?.totalCount?.[0]?.count || 0;

    return res.json({
      success: true,
      message: 'Movies fetched successfully',
      data: movies,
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

export const getMovieFilterMeta = async (req, res, next) => {
  try {
    const [genresAgg, languagesAgg] = await Promise.all([
      Movie.aggregate([
        { $match: { status: { $ne: 'archived' } } },
        { $unwind: '$genres' },
        { $group: { _id: '$genres' } },
        { $sort: { _id: 1 } }
      ]),
      Movie.aggregate([
        { $match: { status: { $ne: 'archived' } } },
        { $unwind: '$languages' },
        { $group: { _id: '$languages' } },
        { $sort: { _id: 1 } }
      ])
    ]);

    return res.json({
      success: true,
      message: 'Movie filters fetched successfully',
      data: {
        genres: genresAgg.map((g) => g._id),
        languages: languagesAgg.map((l) => l._id)
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const getMovieById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400);
      throw new Error('Invalid movie ID');
    }

    const movie = await Movie.findById(id);
    if (!movie) {
      res.status(404);
      throw new Error('Movie not found');
    }

    const now = new Date();
    const matchCity =
      req.query.city && req.query.city !== 'all'
        ? { 'theatre.city': new RegExp(`^${escapeRegex(req.query.city.trim())}$`, 'i') }
        : null;

    const theatresWithShows = await Show.aggregate([
      {
        $match: {
          movie: new mongoose.Types.ObjectId(id),
          status: 'scheduled',
          startTime: { $gte: now }
        }
      },
      {
        $lookup: {
          from: 'theatres',
          localField: 'theatre',
          foreignField: '_id',
          as: 'theatre'
        }
      },
      { $unwind: '$theatre' },
      ...(matchCity ? [{ $match: matchCity }] : []),
      { $sort: { startTime: 1 } },
      {
        $group: {
          _id: '$theatre._id',
          name: { $first: '$theatre.name' },
          city: { $first: '$theatre.city' },
          address: { $first: '$theatre.address' },
          amenities: { $first: '$theatre.amenities' },
          showCount: { $sum: 1 },
          nextShowTime: { $min: '$startTime' }
        }
      },
      { $sort: { name: 1 } }
    ]);

    return res.json({
      success: true,
      message: 'Movie retrieved successfully',
      data: {
        movie,
        theatres: theatresWithShows
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const createMovie = async (req, res, next) => {
  try {
    const {
      title,
      description,
      genres,
      languages,
      duration,
      releaseDate,
      certificate,
      rating,
      cast,
      director,
      trailerUrl,
      status,
      posterUrl,
      backdropUrl
    } = req.body;

    const parsedGenres = parseStringArray(genres);
    const parsedLanguages = parseStringArray(languages);
    const parsedCast = parseCastArray(cast);

    if (!parsedGenres.length || !parsedLanguages.length) {
      res.status(400);
      throw new Error('At least one genre and one language are required');
    }

    let poster = { url: posterUrl ? String(posterUrl).trim() : '', publicId: '' };
    let backdrop = { url: backdropUrl ? String(backdropUrl).trim() : '', publicId: '' };

    if (req.files?.poster?.[0]) {
      poster = await uploadImageBuffer(req.files.poster[0], 'imovies/posters');
    }
    if (req.files?.backdrop?.[0]) {
      backdrop = await uploadImageBuffer(req.files.backdrop[0], 'imovies/backdrops');
    }

    const movie = await Movie.create({
      title: String(title).trim(),
      description: String(description).trim(),
      genres: parsedGenres,
      languages: parsedLanguages,
      duration: Number(duration),
      releaseDate: new Date(releaseDate),
      certificate: certificate || 'UA',
      rating: rating !== undefined && rating !== '' ? Number(rating) : 0,
      cast: parsedCast,
      director: String(director).trim(),
      poster,
      backdrop,
      trailerUrl: trailerUrl ? String(trailerUrl).trim() : '',
      status: status || 'now_showing'
    });

    return res.status(201).json({
      success: true,
      message: 'Movie created successfully',
      data: movie
    });
  } catch (error) {
    return next(error);
  }
};

export const updateMovie = async (req, res, next) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) {
      res.status(404);
      throw new Error('Movie not found');
    }

    const {
      title,
      description,
      genres,
      languages,
      duration,
      releaseDate,
      certificate,
      rating,
      cast,
      director,
      trailerUrl,
      status,
      posterUrl,
      backdropUrl
    } = req.body;

    if (title !== undefined) movie.title = String(title).trim();
    if (description !== undefined) movie.description = String(description).trim();
    if (genres !== undefined) {
      const parsedGenres = parseStringArray(genres);
      if (!parsedGenres.length) {
        res.status(400);
        throw new Error('At least one genre is required');
      }
      movie.genres = parsedGenres;
    }
    if (languages !== undefined) {
      const parsedLanguages = parseStringArray(languages);
      if (!parsedLanguages.length) {
        res.status(400);
        throw new Error('At least one language is required');
      }
      movie.languages = parsedLanguages;
    }
    if (duration !== undefined) movie.duration = Number(duration);
    if (releaseDate !== undefined) movie.releaseDate = new Date(releaseDate);
    if (certificate !== undefined) movie.certificate = certificate;
    if (rating !== undefined && rating !== '') movie.rating = Number(rating);
    if (cast !== undefined) movie.cast = parseCastArray(cast);
    if (director !== undefined) movie.director = String(director).trim();
    if (trailerUrl !== undefined) movie.trailerUrl = String(trailerUrl).trim();
    if (status !== undefined) movie.status = status;

    if (req.files?.poster?.[0]) {
      const oldPublicId = movie.poster?.publicId;
      movie.poster = await uploadImageBuffer(req.files.poster[0], 'imovies/posters');
      if (oldPublicId) await deleteStoredImage(oldPublicId);
    } else if (posterUrl !== undefined && String(posterUrl).trim() !== movie.poster?.url) {
      const oldPublicId = movie.poster?.publicId;
      movie.poster = { url: String(posterUrl).trim(), publicId: '' };
      if (oldPublicId) await deleteStoredImage(oldPublicId);
    }

    if (req.files?.backdrop?.[0]) {
      const oldPublicId = movie.backdrop?.publicId;
      movie.backdrop = await uploadImageBuffer(req.files.backdrop[0], 'imovies/backdrops');
      if (oldPublicId) await deleteStoredImage(oldPublicId);
    } else if (backdropUrl !== undefined && String(backdropUrl).trim() !== movie.backdrop?.url) {
      const oldPublicId = movie.backdrop?.publicId;
      movie.backdrop = { url: String(backdropUrl).trim(), publicId: '' };
      if (oldPublicId) await deleteStoredImage(oldPublicId);
    }

    await movie.save();

    return res.json({
      success: true,
      message: 'Movie updated successfully',
      data: movie
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteMovie = async (req, res, next) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) {
      res.status(404);
      throw new Error('Movie not found');
    }

    const futureShowExists = await Show.exists({
      movie: movie._id,
      status: 'scheduled',
      startTime: { $gte: new Date() }
    });

    if (futureShowExists) {
      res.status(409);
      throw new Error('Cannot delete movie while scheduled upcoming shows exist');
    }

    if (movie.poster?.publicId) await deleteStoredImage(movie.poster.publicId);
    if (movie.backdrop?.publicId) await deleteStoredImage(movie.backdrop.publicId);

    await movie.deleteOne();

    return res.json({
      success: true,
      message: 'Movie deleted successfully'
    });
  } catch (error) {
    return next(error);
  }
};
