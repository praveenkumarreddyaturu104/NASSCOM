import express from 'express';
import { body } from 'express-validator';
import {
  getAdminStats,
  getAdminBookings,
  verifyTicketQr,
  lookupTicketByRef
} from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/stats', getAdminStats);
router.get('/bookings', getAdminBookings);
router.post(
  '/tickets/verify',
  [body('qrToken').trim().notEmpty().withMessage('qrToken is required')],
  validate,
  verifyTicketQr
);
router.get('/tickets/lookup', lookupTicketByRef);

export default router;
