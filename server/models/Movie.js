import mongoose from 'mongoose';

const CastMemberSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Cast member name is required'],
      trim: true
    },
    role: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { _id: false }
);

const MediaAssetSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      trim: true,
      default: ''
    },
    publicId: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { _id: false }
);

const MovieSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Movie title is required'],
      trim: true
    },
    description: {
      type: String,
      required: [true, 'Movie description is required'],
      trim: true
    },
    genres: {
      type: [String],
      required: [true, 'At least one genre is required'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one genre is required'
      }
    },
    languages: {
      type: [String],
      required: [true, 'At least one language is required'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one language is required'
      }
    },
    duration: {
      type: Number,
      default: null,
      min: [1, 'Duration must be at least 1 minute']
    },
    releaseDate: {
      type: Date,
      required: [true, 'Release date is required']
    },
    certificate: {
      type: String,
      enum: ['U', 'UA', 'A', 'PG', 'PG-13', 'R', ''],
      default: 'UA'
    },
    rating: {
      type: Number,
      min: [0, 'Rating cannot be below 0'],
      max: [10, 'Rating cannot exceed 10'],
      default: null
    },
    cast: {
      type: [CastMemberSchema],
      default: []
    },
    director: {
      type: String,
      trim: true,
      default: ''
    },
    poster: {
      type: MediaAssetSchema,
      default: () => ({ url: '', publicId: '' })
    },
    backdrop: {
      type: MediaAssetSchema,
      default: () => ({ url: '', publicId: '' })
    },
    trailerUrl: {
      type: String,
      trim: true,
      default: ''
    },
    status: {
      type: String,
      enum: ['now_showing', 'upcoming', 'archived'],
      default: 'now_showing'
    }
  },
  {
    timestamps: true
  }
);

MovieSchema.index(
  { title: 'text', genres: 'text', 'cast.name': 'text' },
  { language_override: 'textLanguage' }
);
MovieSchema.index({ status: 1, releaseDate: -1 });

export default mongoose.model('Movie', MovieSchema);
