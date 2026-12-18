import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Ban } from 'lucide-react';
import showService from '../services/showService';
import movieService from '../services/movieService';
import theatreService from '../services/theatreService';
import DashboardLayout from '../layouts/DashboardLayout';
import Table from '../components/Table';
import Pagination from '../components/Pagination';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Input from '../components/Input';
import Select from '../components/Select';
import Loader from '../components/Loader';
import { formatCurrency, formatDate, formatTime } from '../utils/format';

const toLocalDatetimeValue = (dateInput) => {
  const d = dateInput ? new Date(dateInput) : new Date(Date.now() + 4 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

const AdminShows = () => {
  const [shows, setShows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
  const [movies, setMovies] = useState([]);
  const [theatres, setTheatres] = useState([]);

  const [filterDate, setFilterDate] = useState('');
  const [filterTheatre, setFilterTheatre] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingShow, setEditingShow] = useState(null);
  const [form, setForm] = useState({
    movie: '',
    theatre: '',
    screenId: '',
    startTime: toLocalDatetimeValue(),
    language: 'English',
    format: '2D',
    standard: '220',
    premium: '340',
    recliner: '540'
  });
  const [saving, setSaving] = useState(false);

  const [actionDialog, setActionDialog] = useState(null);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    Promise.all([
      movieService.getMovies({ status: 'all', limit: 50 }),
      theatreService.getTheatres({ limit: 50 })
    ])
      .then(([mRes, tRes]) => {
        setMovies(mRes.data || []);
        setTheatres(tRes.data || []);
      })
      .catch(() => {});
  }, []);

  const fetchShows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await showService.getAdminShows({
        date: filterDate || undefined,
        theatre: filterTheatre || undefined,
        status: filterStatus !== 'all' ? filterStatus : undefined,
        page,
        limit: 12
      });
      setShows(res.data || []);
      setPagination(res.pagination || { page: 1, total: 0, pages: 1 });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load shows');
    } finally {
      setLoading(false);
    }
  }, [filterDate, filterTheatre, filterStatus, page]);

  useEffect(() => {
    fetchShows();
  }, [fetchShows]);

  const selectedTheatreObj = theatres.find((t) => t._id === form.theatre);

  const openScheduleModal = () => {
    const firstMovie = movies[0];
    const firstTheatre = theatres[0];
    setEditingShow(null);
    setForm({
      movie: firstMovie?._id || '',
      theatre: firstTheatre?._id || '',
      screenId: firstTheatre?.screens?.[0]?._id || '',
      startTime: toLocalDatetimeValue(),
      language: firstMovie?.languages?.[0] || 'English',
      format: '2D',
      standard: '220',
      premium: '340',
      recliner: '540'
    });
    setModalOpen(true);
  };

  const openEditModal = (show) => {
    setEditingShow(show);
    setForm({
      movie: show.movie?._id || '',
      theatre: show.theatre?._id || '',
      screenId: show.screenId || '',
      startTime: toLocalDatetimeValue(show.startTime),
      language: show.language || 'English',
      format: show.format || '2D',
      standard: String(show.pricing?.standard ?? 220),
      premium: String(show.pricing?.premium ?? 340),
      recliner: String(show.pricing?.recliner ?? 540)
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        movie: form.movie,
        theatre: form.theatre,
        screenId: form.screenId,
        startTime: new Date(form.startTime).toISOString(),
        language: form.language,
        format: form.format,
        pricing: {
          standard: Number(form.standard),
          premium: Number(form.premium),
          recliner: Number(form.recliner)
        }
      };

      if (editingShow) {
        await showService.updateShow(editingShow._id, payload);
        toast.success('Show updated');
      } else {
        await showService.createShow(payload);
        toast.success('Show scheduled');
      }
      setModalOpen(false);
      fetchShows();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to save show');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!actionDialog) return;
    setActing(true);
    try {
      if (actionDialog.type === 'cancel') {
        await showService.cancelShow(
          actionDialog.show._id,
          'Cancelled by administrator — full refund issued'
        );
        toast.success('Show cancelled & confirmed bookings refunded');
      } else {
        await showService.deleteShow(actionDialog.show._id);
        toast.success('Show deleted');
      }
      setActionDialog(null);
      fetchShows();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Operation blocked');
    } finally {
      setActing(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">Manage Shows</h1>
            <p className="text-sm text-slate-400 mt-1">
              Schedule non-overlapping auditorium screenings with tiered pricing
            </p>
          </div>
          <Button onClick={openScheduleModal} className="gap-1.5">
            <Plus size={16} /> Schedule Show
          </Button>
        </div>

        <div className="glass rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <Input
            label="Filter Date"
            type="date"
            value={filterDate}
            onChange={(e) => {
              setFilterDate(e.target.value);
              setPage(1);
            }}
          />
          <Select
            label="Theatre"
            value={filterTheatre}
            placeholder="All Theatres"
            onChange={(e) => {
              setFilterTheatre(e.target.value);
              setPage(1);
            }}
            options={theatres.map((t) => ({ value: t._id, label: `${t.name} (${t.city})` }))}
          />
          <Select
            label="Status"
            value={filterStatus}
            placeholder="All"
            onChange={(e) => {
              setFilterStatus(e.target.value || 'all');
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'cancelled', label: 'Cancelled' }
            ]}
          />
          <Button
            variant="outline"
            onClick={() => {
              setFilterDate('');
              setFilterTheatre('');
              setFilterStatus('all');
              setPage(1);
            }}
          >
            Reset Filters
          </Button>
        </div>

        {loading ? (
          <div className="py-20">
            <Loader size="lg" />
          </div>
        ) : (
          <>
            <Table
              headers={['Movie', 'Theatre & Screen', 'Date & Time', 'Pricing (₹)', 'Seats', 'Status', 'Actions']}
              data={shows}
              emptyMessage="No shows found matching filters"
              renderRow={(s) => (
                <tr key={s._id} className="hover:bg-white/[0.02]">
                  <td className="px-6 py-4">
                    <p className="font-semibold text-white">{s.movie?.title || 'Movie'}</p>
                    <p className="text-xs text-slate-400">
                      {s.format} · {s.language}
                    </p>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-300">
                    <p className="font-semibold text-slate-100">{s.theatre?.name}</p>
                    <p className="text-slate-400">
                      {s.theatre?.city} · {s.screenName}
                    </p>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-300">
                    <p>{formatDate(s.startTime)}</p>
                    <p className="text-primary-300 font-semibold">{formatTime(s.startTime)}</p>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-300">
                    {formatCurrency(s.pricing?.standard)} / {formatCurrency(s.pricing?.premium)} /{' '}
                    {formatCurrency(s.pricing?.recliner)}
                  </td>
                  <td className="px-6 py-4 text-xs">
                    <span className="font-semibold text-emerald-400">{s.availableSeats}</span> /{' '}
                    {s.totalSeats}
                    {s.bookedSeats > 0 && (
                      <span className="block text-[11px] text-slate-400">
                        {s.bookedSeats} booked
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant={s.status === 'scheduled' ? 'success' : 'danger'}>
                      {s.status}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5">
                      {s.status === 'scheduled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
                            aria-label="Edit show"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActionDialog({ type: 'cancel', show: s })}
                            className="p-1.5 rounded-lg text-amber-400 hover:bg-amber-500/10"
                            aria-label="Cancel and refund show"
                            title="Cancel & refund show"
                          >
                            <Ban size={14} />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setActionDialog({ type: 'delete', show: s })}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10"
                        aria-label="Delete show"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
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
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingShow ? 'Edit Showtime & Pricing' : 'Schedule New Show'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingShow && (
            <>
              <Select
                label="Movie"
                value={form.movie}
                onChange={(e) => setForm({ ...form, movie: e.target.value })}
                options={movies.map((m) => ({ value: m._id, label: m.title }))}
                required
              />

              <div className="grid sm:grid-cols-2 gap-4">
                <Select
                  label="Theatre"
                  value={form.theatre}
                  onChange={(e) => {
                    const t = theatres.find((item) => item._id === e.target.value);
                    setForm({
                      ...form,
                      theatre: e.target.value,
                      screenId: t?.screens?.[0]?._id || ''
                    });
                  }}
                  options={theatres.map((t) => ({
                    value: t._id,
                    label: `${t.name} (${t.city})`
                  }))}
                  required
                />
                <Select
                  label="Screen"
                  value={form.screenId}
                  onChange={(e) => setForm({ ...form, screenId: e.target.value })}
                  options={(selectedTheatreObj?.screens || []).map((scr) => ({
                    value: scr._id,
                    label: `${scr.name} (${scr.totalSeats} seats)`
                  }))}
                  required
                />
              </div>
            </>
          )}

          <div className="grid sm:grid-cols-3 gap-4">
            <Input
              label="Start Date & Time"
              type="datetime-local"
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              required
            />
            <Input
              label="Language"
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value })}
              required
            />
            <Select
              label="Format"
              value={form.format}
              onChange={(e) => setForm({ ...form, format: e.target.value })}
              options={[
                { value: '2D', label: '2D' },
                { value: '3D', label: '3D' },
                { value: 'IMAX', label: 'IMAX' }
              ]}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Standard (₹)"
              type="number"
              min="0"
              value={form.standard}
              onChange={(e) => setForm({ ...form, standard: e.target.value })}
              required
            />
            <Input
              label="Premium (₹)"
              type="number"
              min="0"
              value={form.premium}
              onChange={(e) => setForm({ ...form, premium: e.target.value })}
              required
            />
            <Input
              label="Recliner (₹)"
              type="number"
              min="0"
              value={form.recliner}
              onChange={(e) => setForm({ ...form, recliner: e.target.value })}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingShow ? 'Update Show' : 'Schedule Show'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(actionDialog)}
        title={
          actionDialog?.type === 'cancel'
            ? 'Cancel Show & Refund All Tickets?'
            : 'Delete Unbooked Show?'
        }
        message={
          actionDialog?.type === 'cancel'
            ? 'Cancelling will release seats and automatically initiate refunds for every confirmed booking.'
            : 'Shows with confirmed bookings cannot be deleted directly — use Cancel instead.'
        }
        confirmText={
          acting ? 'Processing...' : actionDialog?.type === 'cancel' ? 'Cancel & Refund' : 'Delete'
        }
        onConfirm={handleConfirmAction}
        onCancel={() => !acting && setActionDialog(null)}
        variant="danger"
      />
    </DashboardLayout>
  );
};

export default AdminShows;
