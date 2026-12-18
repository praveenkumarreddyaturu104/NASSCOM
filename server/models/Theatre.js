import mongoose from 'mongoose';

const ScreenRowSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, 'Row label is required'],
      trim: true,
      uppercase: true
    },
    seatCount: {
      type: Number,
      required: [true, 'Seat count is required'],
      min: [1, 'Seat count must be at least 1'],
      max: [30, 'Seat count cannot exceed 30 per row']
    },
    category: {
      type: String,
      enum: ['standard', 'premium', 'recliner'],
      default: 'standard'
    }
  },
  { _id: false }
);

const ScreenSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Screen name is required'],
    trim: true
  },
  rows: {
    type: [ScreenRowSchema],
    validate: {
      validator: (rows) => Array.isArray(rows) && rows.length > 0,
      message: 'Screen must have at least one row'
    }
  },
  aisleAfter: {
    type: [Number],
    default: []
  },
  totalSeats: {
    type: Number,
    default: 0
  }
});

ScreenSchema.pre('validate', function (next) {
  if (Array.isArray(this.rows)) {
    this.totalSeats = this.rows.reduce((sum, row) => sum + (Number(row.seatCount) || 0), 0);
  } else {
    this.totalSeats = 0;
  }
  next();
});

const TheatreSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Theatre name is required'],
      trim: true
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true
    },
    location: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    amenities: {
      type: [String],
      default: []
    },
    screens: {
      type: [ScreenSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

TheatreSchema.index({ city: 1, name: 1 });

export default mongoose.model('Theatre', TheatreSchema);
