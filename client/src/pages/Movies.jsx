import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Film } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import movieService from '../services/movieService';
import MainLayout from '../layouts/MainLayout';
import MovieCard from '../components/MovieCard';
import SearchBar from '../components/SearchBar';
import Select from '../components/Select';
import Pagination from '../components/Pagination';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';

const Movies = () => {
  const { city } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [genre, setGenre] = useState(searchParams.get('genre') || 'all');
  const [language, setLanguage] = useState(searchParams.get('language') || 'all');
  const [status, setStatus] = useState(searchParams.get('status') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'releaseDate');
  const [page, setPage] = useState(Number(searchParams.get('page') || 1));

  const [meta, setMeta] = useState({ genres: [], languages: [] });
  const [movies, setMovies] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    movieService
      .getFilterMeta()
      .then((res) => setMeta(res.data || { genres: [], languages: [] }))
      .catch(() => {});
  }, []);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await movieService.getMovies({
        q: q.trim() || undefined,
        genre: genre !== 'all' ? genre : undefined,
        language: language !== 'all' ? language : undefined,
        status: status !== 'all' ? status : undefined,
        city: city !== 'all' && status !== 'upcoming' ? city : undefined,
        sort,
        page,
        limit: 8
      });
      setMovies(res.data || []);
      setPagination(res.pagination || { page: 1, total: 0, pages: 1 });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to load movie catalog');
    } finally {
      setLoading(false);
    }
  }, [q, genre, language, status, city, sort, page]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const updateFilter = (setter, key, val) => {
    setter(val);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (val && val !== 'all') next.set(key, val);
    else next.delete(key);
    next.delete('page');
    setSearchParams(next, { replace: true });
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">Browse Movies</h1>
            <p className="text-sm text-slate-400 mt-1">
              Discover cinema releases {city !== 'all' ? `playing in ${city}` : 'across all cities'}
            </p>
          </div>
          <p className="text-xs text-slate-400">
            Showing <span className="font-semibold text-white">{movies.length}</span> of{' '}
            <span className="font-semibold text-white">{pagination.total}</span> titles
          </p>
        </div>

        <div className="glass rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <SearchBar
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, cast, director..."
            />
          </div>

          <Select
            aria-label="Filter by genre"
            value={genre}
            placeholder="All Genres"
            onChange={(e) => updateFilter(setGenre, 'genre', e.target.value || 'all')}
            options={[
              { value: 'all', label: 'All Genres' },
              ...meta.genres.map((g) => ({ value: g, label: g }))
            ]}
          />

          <Select
            aria-label="Filter by language"
            value={language}
            placeholder="All Languages"
            onChange={(e) => updateFilter(setLanguage, 'language', e.target.value || 'all')}
            options={[
              { value: 'all', label: 'All Languages' },
              ...meta.languages.map((l) => ({ value: l, label: l }))
            ]}
          />

          <div className="grid grid-cols-2 gap-2">
            <Select
              aria-label="Filter by status"
              value={status}
              placeholder="All"
              onChange={(e) => updateFilter(setStatus, 'status', e.target.value || 'all')}
              options={[
                { value: 'all', label: 'All Status' },
                { value: 'now_showing', label: 'Now Showing' },
                { value: 'upcoming', label: 'Coming Soon' }
              ]}
            />
            <Select
              aria-label="Sort movies"
              value={sort}
              placeholder="Sort"
              onChange={(e) => updateFilter(setSort, 'sort', e.target.value || 'releaseDate')}
              options={[
                { value: 'releaseDate', label: 'Newest' },
                { value: 'rating', label: 'Top Rated' },
                { value: 'title', label: 'Title A–Z' }
              ]}
            />
          </div>
        </div>

        {loading ? (
          <div className="py-20">
            <Loader size="lg" />
          </div>
        ) : movies.length === 0 ? (
          <EmptyState
            icon={Film}
            title="No movies match these filters"
            description="Reset your search or adjust genre, language, or city selection."
            actionText="Clear Filters"
            onAction={() => {
              setQ('');
              setGenre('all');
              setLanguage('all');
              setStatus('all');
              setSort('releaseDate');
              setPage(1);
              setSearchParams({}, { replace: true });
            }}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {movies.map((m) => (
                <MovieCard key={m._id} movie={m} />
              ))}
            </div>

            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.pages}
              onPageChange={(nextPage) => setPage(nextPage)}
              className="glass rounded-xl mt-6"
            />
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default Movies;
