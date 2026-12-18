import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, Download, Ticket, Copy, Info } from 'lucide-react';
import bookingService from '../services/bookingService';
import MainLayout from '../layouts/MainLayout';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Loader from '../components/Loader';
import { formatCurrency, formatDate, formatTime } from '../utils/format';

const BookingSuccess = () => {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    bookingService
      .getBookingById(id)
      .then((res) => setBooking(res.data || null))
      .catch((err) => toast.error(err.response?.data?.message || 'Unable to load e-ticket'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDownloadPdf = async () => {
    if (!booking) return;
    setDownloading(true);
    try {
      await bookingService.downloadTicketPdf(booking._id, booking.bookingRef);
      toast.success('E-ticket PDF downloaded');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to download ticket PDF');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyToken = async () => {
    if (!booking?.qrToken) return;
    await navigator.clipboard.writeText(booking.qrToken);
    toast.success('QR verification token copied');
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="py-24">
          <Loader size="lg" />
        </div>
      </MainLayout>
    );
  }

  if (!booking) {
    return (
      <MainLayout>
        <div className="text-center py-20 space-y-4">
          <p className="text-slate-300">Booking record could not be loaded.</p>
          <Link to="/bookings">
            <Button>Go to My Bookings</Button>
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Confirmation Banner */}
        <div className="glass rounded-2xl p-6 border border-emerald-500/30 bg-emerald-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 size={26} />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white">Booking Confirmed</h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                A confirmation email with your e-ticket PDF has been dispatched.
              </p>
            </div>
          </div>
          <Badge variant="success" className="self-start sm:self-center text-sm px-3 py-1">
            Admit {booking.seats?.length}
          </Badge>
        </div>

        {/* E-Ticket Pass Card */}
        <div className="glass rounded-3xl overflow-hidden border border-white/10">
          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-8 space-y-4">
              <div className="flex items-start gap-4">
                {booking.movie?.posterUrl && (
                  <img
                    src={booking.movie.posterUrl}
                    alt={booking.movie.title}
                    className="w-20 h-28 rounded-xl object-cover border border-white/10 shrink-0"
                  />
                )}
                <div>
                  <h2 className="text-2xl font-extrabold text-white">{booking.movie?.title}</h2>
                  <p className="text-xs text-slate-300 mt-1">
                    {booking.movie?.format} · {booking.movie?.language} ·{' '}
                    {booking.movie?.certificate}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/10 text-sm">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Date
                  </span>
                  <span className="font-semibold text-white">
                    {formatDate(booking.showStartTime, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Time
                  </span>
                  <span className="font-semibold text-primary-300">
                    {formatTime(booking.showStartTime)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Theatre
                  </span>
                  <span className="font-semibold text-white">{booking.theatre?.name}</span>
                  <span className="block text-xs text-slate-400">
                    {booking.theatre?.city} · {booking.theatre?.screenName}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Seats
                  </span>
                  <span className="font-semibold text-white">
                    {booking.seats?.map((s) => s.seatId).join(', ')}
                  </span>
                  <span className="block text-xs text-slate-400 capitalize">
                    {[...new Set(booking.seats?.map((s) => s.category))].join(', ')}
                  </span>
                </div>
              </div>
            </div>

            {/* Scannable QR Preview */}
            <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-2xl bg-white text-slate-900 space-y-2">
              {booking.qrDataUrl ? (
                <img
                  src={booking.qrDataUrl}
                  alt={`QR pass ${booking.bookingRef}`}
                  className="w-36 h-36 object-contain"
                />
              ) : (
                <div className="w-36 h-36 flex items-center justify-center bg-slate-100 text-xs text-slate-500">
                  QR Ready in PDF
                </div>
              )}
              <div className="text-center">
                <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold">
                  Booking Ref
                </p>
                <p className="font-mono text-sm font-extrabold text-slate-900">
                  {booking.bookingRef}
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">Show this code at entrance</p>
              </div>
              {booking.qrToken && (
                <button
                  type="button"
                  onClick={handleCopyToken}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-600 hover:text-primary-700 pt-1"
                >
                  <Copy size={12} /> Copy QR token
                </button>
              )}
            </div>
          </div>

          {/* Payment Summary Footer */}
          <div className="bg-cinema-900/90 border-t border-white/10 p-6 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block">Tickets ({booking.seats?.length})</span>
                <span className="font-semibold text-slate-200">
                  {formatCurrency(booking.amounts?.subtotal)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Convenience Fee</span>
                <span className="font-semibold text-slate-200">
                  {formatCurrency(booking.amounts?.convenienceFee)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">GST on Fee</span>
                <span className="font-semibold text-slate-200">
                  {formatCurrency(booking.amounts?.tax)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Total Paid</span>
                <span className="font-bold text-primary-400 text-sm">
                  {formatCurrency(booking.amounts?.total)}
                </span>
              </div>
            </div>

            {booking.payment?.razorpayPaymentId && (
              <p className="text-[11px] text-slate-400 font-mono">
                Razorpay Payment ID: {booking.payment.razorpayPaymentId}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button onClick={handleDownloadPdf} disabled={downloading} className="gap-2">
                <Download size={16} />
                {downloading ? 'Preparing PDF...' : 'Download Ticket (PDF)'}
              </Button>
              <Link to="/bookings">
                <Button variant="outline" className="gap-2">
                  <Ticket size={16} /> View My Bookings
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400 flex items-center gap-2 px-1">
          <Info size={14} className="text-primary-400 shrink-0" />
          Free cancellation available up to 2 hours before showtime. Refunds return to your original
          payment method.
        </p>
      </div>
    </MainLayout>
  );
};

export default BookingSuccess;
