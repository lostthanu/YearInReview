import React, { useEffect } from 'react';
import { X, Star, Clock, Calendar, ExternalLink, Film, Tv, Sparkles, User } from 'lucide-react';
import { formatDate, formatDelta, formatRuntime, posterGradient, typeLabel } from '../utils/format.js';

export default function DetailModal({ item, onClose }) {
  useEffect(() => {
    if (!item) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [item, onClose]);

  if (!item) return null;

  const displayTitle = item.type === 'episode' && item.episodeTitle ? item.episodeTitle : item.title;
  const heroBg = item.backdropUrl || item.stillUrl || item.posterUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-2xl rounded-3xl overflow-hidden glass-card border border-white/15 shadow-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top banner */}
        <div
          className="relative h-44 sm:h-52 shrink-0 overflow-hidden"
          style={{ background: posterGradient(item.showTitle || item.title) }}
        >
          {heroBg && (
            <img
              src={heroBg}
              alt={item.title}
              className="w-full h-full object-cover opacity-75"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-obsidian-900 via-obsidian-900/55 to-black/25" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 p-2 rounded-full bg-black/50 hover:bg-black/75 text-white border border-white/15 backdrop-blur-md transition"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cinemaViolet-500/35 border border-cinemaViolet-400/40 text-[11px] font-semibold text-violet-100">
                  {item.type === 'episode' ? <Tv className="w-3 h-3" /> : <Film className="w-3 h-3" />}
                  {typeLabel(item.type)}
                </span>
                {item.episodeCode && (
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] font-mono text-zinc-200">
                    {item.episodeCode}
                  </span>
                )}
                {item.isAnime && (
                  <span className="px-2 py-0.5 rounded-full bg-cinemaViolet-500/35 border border-violet-300/40 text-[10px] font-bold uppercase tracking-wider text-violet-100">
                    Anime
                  </span>
                )}
                {item.isTamil && (
                  <span className="px-2 py-0.5 rounded-full bg-cinemaOrange-500/35 border border-orange-300/40 text-[10px] font-bold uppercase tracking-wider text-orange-100">
                    Tamil
                  </span>
                )}
                {item.year && (
                  <span className="text-xs font-medium text-zinc-300">{item.year}</span>
                )}
              </div>
              {item.type === 'episode' && item.showTitle && (
                <div className="text-xs font-semibold uppercase tracking-widest text-orange-300 truncate">
                  {item.showTitle}
                </div>
              )}
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white leading-tight">
                {displayTitle}
              </h2>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 bg-obsidian-900 overflow-y-auto space-y-5">
          {/* Scores row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl p-3.5 bg-white/[0.04] border border-cinemaViolet-500/30">
              <div className="text-xs text-zinc-400 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-cinemaViolet-400" />
                Your Rating
              </div>
              <div className="text-2xl font-extrabold text-white mt-1 tabular-nums">
                {item.yourRating ? `${item.yourRating}/10` : 'Unrated'}
              </div>
            </div>
            <div className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10">
              <div className="text-xs text-zinc-400 flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                IMDb Avg
              </div>
              <div className="text-2xl font-extrabold text-amber-200 mt-1 tabular-nums">
                {item.imdbRating != null ? item.imdbRating.toFixed(1) : '—'}
              </div>
            </div>
            <div className="rounded-2xl p-3.5 bg-white/[0.04] border border-cinemaOrange-500/30">
              <div className="text-xs text-zinc-400">Your Diff</div>
              <div
                className={`text-2xl font-extrabold mt-1 tabular-nums ${
                  item.delta > 0
                    ? 'text-cinemaViolet-300'
                    : item.delta < 0
                    ? 'text-cinemaOrange-300'
                    : 'text-zinc-200'
                }`}
              >
                {formatDelta(item.delta)}
              </div>
            </div>
          </div>

          {/* Metadata pills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2.5 text-zinc-300">
              <Calendar className="w-4 h-4 text-cinemaViolet-400 shrink-0" />
              <span className="text-zinc-400">{item.lastWatchedAt ? 'Watched:' : 'Logged:'}</span>
              <span className="font-medium text-white">
                {formatDate((item.lastWatchedAt || item.date || '').slice(0, 10))}
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-zinc-300">
              <Clock className="w-4 h-4 text-cinemaOrange-400 shrink-0" />
              <span className="text-zinc-400">Runtime:</span>
              <span className="font-medium text-white">{formatRuntime(item.runtimeMins)}</span>
            </div>
            {item.releaseDate && (
              <div className="flex items-center gap-2.5 text-zinc-300">
                <Film className="w-4 h-4 text-cinemaViolet-400 shrink-0" />
                <span className="text-zinc-400">Released:</span>
                <span className="font-medium text-white">{formatDate(item.releaseDate)}</span>
              </div>
            )}
            {item.numVotes > 0 && (
              <div className="flex items-center gap-2.5 text-zinc-300">
                <Star className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="text-zinc-400">IMDb Votes:</span>
                <span className="font-medium text-white tabular-nums">
                  {item.numVotes.toLocaleString('en-US')}
                </span>
              </div>
            )}
          </div>

          {item.directors?.length > 0 && (
            <div className="flex items-start gap-2.5 text-sm text-zinc-300">
              <User className="w-4 h-4 text-cinemaOrange-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-zinc-400">Director{item.directors.length > 1 ? 's' : ''}: </span>
                <span className="text-white font-medium">{item.directors.join(', ')}</span>
              </div>
            </div>
          )}

          {item.genres?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.genres.map((g) => (
                <span
                  key={g}
                  className="px-2.5 py-1 rounded-full text-xs font-medium bg-white/5 border border-white/10 text-zinc-200"
                >
                  {g}
                </span>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>Sources:</span>
              {item.source?.map((s) => (
                <span
                  key={s}
                  className="uppercase tracking-wider px-2 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-200 font-semibold"
                >
                  {s}
                </span>
              ))}
            </div>
            {item.imdbUrl && (
              <a
                href={item.imdbUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-gradient-vo text-white hover:opacity-90 transition shadow-glowViolet"
              >
                Open on IMDb
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
