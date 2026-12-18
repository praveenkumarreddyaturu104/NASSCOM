import express from 'express';
import { body } from 'express-validator';
import {
  getTheatres,
  getCities,
  getTheatreById,
  createTheatre,
  updateTheatre,
  deleteTheatre,
  addScreen,
  updateScreen,
  deleteScreen
} from '../controllers/theatreController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.get('/', getTheatres);
router.get('/cities', getCities);
router.get('/:id', getTheatreById);

router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Theatre name is required'),
    body('city').trim().notEmpty().withMessage('City is required'),
    body('address').trim().notEmpty().withMessage('Address is required')
  ],
  validate,
  createTheatre
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  [
    body('name').optional().trim().notEmpty().withMessage('Theatre name cannot be empty'),
    body('city').optional().trim().notEmpty().withMessage('City cannot be empty'),
    body('address').optional().trim().notEmpty().withMessage('Address cannot be empty')
  ],
  validate,
  updateTheatre
);

router.delete('/:id', protect, authorize('admin'), deleteTheatre);

router.post(
  '/:id/screens',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Screen name is required'),
    body('rows').isArray({ min: 1 }).withMessage('Screen rows array is required')
  ],
  validate,
  addScreen
);

router.put(
  '/:id/screens/:screenId',
  protect,
  authorize('admin'),
  [
    body('name').optional().trim().notEmpty().withMessage('Screen name cannot be empty'),
    body('rows').optional().isArray({ min: 1 }).withMessage('Rows must be a non-empty array')
  ],
  validate,
  updateScreen
);

router.delete('/:id/screens/:screenId', protect, authorize('admin'), deleteScreen);

export default router;
