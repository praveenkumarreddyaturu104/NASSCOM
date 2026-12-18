import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Clock, ShieldCheck, CreditCard, ArrowLeft, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import bookingService from '../services/bookingService';
import useCountdown from '../hooks/useCountdown';
import MainLayout from '../layouts/MainLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Modal from '../components/Modal';
import Loader from '../components/Loader';
import { formatCurrency, formatDate, formatTime } from '../utils/format';

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const Checkout = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [simModalOpen, setSimModalOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState(null);

  const loadBooking = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingService.getBookingById(bookingId);
      const data = res.data;
      if (data.status === 'confirmed') {
        navigate(`/booking/success/${data._id}`, { replace: true });
        return;
      }
      if (data.status !== 'pending') {
        toast.error(`This booking hold is ${data.status}`);
        navigate(`/shows/${data.show}/seats`, { replace: true });
        return;
      }
      setBooking(data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to load checkout details');
      navigate('/bookings', { replace: true });
    } finally {
      setLoading(false);
    }
  }, [bookingId, navigate]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  const handleHoldExpired = useCallback(async () => {
    if (!booking || booking.status !== 'pending') return;
    try {
      await bookingService.releaseHold(booking._id);
    } catch {
      // ignore if already expired server-side
    }
    toast.error('Seat hold expired — your seats were released.');
    navigate(`/shows/${booking.show}/seats`, { replace: true });
  }, [booking, navigate]);

  const { formatted: countdownText, secondsLeft } = useCountdown(
    booking?.holdExpiresAt,
    handleHoldExpired
  );

  const handleCancelHold = async () => {
    if (!booking) return;
    setProcessing(true);
    try {
      await bookingService.releaseHold(booking._id);
      toast.success('Seat hold released');
      navigate(`/shows/${booking.show}/seats`, { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to release hold');
      setProcessing(false);
    }
  };

  const verifyAndComplete = async (payload) => {
    setProcessing(true);
    try {
      await bookingService.verifyPayment(booking._id, payload);
      toast.success('Payment verified! Ticket booked.');
      navigate(`/booking/success/${booking._id}`, { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Payment verification failed');
      navigate(`/shows/${booking.show}/seats`, { replace: true });
    } finally {
      setProcessing(false);
      setSimModalOpen(false);
    }
  };

  const handlePayNow = async () => {
    if (!booking) return;
    setProcessing(true);
    try {
      const res = await bookingService.createOrder(booking._id);
      const orderData = res.data;
      setActiveOrder(orderData);

      if (orderData.isSimulated) {
        setProcessing(false);
        setSimModalOpen(true);
        return;
      }

      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded) {
        toast.error('Unable to load Razorpay Checkout script');
        setProcessing(false);
        return;
      }

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID || orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'IMovies',
        description: `${booking.movie?.title} (${booking.seats.map((s) => s.seatId).join(', ')})`,
        order_id: orderData.orderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
          contact: user?.phone || ''
        },
        theme: { color: '#e11d48' },
        handler: (response) => verifyAndComplete(response),
        modal: {
          ondismiss: () => {
            setProcessing(false);
            toast('Checkout paused — your seats remain held until timer ends.');
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp) => {
        toast.error(resp.error?.description || 'Payment failed');
        setProcessing(false);
      });
      rzp.open();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not initiate payment');
      if (error.response?.status === 409) {
        navigate(`/shows/${booking.show}/seats`, { replace: true });
      }
      setProcessing(false);
    }
  };

  const handleSimulatedSuccess = async () => {
    setProcessing(true);
    try {
      const res = await bookingService.simulateTestCheckout(booking._id);
      await verifyAndComplete(res.data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Test checkout failed');
      setProcessing(false);
    }
  };

  const handleSimulatedTamper = async () => {
    await verifyAndComplete({
      razorpay_order_id: activeOrder?.orderId || 'order_invalid',
      razorpay_payment_id: 'pay_tampered_demo',
      razorpay_signature: 'invalid_tampered_signature_0000'
    });
  };

  if (loading || !booking) {
    return (
      <MainLayout>
        <div className="py-24">
          <Loader size="lg" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleCancelHold}
            disabled={processing}
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-primary-300 transition-colors"
          >
            <ArrowLeft size={16} /> Release hold &amp; change seats
          </button>

          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-bold ${
              secondsLeft <= 90
                ? 'bg-red-500/15 border-red-500/40 text-red-400 animate-pulse'
                : 'bg-primary-500/15 border-primary-500/30 text-primary-300'
            }`}
          >
            <Clock size={16} />
            Seats held for <span className="font-mono text-base">{countdownText}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-7 space-y-6">
            <Card title="Booking Summary" subtitle={`Booking Reference: ${booking.bookingRef}`}>
              <div className="flex gap-4">
                {booking.movie?.posterUrl && (
                  <img
                    src={booking.movie.posterUrl}
                    alt={booking.movie.title}
                    className="w-24 h-36 rounded-xl object-cover border border-white/10 shrink-0"
                  />
                )}
                <div className="space-y-2 text-sm">
                  <h2 className="text-xl font-bold text-white">{booking.movie?.title}</h2>
                  <p className="text-xs text-slate-300">
                    {booking.movie?.certificate} · {booking.movie?.language} ·{' '}
                    {booking.movie?.format}
                  </p>
                  <div className="pt-1 space-y-1 text-slate-300 text-xs sm:text-sm">
                    <p className="font-semibold text-white">
                      {booking.theatre?.name} ({booking.theatre?.city})
                    </p>
                    <p className="text-slate-400">Screen: {booking.theatre?.screenName}</p>
                    <p className="text-primary-300 font-semibold">
                      {formatDate(booking.showStartTime)} · {formatTime(booking.showStartTime)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-white/10 mt-5 pt-4">
                <span className="text-xs uppercase tracking-wider text-slate-400 block mb-2">
                  Locked Seats ({booking.seats?.length})
                </span>
                <div className="flex flex-wrap gap-2">
                  {booking.seats?.map((s) => (
                    <span
                      key={s.seatId}
                      className="px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-xs font-semibold text-slate-200"
                    >
                      {s.seatId} · <span className="capitalize text-slate-400">{s.category}</span> ·{' '}
                      {formatCurrency(s.price)}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
          </div>

          <div className="md:col-span-5">
            <Card title="Payment Breakdown" subtitle="Prices verified by server">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-slate-300">
                  <span>Tickets Subtotal</span>
                  <span>{formatCurrency(booking.amounts?.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Convenience Fee</span>
                  <span>{formatCurrency(booking.amounts?.convenienceFee)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>GST (18% on fee)</span>
                  <span>{formatCurrency(booking.amounts?.tax)}</span>
                </div>
                <div className="flex justify-between text-lg font-extrabold text-white pt-3 border-t border-white/10">
                  <span>Total Amount</span>
                  <span className="text-primary-400">
                    {formatCurrency(booking.amounts?.total)}
                  </span>
                </div>

                <Button
                  size="lg"
                  className="w-full mt-4 gap-2"
                  disabled={processing}
                  onClick={handlePayNow}
                >
                  <CreditCard size={17} />
                  {processing ? 'Processing...' : `Pay ${formatCurrency(booking.amounts?.total)}`}
                </Button>

                <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5 pt-2">
                  <ShieldCheck size={14} className="text-emerald-400" />
                  Razorpay encrypted payment &amp; HMAC signature verification
                </p>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Test-mode Razorpay modal shown when live rzp_test credentials aren't configured */}
      <Modal
        isOpen={simModalOpen}
        onClose={() => setSimModalOpen(false)}
        title="Razorpay Checkout (Local Test Sandbox)"
        size="md"
      >
        <div className="space-y-4 text-sm">
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-400" />
            <span>
              Live Razorpay API keys are not set in <code>server/.env</code>. Using local sandbox
              callback routed through real HMAC-SHA256 <code>timingSafeEqual</code> verification.
            </span>
          </div>

          <div className="rounded-xl bg-cinema-950 border border-white/10 p-4 space-y-2">
            <div className="flex justify-between text-xs text-slate-400">
              <span>Order ID</span>
              <span className="font-mono text-slate-200">{activeOrder?.orderId}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-400">
              <span>Test Card</span>
              <span className="font-mono text-slate-200">4111 1111 1111 1111</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-white pt-1">
              <span>Payable</span>
              <span className="text-primary-400">{formatCurrency(booking.amounts?.total)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <Button onClick={handleSimulatedSuccess} disabled={processing} className="w-full">
              {processing ? 'Verifying...' : 'Authorize Test Payment (Success)'}
            </Button>
            <Button
              variant="outline"
              onClick={handleSimulatedTamper}
              disabled={processing}
              className="w-full border-red-500/30 text-red-300 hover:bg-red-500/10"
            >
              Simulate Tampered Signature (Reject)
            </Button>
          </div>
        </div>
      </Modal>
    </MainLayout>
  );
};

export default Checkout;
