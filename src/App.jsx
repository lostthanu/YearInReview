import React, { useEffect, useState } from 'react';
import {
  Film,
  Tv,
  Sparkles,
  Clock,
  Star,
  Calendar,
  Award,
  TrendingUp,
  Layers,
  Database,
  AlertCircle,
  Flame,
  User,
  BarChart2,
  Compass,
  Play,
  Clapperboard,
  Tv2,
  Gamepad2,
  Crown,
} from 'lucide-react';
import PosterCard from './components/PosterCard.jsx';
import AnalyticsSection from './components/AnalyticsSection.jsx';
import TitleExplorer from './components/TitleExplorer.jsx';
import DetailModal from './components/DetailModal.jsx';
import TasteSpotlight from './components/TasteSpotlight.jsx';
import CategoryView from './components/CategoryView.jsx';
import TvShowsView from './components/TvShowsView.jsx';
import XboxView from './components/XboxView.jsx';
import BestByYearView from './components/BestByYearView.jsx';
import { formatRuntime, formatShortDate, posterGradient } from './utils/format.js';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Sparkles },
  { id: 'shows', label: 'TV Shows', icon: Tv },
  { id: 'top', label: 'Top Rated', icon: Award },
  { id: 'anime', label: 'Anime', icon: Tv2 },
  { id: 'tamil', label: 'Tamil', icon: Clapperboard },
  { id: 'xbox', label: 'XBOX', icon: Gamepad2 },
  { id: 'best', label: 'Best By Year', icon: Crown },
  { id: 'analytics', label: 'Analytics', icon: BarChart2 },
  { id: 'explorer', label: 'All Titles', icon: Compass },
];

function KpiCard({ icon: Icon, label, value, sub, accent = 'violet' }) {
  const accentRing =
    accent === 'orange'
      ? 'bg-cinemaOrange-500/15 text-cinemaOrange-300 border-cinemaOrange-500/30'
      : accent === 'both'
      ? 'bg-gradient-vo text-white border-white/20'
      : 'bg-cinemaViolet-500/15 text-cinemaViolet-300 border-cinemaViolet-500/30';

  return (
    <div className="glass-card glass-card-hover rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">{label}</span>
        <span className={`p-2 rounded-xl border ${accentRing}`}>
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <div className="mt-3">
        <div className="font-display font-extrabold text-2xl sm:text-3xl text-white tabular-nums leading-none">
          {value}
        </div>
        {sub && <div className="text-xs text-zinc-400 mt-1.5">{sub}</div>}
      </div>
    </div>
  );
}

function SourcePill({ label, active, detail }) {
  return (
    <span
      title={detail}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-sm ${
        active
          ? 'bg-cinemaViolet-500/15 border-cinemaViolet-400/35 text-violet-100'
          : 'bg-white/[0.04] border-white/10 text-zinc-400'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          active ? 'bg-cinemaOrange-400 shadow-[0_0_8px_#f97316]' : 'bg-zinc-500'
        }`}
      />
      {label}
    </span>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [xboxData, setXboxData] = useState(null);
  const [bestData, setBestData] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedItem, setSelectedItem] = useState(null);

  useEffect(() => {
    const base = import.meta.env.BASE_URL || '/';
    const bust = typeof __BUILD_ID__ !== 'undefined' ? `?v=${__BUILD_ID__}` : '';
    fetch(`${base}data/year_2026.json${bust}`, { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => setData(json))
      .catch((err) => setError(err.message));

    fetch(`${base}data/xbox_2026.json${bust}`, { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setXboxData(json);
      })
      .catch(() => {});

    fetch(`${base}data/best_by_year.json${bust}`, { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setBestData(json);
      })
      .catch(() => {});
  }, []);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-card rounded-3xl p-8 max-w-md text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-cinemaOrange-400 mx-auto" />
          <h1 className="font-display font-bold text-xl text-white">Couldn&apos;t load 2026 data</h1>
          <p className="text-sm text-zinc-400">
            Make sure you ran <code className="text-cinemaViolet-300">npm run data</code> to generate{' '}
            <code className="text-cinemaOrange-300">public/data/year_2026.json</code>. ({error})
          </p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-vo animate-pulse flex items-center justify-center shadow-glowViolet">
          <Play className="w-5 h-5 text-white fill-white" />
        </div>
        <div className="text-sm text-zinc-400 font-medium">Loading your 2026 Year in Review...</div>
      </div>
    );
  }

  const { meta, summary, highlights, traktInsights } = data;
  const topEpisode = highlights.topEpisodes[0];
  const topMovie = highlights.topMovies[0];
  const avgDeltaStr = summary.avgDelta >= 0 ? `+${summary.avgDelta.toFixed(2)}` : summary.avgDelta.toFixed(2);

  const pageThemeClass =
    activeTab === 'anime'
      ? 'app-theme-anime'
      : activeTab === 'tamil'
      ? 'app-theme-tamil'
      : activeTab === 'xbox'
      ? 'app-theme-xbox'
      : activeTab === 'best'
      ? 'app-theme-best'
      : 'app-theme-default';

  const headerBgStyle =
    activeTab === 'anime'
      ? { backgroundColor: 'rgba(18, 16, 26, 0.85)', borderColor: 'rgba(244, 114, 182, 0.18)' }
      : activeTab === 'tamil'
      ? { backgroundColor: 'rgba(15, 17, 26, 0.86)', borderColor: 'rgba(245, 158, 11, 0.2)' }
      : activeTab === 'xbox'
      ? { backgroundColor: 'rgba(10, 17, 13, 0.88)', borderColor: 'rgba(34, 197, 94, 0.22)' }
      : activeTab === 'best'
      ? { backgroundColor: 'rgba(11, 9, 18, 0.88)', borderColor: 'rgba(245, 158, 11, 0.24)' }
      : undefined;

  return (
    <div className={`min-h-screen flex flex-col app-shell ${pageThemeClass}`}>
      {/* Sticky sleek navigation header */}
      <header
        className="sticky top-0 z-40 border-b border-white/[0.08] bg-obsidian-950/75 backdrop-blur-xl transition-colors duration-300"
        style={headerBgStyle}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                activeTab === 'anime'
                  ? 'bg-gradient-anime'
                  : activeTab === 'tamil'
                  ? 'bg-gradient-tamil'
                  : activeTab === 'xbox'
                  ? 'bg-gradient-xbox'
                  : activeTab === 'best'
                  ? 'bg-gradient-gold'
                  : 'bg-gradient-vo shadow-glowViolet'
              }`}
            >
              <Play className="w-4 h-4 text-white fill-white ml-0.5" />
            </div>
            <div className="hidden sm:block">
              <div className="font-display font-bold text-sm text-white leading-tight">
                Year in Review
              </div>
              <div className="text-[11px] text-zinc-400 leading-tight">{meta.year} Screening Report</div>
            </div>
          </button>

          <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
            {TABS.map(({ id, label, icon: TabIcon }) => {
              const active = activeTab === id;
              const activeStyle =
                id === 'anime'
                  ? 'bg-gradient-anime text-[#12101A]'
                  : id === 'tamil'
                  ? 'bg-gradient-tamil text-white'
                  : id === 'xbox'
                  ? 'bg-gradient-xbox text-white'
                  : id === 'best'
                  ? 'bg-gradient-gold text-[#1C1304]'
                  : 'bg-gradient-vo text-white shadow-glowViolet';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    active ? activeStyle : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-2">
            <SourcePill label="IMDb CSV" active={meta.sources.imdb.enabled} detail={`${meta.sources.imdb.rowsYear} ratings in ${meta.year}`} />
            <SourcePill
              label="Trakt"
              active={meta.sources.trakt.enabled}
              detail={
                meta.sources.trakt.enabled
                  ? `Connected (@${meta.traktUsername})`
                  : 'Add TRAKT_CLIENT_ID & TRAKT_USERNAME to enrich watch history'
              }
            />
            <SourcePill
              label="TMDB Art"
              active={meta.sources.tmdb.enabled}
              detail={
                meta.sources.tmdb.enabled
                  ? `${meta.sources.tmdb.postersResolved} posters loaded`
                  : 'Add TMDB_API_KEY to fetch cover art'
              }
            />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        {/* Main Hero & KPIs (shown on main views; custom tabs render their own heroes) */}
        {activeTab !== 'shows' &&
          activeTab !== 'anime' &&
          activeTab !== 'tamil' &&
          activeTab !== 'xbox' &&
          activeTab !== 'best' && (
          <>
        {/* Hero section */}
        <section className="relative overflow-hidden rounded-3xl border border-white/10 p-6 sm:p-10 bg-obsidian-900/70 backdrop-blur-xl">
          <div className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-cinemaViolet-600/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-cinemaOrange-500/20 blur-3xl" />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-xs font-semibold text-orange-200">
                <Sparkles className="w-3.5 h-3.5 text-cinemaOrange-400" />
                {meta.year} Movies &amp; TV Wrapped
                {meta.traktUsername && <span className="text-zinc-400">· @{meta.traktUsername}</span>}
              </div>

              <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl tracking-tight text-white leading-[1.06]">
                A Year of{' '}
                <span className="text-gradient-vo">Unforgettable Screens</span>
              </h1>

              <p className="text-sm sm:text-base text-zinc-300 max-w-xl leading-relaxed">
                Explore <strong className="text-white">{summary.totalItems}</strong> movies, TV episodes, and series
                from {meta.year} — highlighting your highest-rated episodes, favorite films, genre habits, and
                biggest taste divergences against the IMDb community.
              </p>

              <div className="flex flex-wrap gap-2.5 pt-1">
                {summary.peakMonth && (
                  <div className="px-3.5 py-2 rounded-2xl bg-white/[0.05] border border-cinemaViolet-500/30 text-xs">
                    <span className="text-zinc-400">Peak Month: </span>
                    <strong className="text-violet-200">
                      {summary.peakMonth.label} ({summary.peakMonth.total})
                    </strong>
                  </div>
                )}
                <div className="px-3.5 py-2 rounded-2xl bg-white/[0.05] border border-cinemaOrange-500/30 text-xs">
                  <span className="text-zinc-400">Perfect 10s: </span>
                  <strong className="text-orange-200">{summary.perfectTens}</strong>
                </div>
                <div className="px-3.5 py-2 rounded-2xl bg-white/[0.05] border border-white/10 text-xs">
                  <span className="text-zinc-400">vs IMDb Avg: </span>
                  <strong className="text-white tabular-nums">{avgDeltaStr}</strong>
                </div>
              </div>

              {/* Mobile source pills */}
              <div className="flex lg:hidden flex-wrap gap-2 pt-1">
                <SourcePill label="IMDb CSV" active={meta.sources.imdb.enabled} />
                <SourcePill label="Trakt" active={meta.sources.trakt.enabled} />
                <SourcePill label="TMDB Art" active={meta.sources.tmdb.enabled} />
              </div>
            </div>

            {/* Hero spotlight poster trio */}
            <div className="lg:col-span-5 grid grid-cols-3 gap-3 items-end">
              {[topEpisode, topMovie, highlights.topEpisodes[1]].filter(Boolean).map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className={`group relative rounded-2xl overflow-hidden border border-white/15 shadow-2xl transition-transform duration-300 hover:-translate-y-1.5 text-left ${
                    idx === 1 ? 'aspect-[2/3] -translate-y-3 ring-2 ring-cinemaOrange-500/45 shadow-glowOrange' : 'aspect-[2/3]'
                  }`}
                  style={{ background: posterGradient(item.showTitle || item.title) }}
                >
                  {item.posterUrl || item.stillUrl ? (
                    <img
                      src={item.posterUrl || item.stillUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full p-2.5 flex flex-col justify-between bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.22),transparent_55%)]">
                      <span className="self-end px-1.5 py-0.5 rounded-full bg-black/45 text-[10px] font-bold text-white backdrop-blur-sm">
                        {item.yourRating}/10
                      </span>
                      <div>
                        <div className="text-[9px] uppercase tracking-wider text-orange-200 font-semibold truncate">
                          {idx === 0 ? 'Top Ep' : idx === 1 ? 'Top Film' : 'Standout'}
                        </div>
                        <div className="font-display font-bold text-xs text-white leading-tight line-clamp-3 mt-0.5">
                          {item.type === 'episode' && item.episodeTitle ? item.episodeTitle : item.title}
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/85 to-transparent" />
                  {(item.posterUrl || item.stillUrl) && (
                    <div className="absolute bottom-2 left-2 right-2">
                      <div className="flex items-center justify-between gap-1 text-[9px] uppercase tracking-wider font-bold">
                        <span className="text-orange-300">{item.yourRating}/10</span>
                        {(item.lastWatchedAt || item.date) && (
                          <span className="text-zinc-300 font-semibold normal-case">
                            {formatShortDate(item.lastWatchedAt || item.date)}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold text-white truncate">
                        {item.type === 'episode' && item.episodeTitle ? item.episodeTitle : item.title}
                      </div>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            icon={Layers}
            label="Total Logged"
            value={summary.totalItems}
            sub={`${summary.episodesCount} episodes · ${summary.moviesCount} movies · ${summary.seriesCount} series`}
            accent="violet"
          />
          <KpiCard
            icon={Clock}
            label="Total Screen Time"
            value={`${summary.totalHours}h`}
            sub={
              traktInsights
                ? `~${(summary.totalHours / 24).toFixed(1)} days · ${(traktInsights.totalWatchHours ?? (traktInsights.totalWatchMinutes / 60).toFixed(1))}h synced on Trakt`
                : `~${(summary.totalHours / 24).toFixed(1)} full days of screen time`
            }
            accent="orange"
          />
          <KpiCard
            icon={Star}
            label="Average Score"
            value={`${summary.avgYourRating.toFixed(2)}`}
            sub={`IMDb avg ${summary.avgImdbRating.toFixed(2)} · All-time ${summary.allTimeAvg.toFixed(2)}`}
            accent="both"
          />
          <KpiCard
            icon={Flame}
            label="9–10 Masterpieces"
            value={summary.ninesPlus}
            sub={`${summary.perfectTens} perfect 10s · ${summary.activeDays} active days`}
            accent="orange"
          />
        </section>
          </>
        )}

        {/* Tab content */}
        {activeTab === 'overview' && (
          <div className="space-y-10">
            {/* Highest Rated TV Episodes */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                    <Tv className="w-6 h-6 text-cinemaViolet-400" />
                    Highest Rated TV Episodes
                  </h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    Your top episodes of {meta.year}, ranked by your score and IMDb tie-breaker
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('top')}
                  className="text-xs font-semibold text-cinemaOrange-300 hover:text-orange-200 transition"
                >
                  View full leaderboard →
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {highlights.topEpisodes.slice(0, 5).map((item, idx) => (
                  <PosterCard key={item.id} item={item} rank={idx + 1} onClick={setSelectedItem} />
                ))}
              </div>
            </section>

            {/* Highest Rated Movies */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                    <Film className="w-6 h-6 text-cinemaOrange-400" />
                    Highest Rated Movies
                  </h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    The standout films that defined your {meta.year}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('top')}
                  className="text-xs font-semibold text-cinemaViolet-300 hover:text-violet-200 transition"
                >
                  See top 12 →
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {highlights.topMovies.slice(0, 5).map((item, idx) => (
                  <PosterCard key={item.id} item={item} rank={idx + 1} onClick={setSelectedItem} />
                ))}
              </div>
            </section>

            {/* Prominent Cover-Art Spotlights: Hidden Gems, Hot Takes, Lowest Rated (10 each) */}
            <TasteSpotlight year={meta.year} highlights={highlights} onSelectItem={setSelectedItem} />

            {/* Full Interactive Analytics right on Overview too! */}
            <section className="space-y-4">
              <div>
                <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                  <TrendingUp className="w-6 h-6 text-cinemaViolet-400" />
                  Charts &amp; Deep Stats
                </h2>
                <p className="text-sm text-zinc-400 mt-1">
                  Interactive breakdown of your viewing rhythm, ratings, genres, and hot takes
                </p>
              </div>
              <AnalyticsSection data={data} onSelectItem={setSelectedItem} />
            </section>

            {/* Trakt-enriched or subtle status callout */}
            {traktInsights ? (
              <section className="glass-card rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-cinemaOrange-400" />
                    Trakt Watch Insights
                  </h3>
                  {traktInsights.earliestWatchDate && (
                    <span className="text-xs text-zinc-400">
                      Trakt history: {traktInsights.earliestWatchDate} → {traktInsights.latestWatchDate}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-xs text-zinc-400">Trakt Plays</div>
                    <div className="font-display font-bold text-xl text-white mt-0.5 tabular-nums">
                      {traktInsights.totalPlays}{' '}
                      <span className="text-xs font-normal text-zinc-400">
                        ({traktInsights.totalWatchHours ?? (traktInsights.totalWatchMinutes / 60).toFixed(1)}h)
                      </span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-xs text-zinc-400">Unique Shows</div>
                    <div className="font-display font-bold text-xl text-cinemaViolet-300 mt-0.5 tabular-nums">
                      {traktInsights.uniqueShowsWatched}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-xs text-zinc-400">Rewatches</div>
                    <div className="font-display font-bold text-xl text-cinemaOrange-300 mt-0.5 tabular-nums">
                      {traktInsights.rewatchCount}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-xs text-zinc-400">Busiest Day</div>
                    <div className="font-display font-bold text-base text-white mt-1 tabular-nums">
                      {traktInsights.busiestDay
                        ? `${traktInsights.busiestDay.date} (${traktInsights.busiestDay.count})`
                        : '—'}
                    </div>
                  </div>
                </div>
              </section>
            ) : (
              <section className="rounded-2xl p-5 border border-dashed border-cinemaViolet-500/35 bg-cinemaViolet-500/[0.05] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Database className="w-5 h-5 text-cinemaOrange-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Ready for Trakt watch history &amp; TMDB cover art
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      Showing your live {meta.year} IMDb CSV ratings now. Add{' '}
                      <code className="text-violet-300">TRAKT_CLIENT_ID</code>,{' '}
                      <code className="text-violet-300">TRAKT_USERNAME</code>, and{' '}
                      <code className="text-orange-300">TMDB_API_KEY</code> to <code className="text-zinc-300">.env</code>{' '}
                      or GitHub Actions secrets and run <code className="text-zinc-300">npm run data</code> to automatically
                      populate full posters, backdrops, rewatches, and exact watch timestamps.
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === 'shows' && (
          <TvShowsView year={meta.year} shows={data.shows || []} />
        )}

        {activeTab === 'top' && (
          <div className="space-y-10">
            <section className="space-y-4">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                <Tv className="w-6 h-6 text-cinemaViolet-400" />
                Top 12 TV Episodes
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {highlights.topEpisodes.map((item, idx) => (
                  <PosterCard key={item.id} item={item} rank={idx + 1} onClick={setSelectedItem} compact />
                ))}
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                <Film className="w-6 h-6 text-cinemaOrange-400" />
                Top 12 Movies
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {highlights.topMovies.map((item, idx) => (
                  <PosterCard key={item.id} item={item} rank={idx + 1} onClick={setSelectedItem} compact />
                ))}
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Top Shows Rollup */}
              <div className="glass-card rounded-2xl p-5 sm:p-6">
                <h3 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-4">
                  <Award className="w-5 h-5 text-cinemaViolet-400" />
                  Top Shows by Episode Ratings
                </h3>
                <div className="space-y-2.5">
                  {highlights.topShows.slice(0, 8).map((show, idx) => (
                    <div
                      key={show.showTitle}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.07]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 text-xs font-bold text-zinc-400 tabular-nums">#{idx + 1}</span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{show.showTitle}</div>
                          <div className="text-xs text-zinc-400 truncate">
                            {show.episodeCount} ep{show.episodeCount > 1 ? 's' : ''} · {formatRuntime(show.minutes)}
                            {show.bestEpisode ? ` · Best: ${show.bestEpisode.title}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-cinemaViolet-500/20 text-violet-200 border border-cinemaViolet-400/35 tabular-nums">
                        {show.avgRating?.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Directors */}
              <div className="glass-card rounded-2xl p-5 sm:p-6">
                <h3 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-4">
                  <User className="w-5 h-5 text-cinemaOrange-400" />
                  Top Movie Directors
                </h3>
                <div className="space-y-2">
                  {highlights.topDirectors.slice(0, 8).map((dir) => (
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
            </div>

            {/* Full poster-art Top/Lowest 10 spotlights */}
            <TasteSpotlight year={meta.year} highlights={highlights} onSelectItem={setSelectedItem} />
          </div>
        )}

        {activeTab === 'anime' && (
          <CategoryView
            mode="anime"
            year={meta.year}
            items={data.items}
            tmdbEnabled={meta.sources.tmdb.enabled}
            onSelectItem={setSelectedItem}
          />
        )}

        {activeTab === 'tamil' && (
          <CategoryView
            mode="tamil"
            year={meta.year}
            items={data.items}
            tmdbEnabled={meta.sources.tmdb.enabled}
            onSelectItem={setSelectedItem}
          />
        )}

        {activeTab === 'xbox' && (
          <XboxView xboxData={xboxData} year={meta.year} />
        )}

        {activeTab === 'best' && (
          <BestByYearView bestData={bestData} />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsSection data={data} onSelectItem={setSelectedItem} />
        )}

        {activeTab === 'explorer' && (
          <TitleExplorer items={data.items} genres={data.genres} onSelectItem={setSelectedItem} />
        )}
      </main>

      <footer className="border-t border-white/[0.08] py-6 px-4 sm:px-6 text-center text-xs text-zinc-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            {meta.year} Year in Review · Data updated{' '}
            {new Date(meta.generatedAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
          <span>
            Powered by IMDb ratings, Trakt &amp; TMDB
            {meta.excludedGamesCount > 0 ? ` · ${meta.excludedGamesCount} video games excluded` : ''}
          </span>
        </div>
      </footer>

      <DetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />
    </div>
  );
}
