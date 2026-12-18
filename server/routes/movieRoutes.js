import express from 'express';
import { body } from 'express-validator';
import {
  getMovies,
  getMovieFilterMeta,
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie
} from '../controllers/movieController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { upload } from '../utils/imageStorage.js';

const router = express.Router();

const movieMediaUpload = upload.fields([
  { name: 'poster', maxCount: 1 },
  { name: 'backdrop', maxCount: 1 }
]);

router.get('/', getMovies);
router.get('/meta/filters', getMovieFilterMeta);
router.get('/:id', getMovieById);

router.post(
  '/',
  protect,
  authorize('admin'),
  movieMediaUpload,
  [
    body('title').trim().notEmpty().withMessage('Movie title is required'),
    body('description').trim().notEmpty().withMessage('Description is required'),
    body('director').trim().notEmpty().withMessage('Director is required'),
    body('duration').isInt({ min: 1 }).withMessage('Duration must be a positive integer (minutes)'),
    body('releaseDate').isISO8601().withMessage('Valid releaseDate is required'),
    body('certificate').optional().isIn(['U', 'UA', 'A', 'PG', 'PG-13', 'R']).withMessage('Certificate must be U, UA, A, PG, PG-13, or R'),
    body('rating').optional({ values: 'falsy' }).isFloat({ min: 0, max: 10 }).withMessage('Rating must be between 0 and 10'),
    body('status').optional().isIn(['now_showing', 'upcoming', 'archived']).withMessage('Invalid movie status')
  ],
  validate,
  createMovie
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  movieMediaUpload,
  [
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('duration').optional().isInt({ min: 1 }).withMessage('Duration must be a positive integer'),
    body('releaseDate').optional().isISO8601().withMessage('Valid releaseDate is required'),
    body('certificate').optional().isIn(['U', 'UA', 'A', 'PG', 'PG-13', 'R']).withMessage('Invalid certificate'),
    body('rating').optional({ values: 'falsy' }).isFloat({ min: 0, max: 10 }).withMessage('Rating must be between 0 and 10'),
    body('status').optional().isIn(['now_showing', 'upcoming', 'archived']).withMessage('Invalid movie status')
  ],
  validate,
  updateMovie
);

router.delete('/:id', protect, authorize('admin'), deleteMovie);

export default router;
