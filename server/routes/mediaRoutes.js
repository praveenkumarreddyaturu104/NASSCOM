import express from 'express';
import mongoose from 'mongoose';

const router = express.Router();

router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid media ID' });
    }

    const db = mongoose.connection.db;
    if (!db) {
      return res.status(503).json({ success: false, message: 'Database not ready' });
    }

    const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: 'media' });
    const objectId = new mongoose.Types.ObjectId(id);
    const files = await bucket.find({ _id: objectId }).toArray();

    if (!files || files.length === 0) {
      return res.status(404).json({ success: false, message: 'Media not found' });
    }

    const file = files[0];
    res.setHeader('Content-Type', file.contentType || file.metadata?.contentType || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    const stream = bucket.openDownloadStream(objectId);
    stream.on('error', (err) => next(err));
    return stream.pipe(res);
  } catch (error) {
    return next(error);
  }
});

export default router;
