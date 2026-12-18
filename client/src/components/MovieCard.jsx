import React from 'react';
import { Link } from 'react-router-dom';
import { Star, Clock, Ticket } from 'lucide-react';
import { formatDuration } from '../utils/format';

const MovieCard = ({ movie }) => {
  const posterUrl = movie?.poster?.url;

  return (
    <Link
      to={`/movies/${movie._id}`}
      className="group glass rounded-2xl overflow-hidden flex flex-col border border-white/10 hover:border-primary-500/50 transition-all duration-300 hover:-translate-y-1 shadow-lg hover:shadow-primary-600/15"
    >
      <div className="relative aspect-[2/3] bg-slate-900 overflow-hidden">
        {posterUrl ? (
          <img
            src={posterUrl}
            alt={movie.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-cinema-950 text-slate-500 text-sm font-semibold px-4 text-center">
            {movie.title}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-cinema-950 via-transparent to-black/30" />

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-black/70 text-slate-100 border border-white/15 backdrop-blur-sm">
            {movie.certificate || 'UA'}
          </span>
          {movie.status === 'upcoming' && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-primary-600/90 text-white">
              Coming Soon
            </span>
          )}
        </div>

        {Number(movie.rating) > 0 && (
          <div className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/75 border border-gold-500/30 backdrop-blur-sm">
            <Star size={13} className="text-gold-400 fill-gold-400" />
            <span className="text-xs font-bold text-gold-400">{Number(movie.rating).toFixed(1)}</span>
          </div>
        )}

        {movie.upcomingShowsCount > 0 && (
          <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primary-600/90 text-white text-[11px] font-semibold">
            <Ticket size={12} />
            {movie.upcomingShowsCount} shows
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white group-hover:text-primary-300 transition-colors line-clamp-1">
            {movie.title}
          </h3>
          <p className="text-xs text-slate-400 mt-1 line-clamp-1">
            {(movie.genres || []).join(', ')}
          </p>
        </div>
        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-white/5">
          <span className="truncate max-w-[65%]">{(movie.languages || []).join(' · ')}</span>
          <span className="inline-flex items-center gap-1 shrink-0 text-slate-300">
            <Clock size={12} className="text-slate-400" />
            {formatDuration(movie.duration)}
          </span>
        </div>
      </div>
    </Link>
  );
};

export default MovieCard;
