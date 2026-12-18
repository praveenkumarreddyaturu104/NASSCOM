import dotenv from 'dotenv';
import app from './app.js';
import connectDB from './config/db.js';
import { startHoldExpiryJob } from './utils/holdExpiryJob.js';

dotenv.config();

const requiredEnvVars = ['JWT_SECRET', 'TICKET_QR_SECRET'];
const missingEnvVars = requiredEnvVars.filter((key) => !process.env[key]);

if (missingEnvVars.length > 0) {
  console.error(
    `Startup aborted: missing required environment variable(s): ${missingEnvVars.join(', ')}`
  );
  process.exit(1);
}

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    startHoldExpiryJob(60 * 1000);
    app.listen(PORT, () => {
      console.log(
        `IMovies Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
      );
    });
  })
  .catch((err) => {
    console.error(`Database connection failed: ${err.message}`);
    process.exit(1);
  });
