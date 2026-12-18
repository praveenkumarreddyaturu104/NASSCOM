import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Star,
  Clock,
  ChevronLeft,
  ChevronRight,
  Ticket,
  Film,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import movieService from '../services/movieService';
import MainLayout from '../layouts/MainLayout';
import MovieCard from '../components/MovieCard';
import SearchBar from '../components/SearchBar';
import Button from '../components/Button';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import { formatDuration } from '../utils/format';

const Home = () => {
  const { city } = useAuth();
  const navigate = useNavigate();

  const [featured, setFeatured] = useState([]);
  const [heroIdx, setHeroIdx] = useState(0);
  const [activeTab, setActiveTab] = useState('now_showing');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [selectedLanguage, setSelectedLanguage] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [meta, setMeta] = useState({ genres: [], languages: [] });
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    movieService
      .getFilterMeta()
      .then((res) => setMeta(res.data || { genres: [], languages: [] }))
      .catch(() => {});

    movieService
      .getMovies({ status: 'now_showing', sort: 'rating', limit: 5 })
      .then((res) => setFeatured(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (featured.length <= 1) return undefined;
    const timer = setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % featured.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [featured.length]);

  const fetchMovies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await movieService.getMovies({
        status: activeTab,
        genre: selectedGenre !== 'all' ? selectedGenre : undefined,
        language: selectedLanguage !== 'all' ? selectedLanguage : undefined,
        city: activeTab === 'now_showing' && city !== 'all' ? city : undefined,
        q: searchQuery.trim() || undefined,
        limit: 8
      });
      setMovies(res.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load movies');
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedGenre, selectedLanguage, city, searchQuery]);

  useEffect(() => {
    fetchMovies();
  }, [fetchMovies]);

  const heroMovie = featured[heroIdx];

  return (
    <MainLayout>
      <div className="space-y-10">
        {/* Hero Featured Carousel */}
        {heroMovie && (
          <section className="relative rounded-3xl overflow-hidden border border-white/10 bg-cinema-900 min-h-[340px] sm:min-h-[410px] flex items-end shadow-2xl">
            {heroMovie.backdrop?.url ? (
              <img
                src={heroMovie.backdrop.url}
                alt={heroMovie.title}
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-r from-cinema-950 via-cinema-950/85 to-cinema-950/30" />
            <div className="absolute inset-0 bg-gradient-to-t from-cinema-950 via-transparent to-transparent" />

            <div className="relative z-10 w-full p-6 sm:p-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-500/15 border border-primary-500/30 text-primary-300 text-xs font-semibold">
                  <Sparkles size={13} />
                  Featured This Week
                </div>

                <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                  {heroMovie.title}
                </h1>

                <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-300">
                  {Number(heroMovie.rating) > 0 && (
                    <span className="inline-flex items-center gap-1 font-bold text-gold-400">
                      <Star size={14} className="fill-gold-400 text-gold-400" />
                      {Number(heroMovie.rating).toFixed(1)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock size={14} className="text-slate-400" />
                    {formatDuration(heroMovie.duration)}
                  </span>
                  <span>•</span>
                  <span>{(heroMovie.genres || []).join(', ')}</span>
                  <span>•</span>
                  <span className="px-2 py-0.5 rounded bg-white/10 text-white text-xs font-semibold">
                    {heroMovie.certificate}
                  </span>
                </div>

                <p className="text-sm sm:text-base text-slate-300 line-clamp-2 max-w-xl">
                  {heroMovie.description}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    size="lg"
                    onClick={() => navigate(`/movies/${heroMovie._id}`)}
                    className="gap-2"
                  >
                    <Ticket size={17} />
                    Book Tickets
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => navigate(`/movies/${heroMovie._id}`)}
                    className="border-white/20 text-white hover:bg-white/10"
                  >
                    View Details
                  </Button>
                </div>
              </div>

              {featured.length > 1 && (
                <div className="flex items-center gap-3 self-end">
                  <button
                    type="button"
                    aria-label="Previous featured movie"
                    onClick={() =>
                      setHeroIdx((prev) => (prev - 1 + featured.length) % featured.length)
                    }
                    className="p-2 rounded-full glass hover:bg-white/10 text-slate-200 transition-colors"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <div className="flex items-center gap-1.5">
                    {featured.map((item, idx) => (
                      <button
                        key={item._id}
                        type="button"
                        aria-label={`Featured slide ${idx + 1}`}
                        onClick={() => setHeroIdx(idx)}
                        className={`h-2 rounded-full transition-all ${
                          idx === heroIdx ? 'w-6 bg-primary-500' : 'w-2 bg-white/30'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="Next featured movie"
                    onClick={() => setHeroIdx((prev) => (prev + 1) % featured.length)}
                    className="p-2 rounded-full glass hover:bg-white/10 text-slate-200 transition-colors"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Filter & Tabs Header */}
        <section className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="inline-flex p-1 rounded-xl bg-cinema-900 border border-white/10 self-start">
              <button
                type="button"
                onClick={() => setActiveTab('now_showing')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'now_showing'
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-600/25'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Now Showing
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('upcoming')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'upcoming'
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-600/25'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Coming Soon
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
              <SearchBar
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onSearch={(val) => navigate(`/movies?q=${encodeURIComponent(val || '')}`)}
                placeholder="Search movies, genres, actors..."
                className="w-full sm:w-72"
              />
              <Link
                to="/movies"
                className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-primary-400 hover:text-primary-300 px-3 py-2"
              >
                Explore All <ArrowRight size={15} />
              </Link>
            </div>
          </div>

          {/* Genre and Language Chips */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedGenre('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 border transition-colors ${
                  selectedGenre === 'all'
                    ? 'bg-primary-500/20 border-primary-500 text-primary-300'
                    : 'bg-cinema-900 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                All Genres
              </button>
              {meta.genres.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSelectedGenre(g)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 border transition-colors ${
                    selectedGenre === g
                      ? 'bg-primary-500/20 border-primary-500 text-primary-300'
                      : 'bg-cinema-900 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            {meta.languages.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedLanguage('all')}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium shrink-0 border transition-colors ${
                    selectedLanguage === 'all'
                      ? 'bg-white/15 border-white/30 text-white'
                      : 'border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  All Languages
                </button>
                {meta.languages.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setSelectedLanguage(lang)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium shrink-0 border transition-colors ${
                      selectedLanguage === lang
                        ? 'bg-white/15 border-white/30 text-white'
                        : 'border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Movies Grid */}
        <section>
          {loading ? (
            <div className="py-20">
              <Loader size="lg" />
            </div>
          ) : movies.length === 0 ? (
            <EmptyState
              icon={Film}
              title="No matching movies found"
              description={
                city !== 'all'
                  ? `No ${activeTab.replace('_', ' ')} titles matched your filters in ${city}. Try clearing filters or switching cities.`
                  : 'Try clearing some filters or search keywords to see available films.'
              }
              actionText="Reset Filters"
              onAction={() => {
                setSelectedGenre('all');
                setSelectedLanguage('all');
                setSearchQuery('');
              }}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {movies.map((movie) => (
                <MovieCard key={movie._id} movie={movie} />
              ))}
            </div>
          )}
        </section>
      </div>
    </MainLayout>
  );
};

export default Home;
