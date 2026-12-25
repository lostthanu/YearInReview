import React, { useEffect, useMemo, useState } from 'react';
import {
  Tv,
  Star,
  Clock,
  Sparkles,
  Grid,
  List,
  Search,
  ExternalLink,
  X,
  Calendar,
  Award,
  Flame,
} from 'lucide-react';
import { formatDate, formatDelta, formatRuntime, formatShortDate, posterGradient } from '../utils/format.js';

function ShowDetailModal({ show, year, onClose }) {
  useEffect(() => {
    if (!show) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [show, onClose]);

  if (!show) return null;

  const heroBg = show.backdropUrl || show.posterUrl;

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
        {/* Top Banner */}
        <div
          className="relative h-44 sm:h-52 shrink-0 overflow-hidden"
          style={{ background: posterGradient(show.showTitle) }}
        >
          {heroBg && (
            <img src={heroBg} alt={show.showTitle} className="w-full h-full object-cover opacity-75" />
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

          <div className="absolute bottom-4 left-5 right-5">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cinemaViolet-500/35 border border-cinemaViolet-400/40 text-[11px] font-semibold text-violet-100">
                <Tv className="w-3 h-3" />
                TV Series
              </span>
              {show.isAnime && (
                <span className="px-2 py-0.5 rounded-full bg-[#F472B6]/25 border border-[#F472B6]/50 text-[10px] font-bold uppercase tracking-wider text-pink-200">
                  Anime
                </span>
              )}
              {show.isTamil && (
                <span className="px-2 py-0.5 rounded-full bg-[#F59E0B]/25 border border-[#F59E0B]/50 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  Tamil
                </span>
              )}
              {show.year && <span className="text-xs font-medium text-zinc-300">{show.year}</span>}
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-white leading-tight">
              {show.showTitle}
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 bg-obsidian-900 overflow-y-auto space-y-5">
          {/* Scores grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl p-3 bg-white/[0.04] border border-cinemaViolet-500/35">
              <div className="text-[11px] text-zinc-400">Overall Rating</div>
              <div className="text-2xl font-extrabold text-white mt-0.5 tabular-nums">
                {show.overallRating != null ? `${show.overallRating}/10` : 'Unrated'}
              </div>
              {show.imdbShowRating != null && (
                <div className="text-[11px] text-amber-300 mt-0.5 tabular-nums">
                  IMDb {show.imdbShowRating.toFixed(1)}
                </div>
              )}
            </div>
            <div className="rounded-2xl p-3 bg-white/[0.04] border border-cinemaOrange-500/35">
              <div className="text-[11px] text-zinc-400">{year} Ep Avg</div>
              <div className="text-2xl font-extrabold text-orange-300 mt-0.5 tabular-nums">
                {show.avgEpisodeRating != null ? show.avgEpisodeRating.toFixed(2) : '—'}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                {show.ratedEpisodeCount} rated ep{show.ratedEpisodeCount === 1 ? '' : 's'}
              </div>
            </div>
            <div className="rounded-2xl p-3 bg-white/[0.04] border border-white/10">
              <div className="text-[11px] text-zinc-400">{year} Watched</div>
              <div className="text-2xl font-extrabold text-white mt-0.5 tabular-nums">
                {show.episodeCount}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">episodes</div>
            </div>
            <div className="rounded-2xl p-3 bg-white/[0.04] border border-white/10">
              <div className="text-[11px] text-zinc-400">{year} Time</div>
              <div className="text-2xl font-extrabold text-white mt-0.5 tabular-nums">
                {formatRuntime(show.minutes)}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">{show.hours}h total</div>
            </div>
          </div>

          {show.genres?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {show.genres.map((g) => (
                <span
                  key={g}
                  className="px-2.5 py-1 rounded-full text-xs font-medium bg-white/5 border border-white/10 text-zinc-200"
                >
                  {g}
                </span>
              ))}
            </div>
          )}

          {/* Episodes watched this year */}
          {show.episodes?.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="uppercase tracking-wider font-semibold text-zinc-400">
                  {year} Episodes ({show.episodes.length})
                </span>
                {show.firstWatchedDate && (
                  <span className="text-zinc-500">
                    {formatShortDate(show.firstWatchedDate)} – {formatShortDate(show.lastWatchedDate)}
                  </span>
                )}
              </div>
              <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden max-h-64 overflow-y-auto">
                {show.episodes.map((ep) => (
                  <div
                    key={ep.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {ep.episodeCode && (
                          <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white/[0.07] text-violet-200 shrink-0">
                            {ep.episodeCode}
                          </span>
                        )}
                        {ep.imdbUrl ? (
                          <a
                            href={ep.imdbUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-zinc-100 hover:text-orange-300 transition truncate inline-flex items-center gap-1"
                          >
                            <span className="truncate">{ep.title}</span>
                            <ExternalLink className="w-2.5 h-2.5 opacity-50 shrink-0" />
                          </a>
                        ) : (
                          <span className="font-medium text-zinc-100 truncate">{ep.title}</span>
                        )}
                      </div>
                      {ep.date && (
                        <div className="text-[11px] text-zinc-500 mt-0.5">{formatDate(ep.date)}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      {ep.imdbRating != null && (
                        <span className="text-amber-300/90 inline-flex items-center gap-0.5">
                          <Star className="w-3 h-3 fill-amber-300" />
                          {ep.imdbRating.toFixed(1)}
                        </span>
                      )}
                      {ep.yourRating ? (
                        <span className="px-2 py-0.5 rounded-full font-bold bg-cinemaViolet-500/25 text-violet-100 border border-cinemaViolet-400/35">
                          {ep.yourRating}/10
                        </span>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
            <span className="text-xs text-zinc-400">
              {show.overallRatedDate ? `Overall rating logged on ${formatDate(show.overallRatedDate)}` : 'No overall series rating on IMDb yet'}
            </span>
            {show.imdbUrl && (
              <a
                href={show.imdbUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-gradient-vo text-white hover:opacity-90 transition shadow-glowViolet"
              >
                Open Series on IMDb
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TvShowsView({ year, shows = [] }) {
  const [sortBy, setSortBy] = useState('overall_desc');
  const [filterCat, setFilterCat] = useState('all'); // 'all' | 'rated' | 'anime' | 'tamil'
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [selectedShow, setSelectedShow] = useState(null);

  const summaryStats = useMemo(() => {
    const rated = shows.filter((s) => s.overallRating != null);
    const totalEps = shows.reduce((sum, s) => sum + (s.episodeCount || 0), 0);
    const totalMins = shows.reduce((sum, s) => sum + (s.minutes || 0), 0);
    const avgOverall = rated.length
      ? (rated.reduce((sum, s) => sum + s.overallRating, 0) / rated.length).toFixed(2)
      : '—';
    const ninePlus = rated.filter((s) => s.overallRating >= 9).length;
    return {
      totalShows: shows.length,
      ratedShows: rated.length,
      totalEps,
      totalHours: (totalMins / 60).toFixed(1),
      avgOverall,
      ninePlus,
    };
  }, [shows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shows
      .filter((s) => {
        if (filterCat === 'rated' && s.overallRating == null) return false;
        if (filterCat === 'anime' && !s.isAnime) return false;
        if (filterCat === 'tamil' && !s.isTamil) return false;
        if (q) {
          const hay = [s.showTitle, ...(s.genres || [])].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'ep_avg_desc':
            return (
              (b.avgEpisodeRating ?? -1) - (a.avgEpisodeRating ?? -1) ||
              (b.overallRating ?? -1) - (a.overallRating ?? -1) ||
              b.episodeCount - a.episodeCount
            );
          case 'episodes_desc':
            return b.episodeCount - a.episodeCount || (b.overallRating ?? -1) - (a.overallRating ?? -1);
          case 'hours_desc':
            return b.minutes - a.minutes || (b.overallRating ?? -1) - (a.overallRating ?? -1);
          case 'imdb_desc':
            return (
              (b.imdbShowRating ?? b.avgImdb ?? -1) - (a.imdbShowRating ?? a.avgImdb ?? -1) ||
              (b.overallRating ?? -1) - (a.overallRating ?? -1)
            );
          case 'overall_asc':
            return (
              (a.overallRating ?? 99) - (b.overallRating ?? 99) ||
              (a.avgEpisodeRating ?? 99) - (b.avgEpisodeRating ?? 99)
            );
          case 'overall_desc':
          default:
            return (
              (b.overallRating ?? -1) - (a.overallRating ?? -1) ||
              (b.avgEpisodeRating ?? -1) - (a.avgEpisodeRating ?? -1) ||
              (b.imdbShowRating ?? b.avgImdb ?? -1) - (a.imdbShowRating ?? a.avgImdb ?? -1) ||
              b.episodeCount - a.episodeCount
            );
        }
      });
  }, [shows, sortBy, filterCat, query]);

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 p-6 sm:p-8 bg-obsidian-900/70 backdrop-blur-xl">
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-cinemaViolet-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-cinemaOrange-500/20 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-xs font-semibold text-violet-200">
              <Tv className="w-3.5 h-3.5 text-cinemaViolet-400" />
              {year} TV Shows Leaderboard
            </span>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl text-white">
              All <span className="text-gradient-vo">{summaryStats.totalShows} TV Shows</span> Watched
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Every TV series you watched in {year}, ordered by your overall IMDb series rating — click any show to inspect all your {year} episodes and ratings.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0 w-full sm:w-auto">
            <div className="glass-card rounded-2xl p-3.5 min-w-[135px]">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">Overall Avg</div>
              <div className="font-display font-extrabold text-2xl text-gradient-vo tabular-nums mt-0.5">
                {summaryStats.avgOverall}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">
                {summaryStats.ratedShows}/{summaryStats.totalShows} rated
              </div>
            </div>
            <div className="glass-card rounded-2xl p-3.5 min-w-[135px]">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">9–10 Shows</div>
              <div className="font-display font-extrabold text-2xl text-orange-300 tabular-nums mt-0.5">
                {summaryStats.ninePlus}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">top-tier series</div>
            </div>
            <div className="glass-card rounded-2xl p-3.5 min-w-[135px]">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">Episodes</div>
              <div className="font-display font-extrabold text-2xl text-white tabular-nums mt-0.5">
                {summaryStats.totalEps}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">watched in {year}</div>
            </div>
            <div className="glass-card rounded-2xl p-3.5 min-w-[135px]">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">TV Runtime</div>
              <div className="font-display font-extrabold text-2xl text-white tabular-nums mt-0.5">
                {summaryStats.totalHours}h
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">across {summaryStats.totalShows} shows</div>
            </div>
          </div>
        </div>
      </section>

      {/* Controls Bar */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search TV shows or genres..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-cinemaViolet-400/60"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Poster grid view"
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'grid' ? 'bg-cinemaViolet-600 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Leaderboard table view"
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'list' ? 'bg-cinemaViolet-600 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {[
            { id: 'all', label: `All (${shows.length})` },
            { id: 'rated', label: `Rated (${summaryStats.ratedShows})` },
            { id: 'anime', label: 'Anime' },
            { id: 'tamil', label: 'Tamil' },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilterCat(btn.id)}
              className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                filterCat === btn.id
                  ? 'bg-cinemaViolet-600/80 border-cinemaViolet-400/60 text-white'
                  : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          ))}

          <div className="ml-auto flex items-center gap-2">
            <span className="text-zinc-400 hidden sm:inline">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-obsidian-850 border border-white/10 text-zinc-200 focus:outline-none focus:border-cinemaOrange-400"
            >
              <option value="overall_desc">Overall Rating (High → Low)</option>
              <option value="overall_asc">Overall Rating (Low → High)</option>
              <option value="ep_avg_desc">{year} Episode Avg</option>
              <option value="episodes_desc">Most Episodes Watched</option>
              <option value="hours_desc">Most Hours Watched</option>
              <option value="imdb_desc">Highest IMDb Score</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results: Poster Grid or Ranked Leaderboard Table */}
      {filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-zinc-400">
          No TV shows match your current filter.
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filtered.map((show, idx) => (
            <button
              key={show.id}
              type="button"
              onClick={() => setSelectedShow(show)}
              className="group text-left glass-card glass-card-hover rounded-2xl overflow-hidden flex flex-col w-full h-full focus:outline-none focus:ring-2 focus:ring-cinemaViolet-500/70"
            >
              <div
                className="relative w-full aspect-[2/3] overflow-hidden"
                style={{ background: posterGradient(show.showTitle) }}
              >
                {show.posterUrl ? (
                  <img
                    src={show.posterUrl}
                    alt={show.showTitle}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full p-3.5 flex flex-col justify-end">
                    <div className="font-display font-bold text-white text-base leading-tight">
                      {show.showTitle}
                    </div>
                  </div>
                )}

                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

                {/* Rank badge */}
                <div className="absolute top-2.5 left-2.5 min-w-[28px] h-7 px-2 rounded-full bg-obsidian-950/80 border border-white/15 flex items-center justify-center text-xs font-bold text-white backdrop-blur-md">
                  #{idx + 1}
                </div>

                {/* Overall series rating badge */}
                {show.overallRating != null ? (
                  <div
                    className={`absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-1 rounded-full text-xs font-extrabold backdrop-blur-md border ${
                      show.overallRating >= 9
                        ? 'bg-gradient-vo text-white border-orange-300/60 shadow-glowOrange'
                        : show.overallRating <= 5
                        ? 'bg-orange-950/90 text-orange-200 border-orange-500/60'
                        : 'bg-obsidian-950/85 text-white border-cinemaViolet-400/50'
                    }`}
                  >
                    {show.overallRating >= 9 && <Sparkles className="w-3 h-3" />}
                    <span>{show.overallRating}</span>
                    <span className="text-[10px] opacity-75">/10</span>
                  </div>
                ) : (
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-black/70 text-zinc-300 border border-white/15 backdrop-blur-md">
                    Unrated
                  </div>
                )}

                {/* Bottom info pills */}
                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 text-[11px] font-medium">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 text-violet-200 backdrop-blur-sm tabular-nums">
                    <Flame className="w-3 h-3 text-cinemaOrange-400" />
                    {show.episodeCount} ep{show.episodeCount === 1 ? '' : 's'}
                  </span>
                  {show.imdbShowRating != null && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 text-amber-300 backdrop-blur-sm tabular-nums">
                      <Star className="w-3 h-3 fill-amber-300" />
                      {show.imdbShowRating.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3.5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="font-semibold text-sm text-zinc-100 group-hover:text-orange-300 transition-colors truncate">
                    {show.showTitle}
                  </div>
                  <div className="text-xs text-zinc-400 truncate mt-0.5">
                    {formatRuntime(show.minutes)}
                    {show.genres?.length ? ` · ${show.genres[0]}` : ''}
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-white/[0.08] flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-zinc-400">
                    {year} Avg:{' '}
                    <strong className="text-zinc-200">
                      {show.avgEpisodeRating != null ? show.avgEpisodeRating.toFixed(2) : '—'}
                    </strong>
                  </span>
                  {show.overallDelta != null && (
                    <span
                      className={`font-bold ${
                        show.overallDelta > 0
                          ? 'text-cinemaViolet-300'
                          : show.overallDelta < 0
                          ? 'text-cinemaOrange-300'
                          : 'text-zinc-400'
                      }`}
                    >
                      {formatDelta(show.overallDelta)}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.04] text-[11px] uppercase tracking-wider text-zinc-400 border-b border-white/10">
                <tr>
                  <th className="py-3 px-4 w-12">#</th>
                  <th className="py-3 px-3">TV Show</th>
                  <th className="py-3 px-3">Overall</th>
                  <th className="py-3 px-3">IMDb</th>
                  <th className="py-3 px-3">{year} Ep Avg</th>
                  <th className="py-3 px-3">Episodes</th>
                  <th className="py-3 px-4 hidden md:table-cell">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((show, idx) => (
                  <tr
                    key={show.id}
                    onClick={() => setSelectedShow(show)}
                    className="hover:bg-cinemaViolet-500/10 cursor-pointer transition"
                  >
                    <td className="py-3 px-4 font-bold text-zinc-400 tabular-nums">#{idx + 1}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        {show.posterUrl ? (
                          <img
                            src={show.posterUrl}
                            alt={show.showTitle}
                            className="w-9 h-12 rounded-md object-cover shrink-0 border border-white/10"
                          />
                        ) : (
                          <div
                            className="w-9 h-12 rounded-md shrink-0"
                            style={{ background: posterGradient(show.showTitle) }}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate flex items-center gap-1.5">
                            <span>{show.showTitle}</span>
                            {show.isAnime && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F472B6]/20 text-pink-200 font-bold">
                                ANIME
                              </span>
                            )}
                            {show.isTamil && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F59E0B]/20 text-amber-200 font-bold">
                                TAMIL
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-400 truncate">
                            {show.genres?.slice(0, 3).join(' · ')}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-extrabold tabular-nums">
                      {show.overallRating != null ? (
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs border ${
                            show.overallRating >= 9
                              ? 'bg-gradient-vo text-white border-orange-300/50'
                              : 'bg-cinemaViolet-500/20 text-violet-100 border-cinemaViolet-400/35'
                          }`}
                        >
                          {show.overallRating}/10
                        </span>
                      ) : (
                        <span className="text-zinc-500 text-xs">Unrated</span>
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-amber-300">
                      {show.imdbShowRating != null ? (
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3 h-3 fill-amber-300" />
                          {show.imdbShowRating.toFixed(1)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-zinc-200 font-semibold">
                      {show.avgEpisodeRating != null ? (
                        <>
                          {show.avgEpisodeRating.toFixed(2)}{' '}
                          <span className="text-[11px] font-normal text-zinc-500">
                            ({show.ratedEpisodeCount})
                          </span>
                        </>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-white font-semibold">
                      {show.episodeCount}
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-zinc-400 whitespace-nowrap">
                      {formatRuntime(show.minutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ShowDetailModal show={selectedShow} year={year} onClose={() => setSelectedShow(null)} />
    </div>
  );
}
