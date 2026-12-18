import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Ticket, Download, XCircle, QrCode, MapPin, Calendar } from 'lucide-react';
import bookingService from '../services/bookingService';
import MainLayout from '../layouts/MainLayout';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Pagination from '../components/Pagination';
import ConfirmDialog from '../components/ConfirmDialog';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import { formatCurrency, formatDate, formatTime } from '../utils/format';

const STATUS_BADGE = {
  confirmed: 'success',
  pending: 'warning',
  cancelled: 'danger',
  expired: 'secondary'
};

const MyBookings = () => {
  const [filter, setFilter] = useState('upcoming');
  const [page, setPage] = useState(1);
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingService.getMyBookings({ filter, page, limit: 6 });
      setBookings(res.data || []);
      setPagination(res.pagination || { page: 1, total: 0, pages: 1 });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await bookingService.cancelBooking(cancelTarget._id, 'Cancelled by customer');
      toast.success('Booking cancelled and refund initiated');
      setCancelTarget(null);
      fetchBookings();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to cancel booking');
    } finally {
      setCancelling(false);
    }
  };

  const canCancelBooking = (b) => {
    if (b.status !== 'confirmed') return false;
    const twoHoursMs = 2 * 60 * 60 * 1000;
    return Date.now() < new Date(b.showStartTime).getTime() - twoHoursMs;
  };

  const tabs = [
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'past', label: 'Past' },
    { key: 'cancelled', label: 'Cancelled / Expired' },
    { key: 'all', label: 'All' }
  ];

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">My Bookings</h1>
            <p className="text-sm text-slate-400 mt-1">
              Access your e-tickets, download PDFs, or cancel eligible bookings
            </p>
          </div>
          <Link to="/movies">
            <Button size="sm">Book New Movie</Button>
          </Link>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setFilter(t.key);
                setPage(1);
              }}
              className={`px-4 py-2 rounded-xl text-sm font-semibold shrink-0 border transition-all ${
                filter === t.key
                  ? 'bg-primary-600 border-primary-500 text-white'
                  : 'bg-cinema-900 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-20">
            <Loader size="lg" />
          </div>
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={Ticket}
            title="No bookings in this view"
            description="When you reserve movie tickets on IMovies, they will appear right here."
            actionText="Explore Movies"
            onAction={() => (window.location.href = '/movies')}
          />
        ) : (
          <div className="space-y-4">
            {bookings.map((b) => (
              <div
                key={b._id}
                className="glass rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="flex items-start gap-4">
                  {b.movie?.posterUrl && (
                    <img
                      src={b.movie.posterUrl}
                      alt={b.movie.title}
                      className="w-16 h-24 rounded-xl object-cover border border-white/10 shrink-0"
                    />
                  )}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-400">{b.bookingRef}</span>
                      <Badge variant={STATUS_BADGE[b.status] || 'secondary'}>
                        {b.status}
                      </Badge>
                      {b.checkedIn && <Badge variant="info">Checked In</Badge>}
                      {b.payment?.status === 'refunded' && (
                        <Badge variant="warning">Refunded</Badge>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-white">{b.movie?.title}</h3>

                    <p className="text-xs text-slate-300 flex items-center gap-1.5">
                      <MapPin size={13} className="text-primary-400" />
                      {b.theatre?.name}, {b.theatre?.city} · {b.theatre?.screenName}
                    </p>

                    <p className="text-xs text-slate-300 flex items-center gap-1.5">
                      <Calendar size={13} className="text-primary-400" />
                      {formatDate(b.showStartTime)} at {formatTime(b.showStartTime)} ·{' '}
                      <span className="text-white font-semibold">
                        Seats: {b.seats?.map((s) => s.seatId).join(', ')}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-3 border-t md:border-t-0 border-white/10 pt-3 md:pt-0">
                  <div className="text-left md:text-right">
                    <span className="text-xs text-slate-400 block">Total</span>
                    <span className="text-lg font-extrabold text-white">
                      {formatCurrency(b.amounts?.total)}
                    </span>
                  </div>

                  {b.status === 'confirmed' && (
                    <div className="flex flex-wrap gap-2">
                      <Link to={`/booking/success/${b._id}`}>
                        <Button size="sm" variant="secondary" className="gap-1.5">
                          <QrCode size={14} /> View Pass
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => bookingService.downloadTicketPdf(b._id, b.bookingRef)}
                        className="gap-1.5"
                      >
                        <Download size={14} /> PDF
                      </Button>
                      {canCancelBooking(b) && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setCancelTarget(b)}
                          className="gap-1.5"
                        >
                          <XCircle size={14} /> Cancel
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.pages}
              onPageChange={(nextPage) => setPage(nextPage)}
              className="glass rounded-xl"
            />
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        title="Cancel Booking & Issue Refund?"
        message={`Are you sure you want to cancel ${cancelTarget?.bookingRef} (${cancelTarget?.movie?.title})? Your seats will be released and ${formatCurrency(
          cancelTarget?.amounts?.total
        )} will be refunded.`}
        confirmText={cancelling ? 'Cancelling...' : 'Yes, Cancel & Refund'}
        onConfirm={handleConfirmCancel}
        onCancel={() => !cancelling && setCancelTarget(null)}
        variant="danger"
      />
    </MainLayout>
  );
};

export default MyBookings;
