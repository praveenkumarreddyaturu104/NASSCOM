import mongoose from 'mongoose';

const BookedSeatSchema = new mongoose.Schema(
  {
    seatId: { type: String, required: true },
    category: { type: String, enum: ['standard', 'premium', 'recliner'], required: true },
    price: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const BookingSchema = new mongoose.Schema(
  {
    bookingRef: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    show: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Show',
      required: true
    },
    movie: {
      movieId: { type: mongoose.Schema.Types.ObjectId, ref: 'Movie' },
      title: { type: String, required: true },
      posterUrl: { type: String, default: '' },
      duration: { type: Number, default: 0 },
      certificate: { type: String, default: 'UA' },
      language: { type: String, default: '' },
      format: { type: String, default: '2D' }
    },
    theatre: {
      theatreId: { type: mongoose.Schema.Types.ObjectId, ref: 'Theatre' },
      name: { type: String, required: true },
      city: { type: String, required: true },
      address: { type: String, default: '' },
      screenName: { type: String, default: '' }
    },
    showStartTime: {
      type: Date,
      required: true
    },
    seats: {
      type: [BookedSeatSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one seat must be booked'
      }
    },
    amounts: {
      subtotal: { type: Number, required: true, min: 0 },
      convenienceFee: { type: Number, required: true, min: 0 },
      tax: { type: Number, required: true, min: 0 },
      total: { type: Number, required: true, min: 0 }
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'expired'],
      default: 'pending'
    },
    payment: {
      razorpayOrderId: { type: String, default: '' },
      razorpayPaymentId: { type: String, default: '' },
      razorpaySignature: { type: String, default: '' },
      status: {
        type: String,
        enum: ['created', 'paid', 'failed', 'refunded'],
        default: 'created'
      },
      refundId: { type: String, default: '' },
      paidAt: { type: Date, default: null }
    },
    holdExpiresAt: {
      type: Date,
      default: null
    },
    qrToken: {
      type: String,
      default: ''
    },
    checkedIn: {
      type: Boolean,
      default: false
    },
    checkedInAt: {
      type: Date,
      default: null
    },
    checkedInBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    cancelledAt: {
      type: Date,
      default: null
    },
    cancelReason: {
      type: String,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

BookingSchema.index({ user: 1, createdAt: -1 });
BookingSchema.index({ show: 1, status: 1 });
BookingSchema.index({ status: 1, holdExpiresAt: 1 });

export default mongoose.model('Booking', BookingSchema);
