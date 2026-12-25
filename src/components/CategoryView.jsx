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
  Flame,
} from 'lucide-react';
import PosterCard from './PosterCard.jsx';
import { formatRuntime } from '../utils/format.js';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const PALETTES = {
  anime: {
    bg: '#12101A',
    card: '#1E1B29',
    primary: '#F472B6', // Soft sakura pink
    secondary: '#A78BFA', // Lavender violet
    text: '#F8FAFC',
    muted: '#A1A1AA',
    primarySoftBg: 'rgba(244, 114, 182, 0.16)',
    primaryBorder: 'rgba(244, 114, 182, 0.42)',
    secondarySoftBg: 'rgba(167, 139, 250, 0.16)',
    secondaryBorder: 'rgba(167, 139, 250, 0.4)',
    cardAccent: 'sakura',
    lowAccent: 'sakura',
    titleGradient: 'text-gradient-anime',
    refLine: 'rgba(244, 114, 182, 0.45)',
    tooltip: {
      backgroundColor: '#1E1B29',
      border: '1px solid rgba(244, 114, 182, 0.4)',
      borderRadius: '14px',
      boxShadow: '0 16px 36px rgba(0, 0, 0, 0.6)',
      padding: '10px 14px',
      fontSize: '12px',
      color: '#F8FAFC',
    },
  },
  tamil: {
    bg: '#0F111A',
    card: '#1A1D2D',
    primary: '#F59E0B', // Marigold / temple gold
    secondary: '#B91C1C', // Deep crimson / kumkum
    secondaryBright: '#F87171', // Legible crimson text on dark
    text: '#F8FAFC',
    muted: '#A1A1AA',
    primarySoftBg: 'rgba(245, 158, 11, 0.16)',
    primaryBorder: 'rgba(245, 158, 11, 0.42)',
    secondarySoftBg: 'rgba(185, 28, 28, 0.24)',
    secondaryBorder: 'rgba(185, 28, 28, 0.55)',
    cardAccent: 'marigold',
    lowAccent: 'crimson',
    titleGradient: 'text-gradient-tamil',
    refLine: 'rgba(245, 158, 11, 0.48)',
    tooltip: {
      backgroundColor: '#1A1D2D',
      border: '1px solid rgba(245, 158, 11, 0.42)',
      borderRadius: '14px',
      boxShadow: '0 16px 36px rgba(0, 0, 0, 0.6)',
      padding: '10px 14px',
      fontSize: '12px',
      color: '#F8FAFC',
    },
  },
};

function round(num, digits = 2) {
  if (!Number.isFinite(num)) return 0;
  const f = 10 ** digits;
  return Math.round(num * f) / f;
}

function CategoryScatterTooltip({ active, payload, tooltipStyle, primaryColor }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const display =
    item.type === 'episode' && item.episodeTitle ? `${item.showTitle}: ${item.episodeTitle}` : item.title;
  return (
    <div style={tooltipStyle} className="max-w-[230px]">
      <div className="font-display font-bold text-white leading-snug">{display}</div>
      <div className="text-[11px] text-zinc-400 mb-1.5">
        {item.type === 'episode' ? 'TV Episode' : item.type === 'movie' ? 'Movie' : 'TV Series'}
        {item.year ? ` · ${item.year}` : ''}
      </div>
      <div className="flex items-center justify-between gap-4">
        <span style={{ color: primaryColor }}>Your Rating</span>
        <span className="font-bold tabular-nums">{item.yourRating}/10</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-amber-300">IMDb Avg</span>
        <span className="font-bold tabular-nums">{item.imdbRating?.toFixed(1)}</span>
      </div>
      {item.delta != null && (
        <div className="flex items-center justify-between gap-4 pt-1 mt-1 border-t border-white/10">
          <span className="text-zinc-400">Diff</span>
          <span className="font-bold tabular-nums text-white">
            {item.delta > 0 ? `+${item.delta.toFixed(1)}` : item.delta.toFixed(1)}
          </span>
        </div>
      )}
    </div>
  );
}

export default function CategoryView({ mode, year, items, tmdbEnabled, onSelectItem }) {
  const isAnime = mode === 'anime';
  const pal = PALETTES[isAnime ? 'anime' : 'tamil'];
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

    // Show rollups — includes ALL watched episodes (Trakt + IMDb), not just rated!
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
      e.episodes += Math.max(1, ep.traktWatchedCount || 1);
      e.minutes += (ep.runtimeMins || 0) * Math.max(1, ep.traktWatchedCount || 1);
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
    const topShowsByWatched = [...sMap.values()]
      .map((s) => ({
        ...s,
        avgRating: s.ratedCount ? round(s.ratingSum / s.ratedCount, 2) : null,
        avgImdb: s.imdbCount ? round(s.imdbSum / s.imdbCount, 2) : null,
      }))
      .sort((a, b) => b.episodes - a.episodes || (b.avgRating || 0) - (a.avgRating || 0));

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
      .slice(0, 6);
    const hotTakes = [...rated]
      .filter((i) => i.delta != null && i.delta < 0)
      .sort((a, b) => a.delta - b.delta)
      .slice(0, 6);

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
      topShowsByWatched,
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
        if (catalogFilter === 'rated') return item.yourRating > 0;
        if (catalogFilter === 'movie') return item.type === 'movie' || item.type === 'tv_movie';
        if (catalogFilter === 'episode') return item.type === 'episode';
        if (catalogFilter === 'show') return item.type === 'show' || item.type === 'miniseries';
        return true;
      })
      .sort((a, b) => {
        const dA = (a.lastWatchedAt || a.date || '').slice(0, 10);
        const dB = (b.lastWatchedAt || b.date || '').slice(0, 10);
        switch (catalogSort) {
          case 'rating_asc':
            return (a.yourRating || 99) - (b.yourRating || 99);
          case 'imdb_desc':
            return (b.imdbRating || 0) - (a.imdbRating || 0);
          case 'delta_desc':
            return (b.delta ?? -99) - (a.delta ?? -99);
          case 'date_desc':
            return dB.localeCompare(dA);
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
    ? `Every Japanese anime series and episode watched and rated in ${year}.`
    : `Every Tamil movie and TV show watched and rated in ${year}.`;

  if (stats.subset.length === 0) {
    return (
      <div
        className="rounded-3xl p-8 sm:p-12 text-center space-y-3 border"
        style={{ backgroundColor: pal.card, borderColor: pal.primaryBorder }}
      >
        <AccentIcon className="w-10 h-10 mx-auto" style={{ color: pal.primary }} />
        <h2 className="font-display font-bold text-2xl" style={{ color: pal.text }}>
          No {isAnime ? 'Anime' : 'Tamil'} metadata loaded yet
        </h2>
        <p className="text-sm max-w-lg mx-auto leading-relaxed" style={{ color: pal.muted }}>
          {tmdbEnabled
            ? `No ${isAnime ? 'Japanese animation' : 'Tamil-language'} titles were detected in your ${year} dataset.`
            : 'TMDB language metadata is required to accurately classify Japanese Anime and Tamil titles. Run the GitHub Actions workflow or npm run data locally with TMDB_API_KEY.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8" style={{ color: pal.text }}>
      {/* Category Hero */}
      <section
        className="relative overflow-hidden rounded-3xl border p-6 sm:p-8"
        style={{ backgroundColor: pal.card, borderColor: pal.primaryBorder }}
      >
        <div
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full blur-3xl opacity-30"
          style={{ backgroundColor: pal.primary }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-25"
          style={{ backgroundColor: pal.secondary }}
        />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border"
              style={{
                backgroundColor: pal.primarySoftBg,
                borderColor: pal.primaryBorder,
                color: pal.primary,
              }}
            >
              <AccentIcon className="w-3.5 h-3.5" />
              {isAnime ? 'Japanese Animation' : 'Kollywood & Tamil TV'}
            </span>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl">
              <span className={pal.titleGradient}>{titleText}</span>
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: pal.muted }}>
              {subtitleText}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0 w-full sm:w-auto">
            <div
              className="rounded-2xl p-3.5 min-w-[140px] border"
              style={{ backgroundColor: pal.bg, borderColor: 'rgba(255,255,255,0.08)' }}
            >
              <div className="text-[11px] uppercase tracking-wider" style={{ color: pal.muted }}>
                {isAnime ? 'Anime Watched' : 'Tamil Watched'}
              </div>
              <div className="font-display font-extrabold text-2xl tabular-nums mt-0.5" style={{ color: pal.text }}>
                {stats.subset.length}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: pal.muted }}>
                {isAnime
                  ? `${stats.episodes.length} eps · ${stats.rated.length} rated`
                  : `${stats.movies.length} films · ${stats.series.length + stats.episodes.length} TV`}
              </div>
            </div>

            <div
              className="rounded-2xl p-3.5 min-w-[140px] border"
              style={{ backgroundColor: pal.bg, borderColor: pal.primaryBorder }}
            >
              <div className="text-[11px] uppercase tracking-wider" style={{ color: pal.muted }}>
                Avg Rating
              </div>
              <div className="font-display font-extrabold text-2xl tabular-nums mt-0.5" style={{ color: pal.primary }}>
                {stats.rated.length ? stats.avgYour.toFixed(2) : '—'}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: pal.muted }}>
                {stats.rated.length
                  ? `IMDb ${stats.avgImdb.toFixed(2)} (${stats.avgDelta >= 0 ? `+${stats.avgDelta}` : stats.avgDelta})`
                  : 'No IMDb ratings yet'}
              </div>
            </div>

            <div
              className="rounded-2xl p-3.5 min-w-[140px] border"
              style={{ backgroundColor: pal.bg, borderColor: 'rgba(255,255,255,0.08)' }}
            >
              <div className="text-[11px] uppercase tracking-wider" style={{ color: pal.muted }}>
                Screen Time
              </div>
              <div className="font-display font-extrabold text-2xl tabular-nums mt-0.5" style={{ color: pal.text }}>
                {stats.totalHours}h
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: pal.muted }}>
                {stats.peakMonth?.count ? `Peak: ${stats.peakMonth.label} (${stats.peakMonth.count})` : '—'}
              </div>
            </div>

            <div
              className="rounded-2xl p-3.5 min-w-[140px] border"
              style={{ backgroundColor: pal.bg, borderColor: pal.secondaryBorder }}
            >
              <div className="text-[11px] uppercase tracking-wider" style={{ color: pal.muted }}>
                8+ / 9+ Hits
              </div>
              <div
                className="font-display font-extrabold text-2xl tabular-nums mt-0.5"
                style={{ color: isAnime ? pal.secondary : pal.primary }}
              >
                {stats.eightPlus}
                <span className="text-sm font-semibold" style={{ color: pal.muted }}>
                  {' '}
                  / {stats.ninePlus}
                </span>
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: pal.muted }}>
                {stats.currentYearCount} from {year} · {stats.olderCount} older
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Most Watched Anime / Tamil Shows (Includes all Trakt episodes, rated + unrated!) */}
      {stats.topShowsByWatched.length > 0 && (
        <section
          className="rounded-2xl p-5 sm:p-6 border space-y-4"
          style={{ backgroundColor: pal.card, borderColor: pal.secondaryBorder }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display font-bold text-xl flex items-center gap-2" style={{ color: pal.text }}>
              <Flame className="w-5 h-5" style={{ color: pal.primary }} />
              {isAnime ? 'Most Watched Anime Series' : 'Tamil TV Shows Watched'}
            </h3>
            <span className="text-xs" style={{ color: pal.muted }}>
              {stats.topShowsByWatched.length} series · includes all Trakt &amp; IMDb episodes
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.topShowsByWatched.slice(0, 12).map((show, idx) => (
              <div
                key={show.showTitle}
                className="flex items-center gap-3 p-3 rounded-2xl border"
                style={{ backgroundColor: pal.bg, borderColor: 'rgba(255,255,255,0.08)' }}
              >
                {show.posterUrl ? (
                  <img
                    src={show.posterUrl}
                    alt={show.showTitle}
                    className="w-12 h-16 rounded-lg object-cover shrink-0 border border-white/10"
                  />
                ) : (
                  <div
                    className="w-12 h-16 rounded-lg shrink-0 flex items-center justify-center font-bold text-white text-sm"
                    style={{ background: `linear-gradient(135deg, ${pal.primary}, ${pal.secondary})` }}
                  >
                    #{idx + 1}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate" style={{ color: pal.text }}>
                    {show.showTitle}
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: pal.muted }}>
                    <strong style={{ color: pal.primary }}>{show.episodes}</strong> ep
                    {show.episodes > 1 ? 's' : ''} · {formatRuntime(show.minutes)}
                  </div>
                  {show.bestEpisode && (
                    <div className="text-[11px] truncate mt-0.5" style={{ color: isAnime ? pal.secondary : pal.primary }}>
                      Best: {show.bestEpisode.title} ({show.bestEpisode.yourRating}/10)
                    </div>
                  )}
                </div>
                {show.avgRating != null && (
                  <span
                    className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold border tabular-nums"
                    style={{
                      backgroundColor: pal.primarySoftBg,
                      borderColor: pal.primaryBorder,
                      color: pal.primary,
                    }}
                  >
                    {show.avgRating.toFixed(2)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Highest Rated */}
      {stats.highest.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl flex items-center gap-2.5" style={{ color: pal.text }}>
              <Award className="w-6 h-6" style={{ color: pal.primary }} />
              Highest Rated {isAnime ? 'Anime' : 'Tamil Titles'}
            </h2>
            <p className="text-sm mt-1" style={{ color: pal.muted }}>
              Top {Math.min(10, stats.highest.length)} ranked by your rating and IMDb tie-breaker
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-4">
            {stats.highest.map((item, idx) => (
              <PosterCard
                key={item.id}
                item={item}
                rank={idx + 1}
                accent={pal.cardAccent}
                showDeltaFooter
                onClick={onSelectItem}
              />
            ))}
          </div>
        </section>
      )}

      {/* Lowest Rated */}
      {stats.lowest.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl flex items-center gap-2.5" style={{ color: pal.text }}>
              <TrendingDown
                className="w-6 h-6"
                style={{ color: isAnime ? pal.secondary : pal.secondaryBright }}
              />
              Lowest Rated {isAnime ? 'Anime' : 'Tamil Titles'}
            </h2>
            <p className="text-sm mt-1" style={{ color: pal.muted }}>
              The bottom {Math.min(10, stats.lowest.length)} rated titles from {year}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-4">
            {stats.lowest.map((item, idx) => (
              <PosterCard
                key={item.id}
                item={item}
                rank={idx + 1}
                accent={pal.lowAccent}
                showDeltaFooter
                onClick={onSelectItem}
              />
            ))}
          </div>
        </section>
      )}

      {/* Tamil Runtime Fun Facts */}
      {!isAnime && (stats.longestMovie || stats.shortestMovie) && (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            className="rounded-2xl p-5 border"
            style={{ backgroundColor: pal.card, borderColor: pal.primaryBorder }}
          >
            <div className="text-xs uppercase tracking-wider flex items-center gap-1.5" style={{ color: pal.muted }}>
              <Clock className="w-3.5 h-3.5" style={{ color: pal.primary }} />
              Average Film Runtime
            </div>
            <div className="font-display font-extrabold text-3xl mt-2" style={{ color: pal.text }}>
              {formatRuntime(stats.avgMovieRuntime)}
            </div>
            <div className="text-xs mt-1" style={{ color: pal.muted }}>
              Across {stats.movies.length} Tamil movies
            </div>
          </div>
          {stats.longestMovie && (
            <button
              type="button"
              onClick={() => onSelectItem?.(stats.longestMovie)}
              className="text-left glass-card-hover rounded-2xl p-5 border"
              style={{ backgroundColor: pal.card, borderColor: 'rgba(255,255,255,0.1)' }}
            >
              <div className="text-xs uppercase tracking-wider font-semibold" style={{ color: pal.primary }}>
                Longest Tamil Movie
              </div>
              <div className="font-display font-bold text-lg mt-2 truncate" style={{ color: pal.text }}>
                {stats.longestMovie.title}
              </div>
              <div className="text-xs mt-1" style={{ color: pal.muted }}>
                {formatRuntime(stats.longestMovie.runtimeMins)}
                {stats.longestMovie.yourRating ? ` · You rated ${stats.longestMovie.yourRating}/10` : ''}
              </div>
            </button>
          )}
          {stats.shortestMovie && (
            <button
              type="button"
              onClick={() => onSelectItem?.(stats.shortestMovie)}
              className="text-left glass-card-hover rounded-2xl p-5 border"
              style={{ backgroundColor: pal.card, borderColor: pal.secondaryBorder }}
            >
              <div className="text-xs uppercase tracking-wider font-semibold" style={{ color: pal.secondaryBright }}>
                Shortest Tamil Movie
              </div>
              <div className="font-display font-bold text-lg mt-2 truncate" style={{ color: pal.text }}>
                {stats.shortestMovie.title}
              </div>
              <div className="text-xs mt-1" style={{ color: pal.muted }}>
                {formatRuntime(stats.shortestMovie.runtimeMins)}
                {stats.shortestMovie.yourRating ? ` · You rated ${stats.shortestMovie.yourRating}/10` : ''}
              </div>
            </button>
          )}
        </section>
      )}

      {/* Charts row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div
          className="lg:col-span-6 rounded-2xl p-5 sm:p-6 border"
          style={{ backgroundColor: pal.card, borderColor: 'rgba(255,255,255,0.09)' }}
        >
          <h3 className="font-display font-bold text-lg flex items-center gap-2 mb-4" style={{ color: pal.text }}>
            <Calendar className="w-5 h-5" style={{ color: pal.primary }} />
            Monthly Activity
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.monthly} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: pal.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: pal.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={pal.tooltip} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {stats.monthly.map((m) => (
                    <Cell
                      key={m.label}
                      fill={
                        m.count === stats.peakMonth?.count && m.count > 0
                          ? pal.primary
                          : isAnime
                          ? pal.secondary
                          : '#DC2626'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div
          className="lg:col-span-6 rounded-2xl p-5 sm:p-6 border"
          style={{ backgroundColor: pal.card, borderColor: 'rgba(255,255,255,0.09)' }}
        >
          <h3 className="font-display font-bold text-lg flex items-center gap-2 mb-4" style={{ color: pal.text }}>
            <BarChart3 className="w-5 h-5" style={{ color: isAnime ? pal.secondary : pal.primary }} />
            Rating Distribution
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.ratingDist} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="score" tick={{ fill: pal.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: pal.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={pal.tooltip} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {stats.ratingDist.map((r) => (
                    <Cell
                      key={r.score}
                      fill={r.score >= 8 ? pal.primary : r.score >= 6 ? pal.secondary : '#64748B'}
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
        <div
          className="lg:col-span-5 rounded-2xl p-5 sm:p-6 border"
          style={{ backgroundColor: pal.card, borderColor: 'rgba(255,255,255,0.09)' }}
        >
          <h3 className="font-display font-bold text-lg flex items-center gap-2 mb-4" style={{ color: pal.text }}>
            <Layers className="w-5 h-5" style={{ color: pal.primary }} />
            Top Genres
          </h3>
          <div className="space-y-3">
            {stats.genres.map((g, idx) => {
              const maxG = Math.max(1, stats.genres[0]?.count || 1);
              const pct = Math.round((g.count / maxG) * 100);
              return (
                <div key={g.genre}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium" style={{ color: pal.text }}>
                      {g.genre}
                    </span>
                    <span className="tabular-nums" style={{ color: pal.muted }}>
                      {g.count} · {g.avgRating != null ? `${g.avgRating.toFixed(1)} avg` : '—'}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(pct, 6)}%`,
                        background: idx % 2 === 0 ? pal.primary : pal.secondary,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className="lg:col-span-7 rounded-2xl p-5 sm:p-6 border"
          style={{ backgroundColor: pal.card, borderColor: 'rgba(255,255,255,0.09)' }}
        >
          <h3 className="font-display font-bold text-lg flex items-center gap-2 mb-1" style={{ color: pal.text }}>
            <Compass className="w-5 h-5" style={{ color: pal.primary }} />
            You vs IMDb ({isAnime ? 'Anime' : 'Tamil'})
          </h3>
          <p className="text-xs mb-3" style={{ color: pal.muted }}>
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
                  tick={{ fill: pal.muted, fontSize: 11 }}
                  label={{ value: 'IMDb', position: 'insideBottom', offset: -6, fill: pal.muted, fontSize: 11 }}
                />
                <YAxis
                  type="number"
                  dataKey="yourRating"
                  domain={[2, 10.5]}
                  tick={{ fill: pal.muted, fontSize: 11 }}
                  label={{ value: 'You', angle: -90, position: 'insideLeft', offset: 18, fill: pal.muted, fontSize: 11 }}
                />
                <ZAxis range={[75, 110]} />
                <Tooltip
                  content={<CategoryScatterTooltip tooltipStyle={pal.tooltip} primaryColor={pal.primary} />}
                  cursor={{ strokeDasharray: '3 3', stroke: 'rgba(255,255,255,0.2)' }}
                />
                <ReferenceLine
                  segment={[{ x: 3, y: 3 }, { x: 10, y: 10 }]}
                  stroke={pal.refLine}
                  strokeDasharray="5 5"
                />
                <Scatter
                  data={stats.scatter}
                  fill={pal.primary}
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
          <div
            className="rounded-2xl p-5 sm:p-6 border"
            style={{ backgroundColor: pal.card, borderColor: 'rgba(255,255,255,0.09)' }}
          >
            <h3 className="font-display font-bold text-lg flex items-center gap-2 mb-4" style={{ color: pal.text }}>
              <User className="w-5 h-5" style={{ color: pal.primary }} />
              Top Tamil Directors
            </h3>
            <div className="space-y-2">
              {stats.topDirectors.map((dir) => (
                <div
                  key={dir.name}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl border"
                  style={{ backgroundColor: pal.bg, borderColor: 'rgba(255,255,255,0.07)' }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate" style={{ color: pal.text }}>
                      {dir.name}
                    </div>
                    <div className="text-xs truncate" style={{ color: pal.muted }}>
                      {dir.titles.join(', ')}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold tabular-nums" style={{ color: pal.primary }}>
                      {dir.avgRating?.toFixed(1)} avg
                    </div>
                    <div className="text-[11px]" style={{ color: pal.muted }}>
                      {dir.count} film{dir.count > 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div
          className={`space-y-5 ${
            !isAnime && stats.topDirectors.length > 0 ? '' : 'lg:col-span-2 grid lg:grid-cols-2 gap-5 lg:space-y-0'
          }`}
        >
          {stats.gems.length > 0 && (
            <div
              className="rounded-2xl p-5 sm:p-6 border"
              style={{ backgroundColor: pal.card, borderColor: pal.primaryBorder }}
            >
              <h3 className="font-display font-bold text-base flex items-center gap-2 mb-3" style={{ color: pal.text }}>
                <ThumbsUp className="w-4 h-4" style={{ color: pal.primary }} />
                {isAnime ? 'Anime' : 'Tamil'} Hidden Gems
              </h3>
              <div className="space-y-2">
                {stats.gems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectItem?.(item)}
                    className="w-full text-left flex items-center justify-between gap-3 p-2.5 rounded-xl border transition hover:brightness-110"
                    style={{ backgroundColor: pal.bg, borderColor: 'rgba(255,255,255,0.07)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: pal.text }}>
                        {item.title}
                      </div>
                      <div className="text-[11px]" style={{ color: pal.muted }}>
                        You {item.yourRating} · IMDb {item.imdbRating?.toFixed(1)}
                      </div>
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-full text-xs font-bold tabular-nums shrink-0"
                      style={{ backgroundColor: pal.primarySoftBg, color: pal.primary }}
                    >
                      +{item.delta.toFixed(1)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {stats.hotTakes.length > 0 && (
            <div
              className="rounded-2xl p-5 sm:p-6 border"
              style={{ backgroundColor: pal.card, borderColor: pal.secondaryBorder }}
            >
              <h3 className="font-display font-bold text-base flex items-center gap-2 mb-3" style={{ color: pal.text }}>
                <ThumbsDown
                  className="w-4 h-4"
                  style={{ color: isAnime ? pal.secondary : pal.secondaryBright }}
                />
                {isAnime ? 'Anime' : 'Tamil'} Hot Takes
              </h3>
              <div className="space-y-2">
                {stats.hotTakes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectItem?.(item)}
                    className="w-full text-left flex items-center justify-between gap-3 p-2.5 rounded-xl border transition hover:brightness-110"
                    style={{ backgroundColor: pal.bg, borderColor: 'rgba(255,255,255,0.07)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: pal.text }}>
                        {item.title}
                      </div>
                      <div className="text-[11px]" style={{ color: pal.muted }}>
                        You {item.yourRating} · IMDb {item.imdbRating?.toFixed(1)}
                      </div>
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-full text-xs font-bold tabular-nums shrink-0"
                      style={{
                        backgroundColor: pal.secondarySoftBg,
                        color: isAnime ? pal.secondary : pal.secondaryBright,
                      }}
                    >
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
          <h2 className="font-display font-bold text-2xl flex items-center gap-2" style={{ color: pal.text }}>
            {isAnime ? (
              <Tv className="w-5 h-5" style={{ color: pal.primary }} />
            ) : (
              <Film className="w-5 h-5" style={{ color: pal.primary }} />
            )}
            All {isAnime ? 'Anime' : 'Tamil'} Titles ({filteredCatalog.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={catalogFilter}
              onChange={(e) => setCatalogFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border"
              style={{ backgroundColor: pal.card, borderColor: 'rgba(255,255,255,0.12)', color: pal.text }}
            >
              <option value="all">All Formats</option>
              <option value="rated">Rated Only</option>
              <option value="movie">Movies</option>
              <option value="episode">Episodes</option>
              <option value="show">Series</option>
            </select>
            <select
              value={catalogSort}
              onChange={(e) => setCatalogSort(e.target.value)}
              className="px-3 py-1.5 rounded-lg border"
              style={{ backgroundColor: pal.card, borderColor: 'rgba(255,255,255,0.12)', color: pal.text }}
            >
              <option value="rating_desc">Sort: Highest Rated</option>
              <option value="rating_asc">Sort: Lowest Rated</option>
              <option value="imdb_desc">Sort: Highest IMDb</option>
              <option value="delta_desc">Sort: Biggest Gem vs IMDb</option>
              <option value="runtime_desc">Sort: Longest Runtime</option>
              <option value="date_desc">Sort: Newest Watched</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filteredCatalog.map((item) => (
            <PosterCard
              key={item.id}
              item={item}
              accent={pal.cardAccent}
              onClick={onSelectItem}
              compact
              showDeltaFooter
            />
          ))}
        </div>
      </section>
    </div>
  );
}
