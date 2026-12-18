import express from 'express';
import { body } from 'express-validator';
import {
  holdSeats,
  createOrderForBooking,
  simulateTestSignature,
  verifyPaymentAndConfirm,
  releaseHold,
  getMyBookings,
  getBookingById,
  downloadBookingTicket,
  cancelBooking
} from '../controllers/bookingController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.use(protect);

router.post(
  '/hold',
  [
    body('showId').isMongoId().withMessage('Valid showId is required'),
    body('seatIds').isArray({ min: 1, max: 8 }).withMessage('Select between 1 and 8 seats')
  ],
  validate,
  holdSeats
);

router.get('/mine', getMyBookings);
router.get('/:id', getBookingById);
router.get('/:id/ticket', downloadBookingTicket);
router.post('/:id/pay', createOrderForBooking);
router.post('/:id/simulate-checkout', simulateTestSignature);
router.post(
  '/:id/verify',
  [
    body('razorpay_order_id').notEmpty().withMessage('razorpay_order_id is required'),
    body('razorpay_payment_id').notEmpty().withMessage('razorpay_payment_id is required'),
    body('razorpay_signature').notEmpty().withMessage('razorpay_signature is required')
  ],
  validate,
  verifyPaymentAndConfirm
);
router.delete('/:id/hold', releaseHold);
router.post('/:id/cancel', cancelBooking);

export default router;
