import Booking from '../models/Booking.js';
import Show from '../models/Show.js';

let intervalHandle = null;

export const releaseExpiredHolds = async () => {
  const now = new Date();

  const expiredBookings = await Booking.updateMany(
    { status: 'pending', holdExpiresAt: { $lte: now } },
    {
      $set: {
        status: 'expired',
        'payment.status': 'failed'
      }
    }
  );

  const releasedShows = await Show.updateMany(
    {
      seats: {
        $elemMatch: {
          status: 'held',
          heldUntil: { $lte: now }
        }
      }
    },
    {
      $set: {
        'seats.$[expiredSeat].status': 'available',
        'seats.$[expiredSeat].heldBy': null,
        'seats.$[expiredSeat].heldUntil': null,
        'seats.$[expiredSeat].booking': null
      }
    },
    {
      arrayFilters: [
        {
          'expiredSeat.status': 'held',
          'expiredSeat.heldUntil': { $lte: now }
        }
      ]
    }
  );

  return {
    expiredBookings: expiredBookings.modifiedCount || 0,
    releasedShows: releasedShows.modifiedCount || 0
  };
};

export const startHoldExpiryJob = (intervalMs = 60 * 1000) => {
  if (intervalHandle) return intervalHandle;

  intervalHandle = setInterval(() => {
    releaseExpiredHolds().catch((err) => {
      console.error(`Hold expiry job error: ${err.message}`);
    });
  }, intervalMs);

  if (typeof intervalHandle.unref === 'function') {
    intervalHandle.unref();
  }

  return intervalHandle;
};

export const stopHoldExpiryJob = () => {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
};
