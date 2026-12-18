import mongoose from 'mongoose';

const ShowSeatSchema = new mongoose.Schema(
  {
    seatId: {
      type: String,
      required: true,
      trim: true
    },
    row: {
      type: String,
      required: true,
      trim: true
    },
    number: {
      type: Number,
      required: true
    },
    category: {
      type: String,
      enum: ['standard', 'premium', 'recliner'],
      required: true
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    status: {
      type: String,
      enum: ['available', 'held', 'booked'],
      default: 'available'
    },
    heldBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    heldUntil: {
      type: Date,
      default: null
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null
    }
  },
  { _id: false }
);

const ShowSchema = new mongoose.Schema(
  {
    movie: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Movie',
      required: [true, 'Movie reference is required']
    },
    theatre: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Theatre',
      required: [true, 'Theatre reference is required']
    },
    screenId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Screen ID is required']
    },
    startTime: {
      type: Date,
      required: [true, 'Show start time is required']
    },
    endTime: {
      type: Date,
      required: [true, 'Show end time is required']
    },
    language: {
      type: String,
      required: [true, 'Language is required'],
      trim: true
    },
    format: {
      type: String,
      enum: ['2D', '3D', 'IMAX'],
      default: '2D'
    },
    pricing: {
      standard: { type: Number, required: true, min: 0 },
      premium: { type: Number, required: true, min: 0 },
      recliner: { type: Number, required: true, min: 0 }
    },
    seats: {
      type: [ShowSeatSchema],
      default: []
    },
    status: {
      type: String,
      enum: ['scheduled', 'cancelled', 'completed'],
      default: 'scheduled'
    }
  },
  {
    timestamps: true
  }
);

ShowSchema.index({ movie: 1, startTime: 1, status: 1 });
ShowSchema.index({ theatre: 1, screenId: 1, startTime: 1, endTime: 1 });
ShowSchema.index({ 'seats.status': 1, 'seats.heldUntil': 1 });

export const buildSeatsFromScreen = (screen, pricing) => {
  const seats = [];
  for (const row of screen.rows || []) {
    for (let i = 1; i <= row.seatCount; i += 1) {
      const category = row.category || 'standard';
      const price = Number(pricing?.[category] ?? pricing?.standard ?? 0);
      seats.push({
        seatId: `${row.label}${i}`,
        row: row.label,
        number: i,
        category,
        price,
        status: 'available',
        heldBy: null,
        heldUntil: null,
        booking: null
      });
    }
  }
  return seats;
};

export default mongoose.model('Show', ShowSchema);
