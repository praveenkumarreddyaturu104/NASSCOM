import crypto from 'crypto';
import Razorpay from 'razorpay';

const isPlaceholder = (val) =>
  !val ||
  val.includes('placeholder') ||
  val.includes('your_');

export const isRazorpayLiveConfigured = () =>
  !isPlaceholder(process.env.RAZORPAY_KEY_ID) &&
  !isPlaceholder(process.env.RAZORPAY_KEY_SECRET);

const getClient = () => {
  if (!isRazorpayLiveConfigured()) return null;
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
};

export const createPaymentOrder = async ({ amountInRupees, bookingRef, bookingId }) => {
  const amountPaise = Math.round(Number(amountInRupees) * 100);
  const keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder';
  const client = getClient();

  if (client) {
    const order = await client.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: bookingRef,
      notes: { bookingId: String(bookingId), bookingRef }
    });
    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      isSimulated: false
    };
  }

  return {
    orderId: `order_test_${crypto.randomBytes(8).toString('hex')}`,
    amount: amountPaise,
    currency: 'INR',
    keyId,
    isSimulated: true
  };
};

export const verifyPaymentSignature = ({ orderId, paymentId, signature }) => {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !orderId || !paymentId || !signature) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(String(signature), 'utf8');

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
};

export const issuePaymentRefund = async ({ paymentId, amountInRupees, reason }) => {
  const client = getClient();
  const amountPaise = Math.round(Number(amountInRupees) * 100);

  if (client && paymentId && !paymentId.startsWith('pay_test_')) {
    const refund = await client.payments.refund(paymentId, {
      amount: amountPaise,
      notes: { reason: reason || 'User cancelled booking' }
    });
    return { refundId: refund.id, simulated: false };
  }

  return {
    refundId: `rfnd_test_${crypto.randomBytes(6).toString('hex')}`,
    simulated: true
  };
};
