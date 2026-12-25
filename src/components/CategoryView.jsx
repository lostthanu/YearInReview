import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ScatterChart,
  Scatter,
  ReferenceLine,
  ZAxis,
} from 'recharts';
import {
  Sparkles,
  Film,
  Tv,
  Clock,
  Star,
  Award,
  TrendingDown,
  ThumbsUp,
  ThumbsDown,
  User,
  BarChart3,
  Compass,
  Calendar,
  Layers,
  Clapperboard,
} from 'lucide-react';
import PosterCard from './PosterCard.jsx';
import { formatRuntime } from '../utils/format.js';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const TOOLTIP_STYLE = {
  backgroundColor: '#120f24',
  border: '1px solid rgba(168, 85, 247, 0.35)',
  borderRadius: '14px',
  boxShadow: '0 16px 36px rgba(0, 0, 0, 0.55)',
  padding: '10px 14px',
  fontSize: '12px',
  color: '#f4f4f8',
};

function round(num, digits = 2) {
  if (!Number.isFinite(num)) return 0;
  const f = 10 ** digits;
  return Math.round(num * f) / f;
}

export default function CategoryView({ mode, year, items, tmdbEnabled, onSelectItem }) {
  const isAnime = mode === 'anime';
  const [catalogFilter, setCatalogFilter] = useState('all'); // 'all' | 'movie' | 'episode' | 'show'
  const [catalogSort, setCatalogSort] = useState('rating_desc');

  const stats = useMemo(() => {
    const subset = items.filter((i) => (isAnime ? i.isAnime : i.isTamil));
    const rated = subset.filter((i) => i.yourRating != null && i.yourRating > 0);
    const movies = subset.filter((i) => i.type === 'movie' || i.type === 'tv_movie');
    const episodes = subset.filter((i) => i.type === 'episode');
    const series = subset.filter((i) => i.type === 'show' || i.type === 'miniseries');

    const totalMinutes = subset.reduce(
      (s, i) => s + (i.runtimeMins || 0) * Math.max(1, i.traktWatchedCount || 1),
      0
    );
    const avgYour = rated.length ? round(rated.reduce((s, i) => s + i.yourRating, 0) / rated.length, 2) : 0;
    const withImdb = rated.filter((i) => i.imdbRating != null);
    const avgImdb = withImdb.length
      ? round(withImdb.reduce((s, i) => s + i.imdbRating, 0) / withImdb.length, 2)
      : 0;
    const avgDelta = withImdb.length ? round(avgYour - avgImdb, 2) : 0;

    const monthly = MONTH_LABELS.map((label, idx) => {
      const m = idx + 1;
      const mItems = subset.filter((i) => i.month === m);
      return { label, count: mItems.length };
    });
    const peakMonth = monthly.reduce((best, m) => (m.count > best.count ? m : best), monthly[0]);

    const ratingDist = Array.from({ length: 10 }, (_, idx) => {
      const score = idx + 1;
      return {
        score,
        count: rated.filter((i) => i.yourRating === score).length,
      };
    });

    // Top genres
    const gMap = new Map();
    for (const item of subset) {
      for (const g of item.genres || []) {
        const e = gMap.get(g) || { genre: g, count: 0, ratingSum: 0, ratedCount: 0 };
        e.count++;
        if (item.yourRating) {
          e.ratedCount++;
          e.ratingSum += item.yourRating;
        }
        gMap.set(g, e);
      }
    }
    const genres = [...gMap.values()]
      .map((g) => ({
        genre: g.genre,
        count: g.count,
        avgRating: g.ratedCount ? round(g.ratingSum / g.ratedCount, 2) : null,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Show rollups (especially useful for Anime episodes & Tamil series)
    const sMap = new Map();
    for (const ep of episodes) {
      const key = ep.showTitle || ep.title;
      const e = sMap.get(key) || {
        showTitle: key,
        episodes: 0,
        minutes: 0,
        ratingSum: 0,
        ratedCount: 0,
        imdbSum: 0,
        imdbCount: 0,
        bestEpisode: null,
        posterUrl: ep.posterUrl,
      };
      e.episodes++;
      e.minutes += ep.runtimeMins || 0;
      if (!e.posterUrl && ep.posterUrl) e.posterUrl = ep.posterUrl;
      if (ep.yourRating) {
        e.ratedCount++;
        e.ratingSum += ep.yourRating;
        if (
          !e.bestEpisode ||
          ep.yourRating > e.bestEpisode.yourRating ||
          (ep.yourRating === e.bestEpisode.yourRating &&
            (ep.imdbRating || 0) > (e.bestEpisode.imdbRating || 0))
        ) {
          e.bestEpisode = {
            title: ep.episodeTitle || ep.title,
            yourRating: ep.yourRating,
            imdbRating: ep.imdbRating,
          };
        }
      }
      if (ep.imdbRating != null) {
        e.imdbCount++;
        e.imdbSum += ep.imdbRating;
      }
      sMap.set(key, e);
    }
    const topShows = [...sMap.values()]
      .map((s) => ({
        ...s,
        avgRating: s.ratedCount ? round(s.ratingSum / s.ratedCount, 2) : null,
        avgImdb: s.imdbCount ? round(s.imdbSum / s.imdbCount, 2) : null,
      }))
      .sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0) || b.episodes - a.episodes);

    // Directors (especially insightful for Tamil movies)
    const dMap = new Map();
    for (const item of movies) {
      for (const d of item.directors || []) {
        const e = dMap.get(d) || { name: d, count: 0, ratingSum: 0, ratedCount: 0, titles: [] };
        e.count++;
        e.titles.push(item.title);
        if (item.yourRating) {
          e.ratedCount++;
          e.ratingSum += item.yourRating;
        }
        dMap.set(d, e);
      }
    }
    const topDirectors = [...dMap.values()]
      .map((d) => ({
        ...d,
        avgRating: d.ratedCount ? round(d.ratingSum / d.ratedCount, 2) : null,
      }))
      .sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0) || b.count - a.count)
      .slice(0, 8);

    // Longest & shortest movies (fun stat for Tamil!)
    const moviesWithRuntime = movies.filter((m) => m.runtimeMins > 0);
    const longestMovie = moviesWithRuntime.length
      ? moviesWithRuntime.reduce((a, b) => (b.runtimeMins > a.runtimeMins ? b : a))
      : null;
    const shortestMovie = moviesWithRuntime.length
      ? moviesWithRuntime.reduce((a, b) => (b.runtimeMins < a.runtimeMins ? b : a))
      : null;
    const avgMovieRuntime = moviesWithRuntime.length
      ? Math.round(moviesWithRuntime.reduce((s, m) => s + m.runtimeMins, 0) / moviesWithRuntime.length)
      : 0;

    // Release year split
    const currentYearCount = subset.filter((i) => i.year === year).length;
    const olderCount = subset.length - currentYearCount;

    const byDesc = (a, b) =>
      (b.yourRating || 0) - (a.yourRating || 0) || (b.imdbRating || 0) - (a.imdbRating || 0);
    const byAsc = (a, b) =>
      (a.yourRating || 99) - (b.yourRating || 99) || (a.imdbRating || 99) - (b.imdbRating || 99);

    const highest = [...rated].sort(byDesc).slice(0, 10);
    const lowest = [...rated].sort(byAsc).slice(0, 10);
    const gems = [...rated]
      .filter((i) => i.delta != null && i.delta > 0)
      .sort((a, b) => b.delta - a.delta)
      .slice(0, 5);
    const hotTakes = [...rated]
      .filter((i) => i.delta != null && i.delta < 0)
      .sort((a, b) => a.delta - b.delta)
      .slice(0, 5);

    const scatter = rated.filter((i) => i.imdbRating != null);

    return {
      subset,
      rated,
      movies,
      episodes,
      series,
      totalMinutes,
      totalHours: round(totalMinutes / 60, 1),
      avgYour,
      avgImdb,
      avgDelta,
      monthly,
      peakMonth,
      ratingDist,
      genres,
      topShows,
      topDirectors,
      longestMovie,
      shortestMovie,
      avgMovieRuntime,
      currentYearCount,
      olderCount,
      highest,
      lowest,
      gems,
      hotTakes,
      scatter,
      eightPlus: rated.filter((i) => i.yourRating >= 8).length,
      ninePlus: rated.filter((i) => i.yourRating >= 9).length,
    };
  }, [items, isAnime, year]);

  const filteredCatalog = useMemo(() => {
    return stats.subset
      .filter((item) => {
        if (catalogFilter === 'movie') return item.type === 'movie' || item.type === 'tv_movie';
        if (catalogFilter === 'episode') return item.type === 'episode';
        if (catalogFilter === 'show') return item.type === 'show' || item.type === 'miniseries';
        return true;
      })
      .sort((a, b) => {
        switch (catalogSort) {
          case 'rating_asc':
            return (a.yourRating || 99) - (b.yourRating || 99);
          case 'imdb_desc':
            return (b.imdbRating || 0) - (a.imdbRating || 0);
          case 'delta_desc':
            return (b.delta ?? -99) - (a.delta ?? -99);
          case 'date_desc':
            return (b.date || '').localeCompare(a.date || '');
          case 'runtime_desc':
            return (b.runtimeMins || 0) - (a.runtimeMins || 0);
          case 'rating_desc':
          default:
            return (b.yourRating || 0) - (a.yourRating || 0) || (b.imdbRating || 0) - (a.imdbRating || 0);
        }
      });
  }, [stats.subset, catalogFilter, catalogSort]);

  const AccentIcon = isAnime ? Sparkles : Clapperboard;
  const titleText = isAnime ? `Anime ${year}` : `Tamil Cinema & TV ${year}`;
  const subtitleText = isAnime
    ? 'Japanese animation series, episodes, and films — classified via TMDB original language & genre.'
    : 'Tamil-language movies and shows watched & rated in 2026 — classified via TMDB original language.';

  if (stats.subset.length === 0) {
    return (
      <div className="glass-card rounded-3xl p-8 sm:p-12 text-center space-y-3 border border-white/10">
        <AccentIcon className="w-10 h-10 mx-auto text-cinemaOrange-400" />
        <h2 className="font-display font-bold text-2xl text-white">
          No {isAnime ? 'Anime' : 'Tamil'} metadata loaded yet
        </h2>
        <p className="text-sm text-zinc-400 max-w-lg mx-auto leading-relaxed">
          {tmdbEnabled
            ? `No ${isAnime ? 'Japanese animation' : 'Tamil-language'} titles were detected in your ${year} dataset. Once GitHub Actions runs with the refreshed TMDB language cache, they will appear here automatically.`
            : 'TMDB language metadata is required to accurately classify Japanese Anime and Tamil titles. Run the GitHub Actions workflow (with TMDB_API_KEY) or run npm run data locally with your TMDB key.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Category Hero */}
      <section
        className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 backdrop-blur-xl ${
          isAnime
            ? 'border-cinemaViolet-500/35 bg-obsidian-900/75'
            : 'border-cinemaOrange-500/35 bg-obsidian-900/75'
        }`}
      >
        <div
          className={`pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full blur-3xl ${
            isAnime ? 'bg-cinemaViolet-600/30' : 'bg-cinemaOrange-500/25'
          }`}
        />
        <div
          className={`pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full blur-3xl ${
            isAnime ? 'bg-cinemaOrange-500/20' : 'bg-cinemaViolet-600/25'
          }`}
        />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                isAnime
                  ? 'bg-cinemaViolet-500/20 border-cinemaViolet-400/40 text-violet-200'
                  : 'bg-cinemaOrange-500/20 border-cinemaOrange-400/40 text-orange-200'
              }`}
            >
              <AccentIcon className="w-3.5 h-3.5" />
              {isAnime ? 'Japanese Animation' : 'Kollywood & Tamil TV'}
            </span>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl text-white">
              {titleText}
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed">{subtitleText}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0 w-full sm:w-auto">
            <div className="glass-card rounded-2xl p-3.5 min-w-[130px]">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">Titles</div>
              <div className="font-display font-extrabold text-2xl text-white tabular-nums mt-0.5">
                {stats.subset.length}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">
                {isAnime
                  ? `${stats.episodes.length} eps · ${stats.series.length} series`
                  : `${stats.movies.length} films · ${stats.series.length + stats.episodes.length} TV`}
              </div>
            </div>
            <div className="glass-card rounded-2xl p-3.5 min-w-[130px]">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">Avg Rating</div>
              <div className="font-display font-extrabold text-2xl text-gradient-vo tabular-nums mt-0.5">
                {stats.avgYour.toFixed(2)}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">
                IMDb {stats.avgImdb.toFixed(2)} ({stats.avgDelta >= 0 ? `+${stats.avgDelta}` : stats.avgDelta})
              </div>
            </div>
            <div className="glass-card rounded-2xl p-3.5 min-w-[130px]">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">Screen Time</div>
              <div className="font-display font-extrabold text-2xl text-white tabular-nums mt-0.5">
                {stats.totalHours}h
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">
                {stats.peakMonth?.count ? `Peak: ${stats.peakMonth.label} (${stats.peakMonth.count})` : '—'}
              </div>
            </div>
            <div className="glass-card rounded-2xl p-3.5 min-w-[130px]">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">8+ / 9+ Hits</div>
              <div className="font-display font-extrabold text-2xl text-orange-300 tabular-nums mt-0.5">
                {stats.eightPlus}
                <span className="text-sm text-zinc-400 font-semibold"> / {stats.ninePlus}</span>
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">
                {stats.currentYearCount} from {year} · {stats.olderCount} older
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Highest Rated */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
              <Award className={`w-6 h-6 ${isAnime ? 'text-cinemaViolet-400' : 'text-cinemaOrange-400'}`} />
              Highest Rated {isAnime ? 'Anime' : 'Tamil Titles'}
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Top {Math.min(10, stats.highest.length)} ranked by your rating and IMDb tie-breaker
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-4">
          {stats.highest.map((item, idx) => (
            <PosterCard
              key={item.id}
              item={item}
              rank={idx + 1}
              accent={isAnime ? 'violet' : 'orange'}
              showDeltaFooter
              onClick={onSelectItem}
            />
          ))}
        </div>
      </section>

      {/* Lowest Rated */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
            <TrendingDown className="w-6 h-6 text-cinemaOrange-400" />
            Lowest Rated {isAnime ? 'Anime' : 'Tamil Titles'}
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            The bottom {Math.min(10, stats.lowest.length)} from your {year} list
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-4">
          {stats.lowest.map((item, idx) => (
            <PosterCard
              key={item.id}
              item={item}
              rank={idx + 1}
              accent="orange"
              showDeltaFooter
              onClick={onSelectItem}
            />
          ))}
        </div>
      </section>

      {/* Tamil Runtime Fun Facts OR Anime Top Shows Rollup */}
      {isAnime && stats.topShows.length > 0 && (
        <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
          <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
            <Tv className="w-5 h-5 text-cinemaViolet-400" />
            Top Anime Series by Episode Ratings
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.topShows.map((show, idx) => (
              <div
                key={show.showTitle}
                className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08]"
              >
                {show.posterUrl ? (
                  <img
                    src={show.posterUrl}
                    alt={show.showTitle}
                    className="w-12 h-16 rounded-lg object-cover shrink-0 border border-white/10"
                  />
                ) : (
                  <div className="w-12 h-16 rounded-lg bg-gradient-vo shrink-0 flex items-center justify-center font-bold text-white text-sm">
                    #{idx + 1}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-white truncate">{show.showTitle}</div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    {show.episodes} ep{show.episodes > 1 ? 's' : ''} · {formatRuntime(show.minutes)}
                  </div>
                  {show.bestEpisode && (
                    <div className="text-[11px] text-orange-300 truncate mt-0.5">
                      Best: {show.bestEpisode.title} ({show.bestEpisode.yourRating}/10)
                    </div>
                  )}
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-cinemaViolet-500/20 text-violet-200 border border-cinemaViolet-400/35 tabular-nums">
                  {show.avgRating?.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {!isAnime && (stats.longestMovie || stats.shortestMovie) && (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-card rounded-2xl p-5 border border-cinemaOrange-500/25">
            <div className="text-xs uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cinemaOrange-400" />
              Average Film Runtime
            </div>
            <div className="font-display font-extrabold text-3xl text-white mt-2">
              {formatRuntime(stats.avgMovieRuntime)}
            </div>
            <div className="text-xs text-zinc-400 mt-1">Across {stats.movies.length} Tamil movies</div>
          </div>
          {stats.longestMovie && (
            <button
              type="button"
              onClick={() => onSelectItem?.(stats.longestMovie)}
              className="text-left glass-card glass-card-hover rounded-2xl p-5 border border-white/10"
            >
              <div className="text-xs uppercase tracking-wider text-violet-300">Longest Tamil Movie</div>
              <div className="font-display font-bold text-lg text-white mt-2 truncate">
                {stats.longestMovie.title}
              </div>
              <div className="text-xs text-zinc-400 mt-1">
                {formatRuntime(stats.longestMovie.runtimeMins)} · You rated {stats.longestMovie.yourRating}/10
              </div>
            </button>
          )}
          {stats.shortestMovie && (
            <button
              type="button"
              onClick={() => onSelectItem?.(stats.shortestMovie)}
              className="text-left glass-card glass-card-hover rounded-2xl p-5 border border-white/10"
            >
              <div className="text-xs uppercase tracking-wider text-orange-300">Shortest Tamil Movie</div>
              <div className="font-display font-bold text-lg text-white mt-2 truncate">
                {stats.shortestMovie.title}
              </div>
              <div className="text-xs text-zinc-400 mt-1">
                {formatRuntime(stats.shortestMovie.runtimeMins)} · You rated {stats.shortestMovie.yourRating}/10
              </div>
            </button>
          )}
        </section>
      )}

      {/* Charts row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-cinemaViolet-400" />
            Monthly Activity
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.monthly} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {stats.monthly.map((m) => (
                    <Cell
                      key={m.label}
                      fill={
                        m.count === stats.peakMonth?.count && m.count > 0
                          ? '#f97316'
                          : isAnime
                          ? '#8b5cf6'
                          : '#fb923c'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-cinemaOrange-400" />
            Rating Distribution
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.ratingDist} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="score" tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {stats.ratingDist.map((r) => (
                    <Cell
                      key={r.score}
                      fill={r.score >= 8 ? '#f97316' : r.score >= 6 ? '#8b5cf6' : '#6366f1'}
                      fillOpacity={r.count === 0 ? 0.15 : 0.92}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Genres + You vs IMDb scatter */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-4">
            <Layers className="w-5 h-5 text-cinemaViolet-400" />
            Top Genres
          </h3>
          <div className="space-y-3">
            {stats.genres.map((g, idx) => {
              const maxG = Math.max(1, stats.genres[0]?.count || 1);
              const pct = Math.round((g.count / maxG) * 100);
              return (
                <div key={g.genre}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-zinc-200 font-medium">{g.genre}</span>
                    <span className="text-zinc-400 tabular-nums">
                      {g.count} · {g.avgRating != null ? `${g.avgRating.toFixed(1)} avg` : '—'}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(pct, 6)}%`,
                        background: idx % 2 === 0 ? '#8b5cf6' : '#f97316',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-1">
            <Compass className="w-5 h-5 text-cinemaOrange-400" />
            You vs IMDb ({isAnime ? 'Anime' : 'Tamil'})
          </h3>
          <p className="text-xs text-zinc-400 mb-3">
            Click any dot for details — above the dashed line means you rated it higher than IMDb
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 16, left: -14, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  type="number"
                  dataKey="imdbRating"
                  domain={[3, 10]}
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  label={{ value: 'IMDb', position: 'insideBottom', offset: -6, fill: '#71717a', fontSize: 11 }}
                />
                <YAxis
                  type="number"
                  dataKey="yourRating"
                  domain={[2, 10.5]}
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  label={{ value: 'You', angle: -90, position: 'insideLeft', offset: 18, fill: '#71717a', fontSize: 11 }}
                />
                <ZAxis range={[75, 110]} />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, name) => [value, name === 'yourRating' ? 'Your Score' : 'IMDb']}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.title || ''}
                />
                <ReferenceLine
                  segment={[{ x: 3, y: 3 }, { x: 10, y: 10 }]}
                  stroke="rgba(253,186,116,0.45)"
                  strokeDasharray="5 5"
                />
                <Scatter
                  data={stats.scatter}
                  fill={isAnime ? '#a855f7' : '#fb923c'}
                  className="cursor-pointer"
                  onClick={(pt) => onSelectItem?.(pt.payload || pt)}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Directors (Tamil) + Hidden Gems / Hot Takes */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {!isAnime && stats.topDirectors.length > 0 && (
          <div className="glass-card rounded-2xl p-5 sm:p-6">
            <h3 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-4">
              <User className="w-5 h-5 text-cinemaOrange-400" />
              Top Tamil Directors
            </h3>
            <div className="space-y-2">
              {stats.topDirectors.map((dir) => (
                <div
                  key={dir.name}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{dir.name}</div>
                    <div className="text-xs text-zinc-400 truncate">{dir.titles.join(', ')}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-orange-300 tabular-nums">
                      {dir.avgRating?.toFixed(1)} avg
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {dir.count} film{dir.count > 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className={`space-y-5 ${!isAnime && stats.topDirectors.length > 0 ? '' : 'lg:col-span-2 grid lg:grid-cols-2 gap-5 lg:space-y-0'}`}>
          {stats.gems.length > 0 && (
            <div className="glass-card rounded-2xl p-5 sm:p-6">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2 mb-3">
                <ThumbsUp className="w-4 h-4 text-cinemaViolet-400" />
                {isAnime ? 'Anime' : 'Tamil'} Hidden Gems
              </h3>
              <div className="space-y-2">
                {stats.gems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectItem?.(item)}
                    className="w-full text-left flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.03] hover:bg-cinemaViolet-500/15 border border-white/[0.06] transition"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{item.title}</div>
                      <div className="text-[11px] text-zinc-400">
                        You {item.yourRating} · IMDb {item.imdbRating?.toFixed(1)}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-cinemaViolet-500/25 text-violet-200 tabular-nums shrink-0">
                      +{item.delta.toFixed(1)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {stats.hotTakes.length > 0 && (
            <div className="glass-card rounded-2xl p-5 sm:p-6">
              <h3 className="font-display font-bold text-base text-white flex items-center gap-2 mb-3">
                <ThumbsDown className="w-4 h-4 text-cinemaOrange-400" />
                {isAnime ? 'Anime' : 'Tamil'} Hot Takes
              </h3>
              <div className="space-y-2">
                {stats.hotTakes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectItem?.(item)}
                    className="w-full text-left flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.03] hover:bg-cinemaOrange-500/15 border border-white/[0.06] transition"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{item.title}</div>
                      <div className="text-[11px] text-zinc-400">
                        You {item.yourRating} · IMDb {item.imdbRating?.toFixed(1)}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-cinemaOrange-500/20 text-orange-200 tabular-nums shrink-0">
                      {item.delta.toFixed(1)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Full Category Catalog */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display font-bold text-2xl text-white flex items-center gap-2">
            {isAnime ? <Tv className="w-5 h-5 text-cinemaViolet-400" /> : <Film className="w-5 h-5 text-cinemaOrange-400" />}
            All {isAnime ? 'Anime' : 'Tamil'} Titles ({filteredCatalog.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={catalogFilter}
              onChange={(e) => setCatalogFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-obsidian-850 border border-white/10 text-zinc-200"
            >
              <option value="all">All Formats</option>
              <option value="movie">Movies</option>
              <option value="episode">Episodes</option>
              <option value="show">Series</option>
            </select>
            <select
              value={catalogSort}
              onChange={(e) => setCatalogSort(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-obsidian-850 border border-white/10 text-zinc-200"
            >
              <option value="rating_desc">Sort: Highest Rated</option>
              <option value="rating_asc">Sort: Lowest Rated</option>
              <option value="imdb_desc">Sort: Highest IMDb</option>
              <option value="delta_desc">Sort: Biggest Gem vs IMDb</option>
              <option value="runtime_desc">Sort: Longest Runtime</option>
              <option value="date_desc">Sort: Newest Logged</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filteredCatalog.map((item) => (
            <PosterCard key={item.id} item={item} onClick={onSelectItem} compact showDeltaFooter />
          ))}
        </div>
      </section>
    </div>
  );
}
