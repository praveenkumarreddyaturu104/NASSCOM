import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import mongoose from 'mongoose';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_UPLOAD_DIR = path.resolve(__dirname, '../uploads');

const isPlaceholder = (val) =>
  !val ||
  val.startsWith('your_') ||
  val.includes('placeholder');

export const isCloudinaryConfigured = () =>
  !isPlaceholder(process.env.CLOUDINARY_CLOUD_NAME) &&
  !isPlaceholder(process.env.CLOUDINARY_API_KEY) &&
  !isPlaceholder(process.env.CLOUDINARY_API_SECRET);

const configureCloudinary = () => {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
};

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      return cb(null, true);
    }
    const err = new Error('Only image files are allowed');
    err.status = 400;
    return cb(err, false);
  }
});

export const uploadImageBuffer = async (file, folder = 'imovies/movies') => {
  if (!file || !file.buffer) return { url: '', publicId: '' };

  if (isCloudinaryConfigured()) {
    configureCloudinary();
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [{ quality: 'auto', fetch_format: 'auto' }]
        },
        (error, result) => {
          if (error) return reject(error);
          return resolve({
            url: result.secure_url,
            publicId: result.public_id
          });
        }
      );
      stream.end(file.buffer);
    });
  }

  // Graceful local disk fallback when Cloudinary is not configured in dev
  await fs.promises.mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
  const extMatch = (file.originalname || '').match(/\.(jpg|jpeg|png|webp|gif)$/i);
  const ext = extMatch ? extMatch[0].toLowerCase() : '.png';
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const filepath = path.join(LOCAL_UPLOAD_DIR, filename);
  await fs.promises.writeFile(filepath, file.buffer);
  return {
    url: `/uploads/${filename}`,
    publicId: `local:${filename}`
  };
};

export const deleteStoredImage = async (publicId) => {
  if (!publicId) return;

  if (publicId.startsWith('gridfs:')) {
    const idStr = publicId.slice('gridfs:'.length);
    if (mongoose.Types.ObjectId.isValid(idStr) && mongoose.connection.db) {
      const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
        bucketName: 'media'
      });
      await bucket.delete(new mongoose.Types.ObjectId(idStr)).catch(() => {});
    }
    return;
  }

  if (publicId.startsWith('local:')) {
    const filename = path.basename(publicId.slice('local:'.length));
    const filepath = path.join(LOCAL_UPLOAD_DIR, filename);
    await fs.promises.unlink(filepath).catch(() => {});
    return;
  }

  if (isCloudinaryConfigured()) {
    configureCloudinary();
    await cloudinary.uploader.destroy(publicId).catch((err) => {
      console.warn(`Cloudinary delete warning for ${publicId}: ${err.message}`);
    });
  }
};
