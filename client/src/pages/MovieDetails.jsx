import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Star,
  Clock,
  Calendar,
  MapPin,
  Play,
  Film,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import movieService from '../services/movieService';
import showService from '../services/showService';
import MainLayout from '../layouts/MainLayout';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import {
  formatDate,
  formatTime,
  formatDuration,
  formatCurrency,
  getNext7Days
} from '../utils/format';

const getShowAvailabilityStatus = (show) => {
  if (!show.totalSeats || show.availableSeats <= 0) return 'sold_out';
  const ratio = show.availableSeats / show.totalSeats;
  if (ratio <= 0.35) return 'filling_fast';
  return 'available';
};

const MovieDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { city } = useAuth();

  const days = getNext7Days();
  const [selectedDate, setSelectedDate] = useState(days[0].key);
  const [selectedLanguage, setSelectedLanguage] = useState('all');
  const [selectedFormat, setSelectedFormat] = useState('all');

  const [movie, setMovie] = useState(null);
  const [theatreGroups, setTheatreGroups] = useState([]);
  const [loadingMovie, setLoadingMovie] = useState(true);
  const [loadingShows, setLoadingShows] = useState(true);
  const [trailerOpen, setTrailerOpen] = useState(false);

  useEffect(() => {
    setLoadingMovie(true);
    movieService
      .getMovieById(id)
      .then((res) => setMovie(res.data?.movie || null))
      .catch((err) => toast.error(err.response?.data?.message || 'Failed to load movie details'))
      .finally(() => setLoadingMovie(false));
  }, [id]);

  const fetchShows = useCallback(async () => {
    setLoadingShows(true);
    try {
      const res = await showService.getShows({
        movie: id,
        date: selectedDate,
        city: city !== 'all' ? city : undefined,
        language: selectedLanguage !== 'all' ? selectedLanguage : undefined,
        format: selectedFormat !== 'all' ? selectedFormat : undefined
      });
      setTheatreGroups(res.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load showtimes');
    } finally {
      setLoadingShows(false);
    }
  }, [id, selectedDate, city, selectedLanguage, selectedFormat]);

  useEffect(() => {
    fetchShows();
  }, [fetchShows]);

  if (loadingMovie) {
    return (
      <MainLayout>
        <div className="py-24">
          <Loader size="lg" />
        </div>
      </MainLayout>
    );
  }

  if (!movie) {
    return (
      <MainLayout>
        <EmptyState
          icon={Film}
          title="Movie not found"
          description="The requested movie could not be loaded."
          actionText="Back to Movies"
          onAction={() => navigate('/movies')}
        />
      </MainLayout>
    );
  }

  const embedUrl = movie.trailerUrl
    ? movie.trailerUrl
        .replace('watch?v=', 'embed/')
        .replace('youtu.be/', 'www.youtube.com/embed/')
    : '';

  return (
    <MainLayout>
      <div className="space-y-8">
        <div>
          <Link
            to="/movies"
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-primary-300 transition-colors"
          >
            <ArrowLeft size={16} /> Back to movies
          </Link>
        </div>

        {/* Hero Backdrop & Metadata */}
        <section className="relative rounded-3xl overflow-hidden border border-white/10 bg-cinema-900">
          {movie.backdrop?.url && (
            <img
              src={movie.backdrop.url}
              alt={movie.title}
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-cinema-950 via-cinema-950/85 to-cinema-950/60" />

          <div className="relative z-10 p-6 sm:p-10 flex flex-col md:flex-row gap-8">
            <div className="w-44 sm:w-56 shrink-0 mx-auto md:mx-0">
              <div className="aspect-[2/3] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-slate-900">
                {movie.poster?.url ? (
                  <img
                    src={movie.poster.url}
                    alt={movie.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-500 text-sm p-4 text-center">
                    {movie.title}
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                {Number(movie.rating) > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/15 border border-gold-500/40 text-gold-400 text-sm font-bold">
                    <Star size={15} className="fill-gold-400 text-gold-400" />
                    {Number(movie.rating).toFixed(1)} / 10
                  </span>
                )}
                <Badge variant="secondary">{movie.certificate}</Badge>
                {movie.status === 'upcoming' && <Badge variant="primary">Coming Soon</Badge>}
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                {movie.title}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={15} className="text-primary-400" />
                  {formatDuration(movie.duration)}
                </span>
                <span>•</span>
                <span>{(movie.genres || []).join(', ')}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={15} className="text-primary-400" />
                  {formatDate(movie.releaseDate)}
                </span>
              </div>

              <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-3xl">
                {movie.description}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/10 text-sm">
                <div>
                  <span className="text-xs uppercase tracking-wider text-slate-400 block">
                    Director
                  </span>
                  <span className="font-semibold text-white">{movie.director}</span>
                </div>
                <div>
                  <span className="text-xs uppercase tracking-wider text-slate-400 block">
                    Languages
                  </span>
                  <span className="font-semibold text-white">
                    {(movie.languages || []).join(', ')}
                  </span>
                </div>
                <div>
                  <span className="text-xs uppercase tracking-wider text-slate-400 block">
                    Release Date
                  </span>
                  <span className="font-semibold text-white">
                    {formatDate(movie.releaseDate)}
                  </span>
                </div>
              </div>

              {movie.trailerUrl && (
                <div className="pt-1">
                  <Button
                    variant="outline"
                    onClick={() => setTrailerOpen(true)}
                    className="gap-2 border-white/20 text-white hover:bg-white/10"
                  >
                    <Play size={15} className="fill-primary-500 text-primary-500" />
                    Watch Trailer
                  </Button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Cast Section */}
        {movie.cast?.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-white">Cast</h2>
            <div className="flex flex-wrap gap-4">
              {movie.cast.map((member, index) => {
                const initials = member.name
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <div
                    key={`${member.name}-${index}`}
                    className="glass rounded-xl px-4 py-3 flex items-center gap-3 min-w-[200px]"
                  >
                    <div className="h-10 w-10 rounded-full bg-primary-500/20 border border-primary-500/30 flex items-center justify-center text-primary-300 font-bold text-xs shrink-0">
                      {initials}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{member.name}</p>
                      {member.role && <p className="text-xs text-slate-400">as {member.role}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Showtime Picker */}
        <section className="glass rounded-2xl p-5 sm:p-7 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                Book Tickets
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {city !== 'all'
                  ? `Showing theatres in ${city}`
                  : 'Showing theatres across all cities — select a city in navbar to narrow'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-gold-400" /> Filling Fast
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-600" /> Sold Out
              </span>
            </div>
          </div>

          {/* 7-Day Date Strip */}
          <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
            {days.map((d) => {
              const active = d.key === selectedDate;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setSelectedDate(d.key)}
                  className={`flex flex-col items-center justify-center min-w-[74px] px-3 py-2.5 rounded-xl border transition-all shrink-0 ${
                    active
                      ? 'bg-primary-600 border-primary-400 text-white shadow-lg shadow-primary-600/25'
                      : 'bg-cinema-900 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <span className="text-[11px] uppercase tracking-wider opacity-85">{d.dow}</span>
                  <span className="text-lg font-extrabold leading-tight">{d.num}</span>
                  <span className="text-[11px] opacity-80">{d.month}</span>
                </button>
              );
            })}
          </div>

          {/* Language & Format Quick Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter show language"
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="bg-cinema-900 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">All Languages</option>
              {(movie.languages || []).map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter show format"
              value={selectedFormat}
              onChange={(e) => setSelectedFormat(e.target.value)}
              className="bg-cinema-900 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">All Formats</option>
              <option value="2D">2D</option>
              <option value="3D">3D</option>
              <option value="IMAX">IMAX</option>
            </select>
          </div>

          {/* Theatre Showtimes List */}
          {loadingShows ? (
            <div className="py-12">
              <Loader />
            </div>
          ) : theatreGroups.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No shows on this date"
              description={
                movie.status === 'upcoming'
                  ? 'Showtimes for upcoming releases open closer to launch.'
                  : 'Try another date above or switch city filter to All Cities.'
              }
            />
          ) : (
            <div className="divide-y divide-white/10">
              {theatreGroups.map((group) => (
                <div
                  key={group.theatre._id}
                  className="py-5 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 max-w-md">
                    <h3 className="text-base font-bold text-white">{group.theatre.name}</h3>
                    <p className="text-xs text-slate-400 flex items-start gap-1.5">
                      <MapPin size={13} className="text-primary-400 mt-0.5 shrink-0" />
                      <span>
                        {group.theatre.address} ({group.theatre.city})
                      </span>
                    </p>
                    {group.theatre.amenities?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {group.theatre.amenities.slice(0, 4).map((amen) => (
                          <span
                            key={amen}
                            className="text-[10px] px-2 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10"
                          >
                            {amen}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {group.shows.map((s) => {
                      const availStatus = getShowAvailabilityStatus(s);
                      const isSoldOut = availStatus === 'sold_out';
                      const minPrice = Math.min(
                        Number(s.pricing?.standard || 9999),
                        Number(s.pricing?.premium || 9999),
                        Number(s.pricing?.recliner || 9999)
                      );
                      const statusRing =
                        availStatus === 'sold_out'
                          ? 'border-slate-700 text-slate-500 bg-slate-900/50 cursor-not-allowed'
                          : availStatus === 'filling_fast'
                            ? 'border-gold-500/60 text-gold-400 hover:bg-gold-500/10'
                            : 'border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10';

                      return (
                        <button
                          key={s._id}
                          type="button"
                          disabled={isSoldOut}
                          onClick={() => navigate(`/shows/${s._id}/seats`)}
                          className={`px-4 py-2 rounded-xl border text-left transition-all min-w-[125px] ${statusRing}`}
                        >
                          <div className="text-sm font-bold">{formatTime(s.startTime)}</div>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            {s.format} · {s.language}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {isSoldOut
                              ? 'Sold out'
                              : `${s.screenName} · from ${formatCurrency(minPrice)}`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal
        isOpen={trailerOpen}
        onClose={() => setTrailerOpen(false)}
        title={`${movie.title} — Trailer`}
        size="xl"
      >
        {embedUrl ? (
          <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
            <iframe
              src={embedUrl}
              title={`${movie.title} trailer`}
              className="w-full h-full"
              allowFullScreen
            />
          </div>
        ) : (
          <p className="text-sm text-slate-400">Trailer preview unavailable.</p>
        )}
      </Modal>
    </MainLayout>
  );
};

export default MovieDetails;
