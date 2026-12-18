import express from 'express';
import { body } from 'express-validator';
import {
  getAdminShows,
  getShows,
  getShowById,
  createShow,
  updateShow,
  deleteShow,
  cancelShow
} from '../controllers/showController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.get('/admin/list', protect, authorize('admin'), getAdminShows);
router.get('/', getShows);
router.get('/:id', getShowById);

router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('movie').isMongoId().withMessage('Valid movie ID is required'),
    body('theatre').isMongoId().withMessage('Valid theatre ID is required'),
    body('screenId').isMongoId().withMessage('Valid screen ID is required'),
    body('startTime').isISO8601().withMessage('Valid startTime is required'),
    body('language').trim().notEmpty().withMessage('Language is required'),
    body('format').optional().isIn(['2D', '3D', 'IMAX']).withMessage('Format must be 2D, 3D, or IMAX'),
    body('pricing.standard').isFloat({ min: 0 }).withMessage('Valid standard pricing is required'),
    body('pricing.premium').isFloat({ min: 0 }).withMessage('Valid premium pricing is required'),
    body('pricing.recliner').isFloat({ min: 0 }).withMessage('Valid recliner pricing is required')
  ],
  validate,
  createShow
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  [
    body('startTime').optional().isISO8601().withMessage('Valid startTime is required'),
    body('format').optional().isIn(['2D', '3D', 'IMAX']).withMessage('Format must be 2D, 3D, or IMAX')
  ],
  validate,
  updateShow
);

router.delete('/:id', protect, authorize('admin'), deleteShow);
router.patch('/:id/cancel', protect, authorize('admin'), cancelShow);

export default router;
