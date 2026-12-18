import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Star, Upload } from 'lucide-react';
import movieService from '../services/movieService';
import DashboardLayout from '../layouts/DashboardLayout';
import Table from '../components/Table';
import Pagination from '../components/Pagination';
import SearchBar from '../components/SearchBar';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Input from '../components/Input';
import Select from '../components/Select';
import Textarea from '../components/Textarea';
import Loader from '../components/Loader';
import { formatDate, formatDuration, toLocalDateKey } from '../utils/format';

const EMPTY_FORM = {
  title: '',
  director: '',
  description: '',
  genres: '',
  languages: '',
  duration: '130',
  releaseDate: toLocalDateKey(new Date()),
  certificate: 'UA',
  rating: '8.0',
  trailerUrl: '',
  status: 'now_showing',
  castText: '',
  posterUrl: '',
  backdropUrl: ''
};

const AdminMovies = () => {
  const [movies, setMovies] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMovie, setEditingMovie] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [posterFile, setPosterFile] = useState(null);
  const [backdropFile, setBackdropFile] = useState(null);
  const [posterPreview, setPosterPreview] = useState('');
  const [backdropPreview, setBackdropPreview] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchMovies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await movieService.getMovies({
        status: 'all',
        q: q.trim() || undefined,
        page,
        limit: 10
      });
      setMovies(res.data || []);
      setPagination(res.pagination || { page: 1, total: 0, pages: 1 });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load movies');
    } finally {
      setLoading(false);
    }
  }, [q, page]);

  useEffect(() => {
    fetchMovies();
  }, [fetchMovies]);

  const openCreateModal = () => {
    setEditingMovie(null);
    setForm(EMPTY_FORM);
    setPosterFile(null);
    setBackdropFile(null);
    setPosterPreview('');
    setBackdropPreview('');
    setModalOpen(true);
  };

  const openEditModal = (movie) => {
    setEditingMovie(movie);
    setForm({
      title: movie.title || '',
      director: movie.director || '',
      description: movie.description || '',
      genres: (movie.genres || []).join(', '),
      languages: (movie.languages || []).join(', '),
      duration: String(movie.duration || 120),
      releaseDate: toLocalDateKey(movie.releaseDate),
      certificate: movie.certificate || 'UA',
      rating: String(movie.rating ?? 0),
      trailerUrl: movie.trailerUrl || '',
      status: movie.status || 'now_showing',
      castText: (movie.cast || [])
        .map((c) => (c.role ? `${c.name} (${c.role})` : c.name))
        .join(', '),
      posterUrl: movie.poster?.url || '',
      backdropUrl: movie.backdrop?.url || ''
    });
    setPosterFile(null);
    setBackdropFile(null);
    setPosterPreview(movie.poster?.url || '');
    setBackdropPreview(movie.backdrop?.url || '');
    setModalOpen(true);
  };

  const parseCastText = (text) =>
    text
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .map((entry) => {
        const match = entry.match(/^(.+?)\s*\((.+?)\)$/);
        if (match) return { name: match[1].trim(), role: match[2].trim() };
        return { name: entry, role: '' };
      });

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('director', form.director);
      fd.append('description', form.description);
      fd.append('genres', form.genres);
      fd.append('languages', form.languages);
      fd.append('duration', form.duration);
      fd.append('releaseDate', form.releaseDate);
      fd.append('certificate', form.certificate);
      fd.append('rating', form.rating);
      fd.append('trailerUrl', form.trailerUrl);
      fd.append('status', form.status);
      fd.append('cast', JSON.stringify(parseCastText(form.castText)));
      fd.append('posterUrl', form.posterUrl);
      fd.append('backdropUrl', form.backdropUrl);
      if (posterFile) fd.append('poster', posterFile);
      if (backdropFile) fd.append('backdrop', backdropFile);

      if (editingMovie) {
        await movieService.updateMovie(editingMovie._id, fd);
        toast.success('Movie updated');
      } else {
        await movieService.createMovie(fd);
        toast.success('Movie created');
      }
      setModalOpen(false);
      fetchMovies();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to save movie');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await movieService.deleteMovie(deleteTarget._id);
      toast.success('Movie deleted');
      setDeleteTarget(null);
      fetchMovies();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to delete movie');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">Manage Movies</h1>
            <p className="text-sm text-slate-400 mt-1">
              Upload posters/backdrops and curate active cinema releases
            </p>
          </div>
          <Button onClick={openCreateModal} className="gap-1.5">
            <Plus size={16} /> Add Movie
          </Button>
        </div>

        <div className="glass rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <SearchBar
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search movies..."
            className="w-full sm:w-80"
          />
          <span className="text-xs text-slate-400">{pagination.total} movie(s)</span>
        </div>

        {loading ? (
          <div className="py-20">
            <Loader size="lg" />
          </div>
        ) : (
          <>
            <Table
              headers={['Movie', 'Genres', 'Duration', 'Rating', 'Release', 'Status', 'Actions']}
              data={movies}
              emptyMessage="No movies found"
              renderRow={(movie) => (
                <tr key={movie._id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      {movie.poster?.url ? (
                        <img
                          src={movie.poster.url}
                          alt={movie.title}
                          className="w-10 h-14 rounded-lg object-cover border border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-14 rounded-lg bg-slate-800 shrink-0" />
                      )}
                      <div>
                        <p className="font-semibold text-white">{movie.title}</p>
                        <p className="text-xs text-slate-400">
                          {movie.certificate} · {movie.director}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-300">
                    {(movie.genres || []).join(', ')}
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-300">
                    {formatDuration(movie.duration)}
                  </td>
                  <td className="px-6 py-4 text-xs font-bold text-gold-400">
                    <span className="inline-flex items-center gap-1">
                      <Star size={12} className="fill-gold-400" />
                      {Number(movie.rating || 0).toFixed(1)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-300">
                    {formatDate(movie.releaseDate)}
                  </td>
                  <td className="px-6 py-4">
                    <Badge
                      variant={
                        movie.status === 'now_showing'
                          ? 'success'
                          : movie.status === 'upcoming'
                            ? 'primary'
                            : 'secondary'
                      }
                    >
                      {movie.status}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(movie)}
                        className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
                        aria-label={`Edit ${movie.title}`}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(movie)}
                        className="p-1.5 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        aria-label={`Delete ${movie.title}`}
                      >
                        <Trash2 size={15} />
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
        title={editingMovie ? `Edit Movie: ${editingMovie.title}` : 'Add New Movie'}
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <Input
              label="Director"
              value={form.director}
              onChange={(e) => setForm({ ...form, director: e.target.value })}
              required
            />
          </div>

          <Textarea
            label="Synopsis / Description"
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            required
          />

          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Genres (comma separated)"
              value={form.genres}
              onChange={(e) => setForm({ ...form, genres: e.target.value })}
              placeholder="Sci-Fi, Thriller, Drama"
              required
            />
            <Input
              label="Languages (comma separated)"
              value={form.languages}
              onChange={(e) => setForm({ ...form, languages: e.target.value })}
              placeholder="English, Hindi"
              required
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Duration (min)"
              type="number"
              min="1"
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              required
            />
            <Input
              label="Release Date"
              type="date"
              value={form.releaseDate}
              onChange={(e) => setForm({ ...form, releaseDate: e.target.value })}
              required
            />
            <Select
              label="Certificate"
              value={form.certificate}
              onChange={(e) => setForm({ ...form, certificate: e.target.value })}
              options={[
                { value: 'U', label: 'U' },
                { value: 'UA', label: 'UA' },
                { value: 'A', label: 'A' },
                { value: 'PG', label: 'PG' },
                { value: 'PG-13', label: 'PG-13' },
                { value: 'R', label: 'R' }
              ]}
            />
            <Select
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              options={[
                { value: 'now_showing', label: 'Now Showing' },
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'archived', label: 'Archived' }
              ]}
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <Input
              label="Rating (0–10)"
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={form.rating}
              onChange={(e) => setForm({ ...form, rating: e.target.value })}
            />
            <Input
              label="Trailer URL"
              value={form.trailerUrl}
              onChange={(e) => setForm({ ...form, trailerUrl: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=..."
              className="sm:col-span-2"
            />
          </div>

          <Input
            label="Cast (Name (Role), comma separated)"
            value={form.castText}
            onChange={(e) => setForm({ ...form, castText: e.target.value })}
            placeholder="Rohan Deshmukh (Inspector Dev), Meera Nair (Naina)"
          />

          <div className="grid sm:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Poster Upload / Preview
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-300 cursor-pointer hover:border-primary-500">
                <Upload size={14} className="text-primary-400" />
                <span>{posterFile ? posterFile.name : 'Choose poster image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setPosterFile(f);
                      setPosterPreview(URL.createObjectURL(f));
                    }
                  }}
                />
              </label>
              {posterPreview && (
                <img
                  src={posterPreview}
                  alt="Poster preview"
                  className="h-28 w-20 rounded-lg object-cover border border-white/10"
                />
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Backdrop Upload / Preview
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-300 cursor-pointer hover:border-primary-500">
                <Upload size={14} className="text-primary-400" />
                <span>{backdropFile ? backdropFile.name : 'Choose backdrop image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setBackdropFile(f);
                      setBackdropPreview(URL.createObjectURL(f));
                    }
                  }}
                />
              </label>
              {backdropPreview && (
                <img
                  src={backdropPreview}
                  alt="Backdrop preview"
                  className="h-28 w-full rounded-lg object-cover border border-white/10"
                />
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingMovie ? 'Save Changes' : 'Create Movie'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Movie?"
        message={`Delete "${deleteTarget?.title}"? Movies with scheduled upcoming shows cannot be deleted.`}
        confirmText={deleting ? 'Deleting...' : 'Delete'}
        onConfirm={handleDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
        variant="danger"
      />
    </DashboardLayout>
  );
};

export default AdminMovies;
