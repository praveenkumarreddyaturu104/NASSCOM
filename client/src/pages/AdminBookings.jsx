import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Eye, Download } from 'lucide-react';
import adminService from '../services/adminService';
import bookingService from '../services/bookingService';
import DashboardLayout from '../layouts/DashboardLayout';
import Table from '../components/Table';
import Pagination from '../components/Pagination';
import SearchBar from '../components/SearchBar';
import Select from '../components/Select';
import Input from '../components/Input';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import Loader from '../components/Loader';
import { formatCurrency, formatDate, formatTime } from '../utils/format';

const STATUS_VARIANT = {
  confirmed: 'success',
  pending: 'warning',
  cancelled: 'danger',
  expired: 'secondary'
};

const AdminBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getBookings({
        q: q.trim() || undefined,
        status: status !== 'all' ? status : undefined,
        date: date || undefined,
        page,
        limit: 12
      });
      setBookings(res.data || []);
      setPagination(res.pagination || { page: 1, total: 0, pages: 1 });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [q, status, date, page]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">All Bookings</h1>
          <p className="text-sm text-slate-400 mt-1">
            Inspect reservations, payment IDs, check-in status, and refunds across all theatres
          </p>
        </div>

        <div className="glass rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2">
            <SearchBar
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search bookingRef (IM-...), customer email, or movie..."
            />
          </div>
          <Select
            value={status}
            placeholder="All Statuses"
            onChange={(e) => {
              setStatus(e.target.value || 'all');
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'confirmed', label: 'Confirmed' },
              { value: 'pending', label: 'Pending Hold' },
              { value: 'cancelled', label: 'Cancelled' },
              { value: 'expired', label: 'Expired' }
            ]}
          />
          <Input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {loading ? (
          <div className="py-20">
            <Loader size="lg" />
          </div>
        ) : (
          <>
            <Table
              headers={['Ref', 'Customer', 'Movie & Theatre', 'Showtime', 'Seats', 'Total', 'Status', '']}
              data={bookings}
              emptyMessage="No bookings matched your filters"
              renderRow={(b) => (
                <tr key={b._id} className="hover:bg-white/[0.02]">
                  <td className="px-6 py-4 font-mono text-xs text-slate-200">{b.bookingRef}</td>
                  <td className="px-6 py-4 text-xs">
                    <p className="font-semibold text-white">{b.user?.name || 'User'}</p>
                    <p className="text-slate-400">{b.user?.email}</p>
                  </td>
                  <td className="px-6 py-4 text-xs">
                    <p className="font-semibold text-white">{b.movie?.title}</p>
                    <p className="text-slate-400">
                      {b.theatre?.name} ({b.theatre?.city})
                    </p>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-300">
                    {formatDate(b.showStartTime)} · {formatTime(b.showStartTime)}
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-200">
                    {b.seats?.map((s) => s.seatId).join(', ')}
                  </td>
                  <td className="px-6 py-4 text-xs font-bold text-white">
                    {formatCurrency(b.amounts?.total)}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1 items-start">
                      <Badge variant={STATUS_VARIANT[b.status] || 'secondary'}>{b.status}</Badge>
                      {b.checkedIn && <Badge variant="info">Checked In</Badge>}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedBooking(b)}
                      className="gap-1"
                    >
                      <Eye size={13} /> Details
                    </Button>
                  </td>
                </tr>
              )}
            />

            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.pages}
              onPageChange={setPage}
              className="glass rounded-xl"
            />
          </>
        )}
      </div>

      <Modal
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={`Booking Details — ${selectedBooking?.bookingRef || ''}`}
        size="lg"
      >
        {selectedBooking && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4 bg-cinema-950 rounded-xl p-4 border border-white/10">
              <div>
                <span className="text-xs text-slate-400 block">Customer</span>
                <span className="font-semibold text-white">{selectedBooking.user?.name}</span>
                <span className="block text-xs text-slate-400">{selectedBooking.user?.email}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Status &amp; Check-In</span>
                <div className="flex gap-2 mt-1">
                  <Badge variant={STATUS_VARIANT[selectedBooking.status] || 'secondary'}>
                    {selectedBooking.status}
                  </Badge>
                  {selectedBooking.checkedIn && <Badge variant="info">Checked In</Badge>}
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Movie</span>
                <span className="font-semibold text-white">{selectedBooking.movie?.title}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Venue</span>
                <span className="font-semibold text-white">
                  {selectedBooking.theatre?.name} ({selectedBooking.theatre?.screenName})
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Seats</span>
                <span className="font-semibold text-primary-300">
                  {selectedBooking.seats?.map((s) => `${s.seatId} (${s.category})`).join(', ')}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Total Paid</span>
                <span className="font-bold text-white">
                  {formatCurrency(selectedBooking.amounts?.total)}
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-400 space-y-1 font-mono bg-cinema-950 rounded-xl p-4 border border-white/10">
              <p>Razorpay Order: {selectedBooking.payment?.razorpayOrderId || '—'}</p>
              <p>Razorpay Payment: {selectedBooking.payment?.razorpayPaymentId || '—'}</p>
              <p>Payment Status: {selectedBooking.payment?.status || '—'}</p>
              {selectedBooking.payment?.refundId && (
                <p className="text-amber-300">Refund ID: {selectedBooking.payment.refundId}</p>
              )}
            </div>

            {selectedBooking.status === 'confirmed' && (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  onClick={() =>
                    bookingService.downloadTicketPdf(selectedBooking._id, selectedBooking.bookingRef)
                  }
                  className="gap-1.5"
                >
                  <Download size={14} /> Download Ticket PDF
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
};

export default AdminBookings;
