import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  Tv,
  Sparkles,
  Clock,
  Star,
  Calendar,
  Award,
  Layers,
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
  ArrowUp,
  ChevronRight,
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

const MEDIA_SUBTABS = [
  { id: 'overview', label: 'Overview', icon: Sparkles },
  { id: 'top', label: 'Top Rated', icon: Award },
  { id: 'shows', label: 'TV Shows', icon: Tv },
  { id: 'anime', label: 'Anime', icon: Tv2 },
  { id: 'tamil', label: 'Tamil', icon: Clapperboard },
  { id: 'analytics', label: 'Analytics', icon: BarChart2 },
  { id: 'explorer', label: 'All Titles', icon: Compass },
];

const VALID_MEDIA_TABS = new Set(MEDIA_SUBTABS.map((t) => t.id));

function parseRouteFromHash() {
  let hash = (window.location.hash || '').replace(/^#\/?/, '').toLowerCase();
  let year = null;
  const yearMatch = hash.match(/^(\d{4})(?:\/(.*))?$/);
  if (yearMatch) {
    year = Number(yearMatch[1]);
    hash = yearMatch[2] || '';
  }
  if (hash === 'xbox') return { year, section: 'xbox', subTab: 'overview' };
  if (hash === 'best' || hash === 'best-by-year') return { year: null, section: 'best', subTab: 'overview' };
  if (hash.startsWith('movies/')) {
    const sub = hash.slice('movies/'.length);
    if (VALID_MEDIA_TABS.has(sub)) return { year, section: 'media', subTab: sub };
  }
  if (VALID_MEDIA_TABS.has(hash)) return { year, section: 'media', subTab: hash };
  return { year, section: 'media', subTab: 'overview' };
}

function buildHash(section, subTab, year, defaultYear) {
  if (section === 'best') return '#best-by-year';
  const yearPrefix = year && defaultYear && year !== defaultYear ? `${year}/` : '';
  if (section === 'xbox') return `#${yearPrefix}xbox`;
  return subTab === 'overview' ? `#${yearPrefix}movies/overview` : `#${yearPrefix}movies/${subTab}`;
}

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

export default function App() {
  const initialRoute = parseRouteFromHash();
  const [availableYears, setAvailableYears] = useState([2026]);
  const [defaultYear, setDefaultYear] = useState(2026);
  const [selectedYear, setSelectedYear] = useState(initialRoute.year || 2026);
  const [manifestLoaded, setManifestLoaded] = useState(false);
  const [data, setData] = useState(null);
  const [xboxData, setXboxData] = useState(null);
  const [bestData, setBestData] = useState(null);
  const [loadingYear, setLoadingYear] = useState(false);
  const [error, setError] = useState(null);
  const [section, setSection] = useState(initialRoute.section); // 'media' | 'xbox' | 'best'
  const [mediaTab, setMediaTab] = useState(initialRoute.subTab);
  const [selectedItem, setSelectedItem] = useState(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const yearCacheRef = useRef({});

  // Load multi-year manifest + Best By Year archive once on startup
  useEffect(() => {
    const base = import.meta.env.BASE_URL || '/';
    const bust = typeof __BUILD_ID__ !== 'undefined' ? `?v=${__BUILD_ID__}` : '';

    fetch(`${base}data/years.json${bust}`, { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((manifest) => {
        const years =
          Array.isArray(manifest?.years) && manifest.years.length > 0
            ? manifest.years.map(Number).filter(Boolean).sort((a, b) => b - a)
            : [2026];
        const defYr = Number(manifest?.defaultYear) || years[0];
        setAvailableYears(years);
        setDefaultYear(defYr);
        const hashYear = parseRouteFromHash().year;
        setSelectedYear(hashYear && years.includes(hashYear) ? hashYear : defYr);
      })
      .catch(() => {
        setAvailableYears([2026]);
        setDefaultYear(2026);
        setSelectedYear(2026);
      })
      .finally(() => setManifestLoaded(true));

    fetch(`${base}data/best_by_year.json${bust}`, { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setBestData(json);
      })
      .catch(() => {});
  }, []);

  // Load Movies & TV + Xbox datasets for the selected year (with in-memory cache)
  useEffect(() => {
    if (!manifestLoaded) return;
    let cancelled = false;
    const base = import.meta.env.BASE_URL || '/';
    const bust = typeof __BUILD_ID__ !== 'undefined' ? `?v=${__BUILD_ID__}` : '';

    const cached = yearCacheRef.current[selectedYear];
    if (cached) {
      setData(cached.media);
      setXboxData(cached.xbox);
      setError(null);
      setLoadingYear(false);
      return;
    }

    setLoadingYear(true);
    setError(null);

    const mediaPromise = fetch(`${base}data/year_${selectedYear}.json${bust}`, { cache: 'no-cache' }).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
    const xboxPromise = fetch(`${base}data/xbox_${selectedYear}.json${bust}`, { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);

    Promise.all([mediaPromise, xboxPromise])
      .then(([mediaJson, xboxJson]) => {
        if (cancelled) return;
        yearCacheRef.current[selectedYear] = { media: mediaJson, xbox: xboxJson };
        setData(mediaJson);
        setXboxData(xboxJson);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingYear(false);
      });

    return () => {
      cancelled = true;
    };
  }, [manifestLoaded, selectedYear]);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseRouteFromHash();
      setSection(next.section);
      if (next.section === 'media') setMediaTab(next.subTab);
      if (next.year && availableYears.includes(next.year)) {
        setSelectedYear(next.year);
      } else if (!next.year && next.section !== 'best') {
        setSelectedYear(defaultYear);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [availableYears, defaultYear]);

  useEffect(() => {
    if (section === 'best') {
      const minY = bestData?.meta?.minYear || 2011;
      const maxY = bestData?.meta?.maxYear || 2025;
      document.title = `LOST Thanu · Best By Year (${minY}–${maxY})`;
    } else if (section === 'xbox') {
      document.title = `LOST Thanu · ${selectedYear} Xbox Year in Review`;
    } else {
      document.title = `LOST Thanu · ${selectedYear} Year in Review`;
    }
  }, [section, selectedYear, bestData]);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navigate = (nextSection, nextSubTab = mediaTab, nextYear = selectedYear) => {
    setSection(nextSection);
    if (nextSection === 'media') setMediaTab(nextSubTab);
    if (nextYear !== selectedYear) {
      setSelectedYear(nextYear);
      setSelectedItem(null);
    }
    const nextHash = buildHash(nextSection, nextSubTab, nextYear, defaultYear);
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-card rounded-3xl p-8 max-w-md text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-cinemaOrange-400 mx-auto" />
          <h1 className="font-display font-bold text-xl text-white">Couldn&apos;t load {selectedYear} data</h1>
          <p className="text-sm text-zinc-400">
            Make sure you ran <code className="text-cinemaViolet-300">npm run data</code> to generate{' '}
            <code className="text-cinemaOrange-300">public/data/year_{selectedYear}.json</code>. ({error})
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
        <div className="text-sm text-zinc-400 font-medium">Loading your {selectedYear} Year in Review...</div>
      </div>
    );
  }

  const { meta, summary, highlights, traktInsights } = data;
  const topEpisode = highlights.topEpisodes[0];
  const topMovie = highlights.topMovies[0];
  const avgDeltaStr =
    summary.avgDelta != null
      ? summary.avgDelta >= 0
        ? `+${summary.avgDelta.toFixed(2)}`
        : summary.avgDelta.toFixed(2)
      : '—';

  const pageThemeClass =
    section === 'xbox'
      ? 'app-theme-xbox'
      : section === 'best'
      ? 'app-theme-best'
      : mediaTab === 'anime'
      ? 'app-theme-anime'
      : mediaTab === 'tamil'
      ? 'app-theme-tamil'
      : 'app-theme-default';

  const headerBgStyle =
    section === 'xbox'
      ? { backgroundColor: 'rgba(10, 17, 13, 0.9)', borderColor: 'rgba(34, 197, 94, 0.22)' }
      : section === 'best'
      ? { backgroundColor: 'rgba(11, 9, 18, 0.9)', borderColor: 'rgba(245, 158, 11, 0.24)' }
      : mediaTab === 'anime'
      ? { backgroundColor: 'rgba(18, 16, 26, 0.9)', borderColor: 'rgba(244, 114, 182, 0.2)' }
      : mediaTab === 'tamil'
      ? { backgroundColor: 'rgba(15, 17, 26, 0.9)', borderColor: 'rgba(245, 158, 11, 0.22)' }
      : undefined;

  const brandSubtitle =
    section === 'xbox'
      ? `${meta.year} Xbox Achievements`
      : section === 'best'
      ? `${bestData?.meta?.minYear || 2011}–${bestData?.meta?.maxYear || 2025} Hall of Fame`
      : `${meta.year} Movies & TV`;

  const subTabCounts = {
    shows: data.shows?.length || null,
    anime: meta.animeCount || null,
    tamil: meta.tamilCount || null,
    explorer: summary.totalItems || null,
  };

  return (
    <div className={`min-h-screen flex flex-col app-shell ${pageThemeClass}`}>
      {/* Two-Tier Sticky Header: Clearly separates Movies & TV (Trakt/IMDb), Xbox, and Best By Year */}
      <header
        className="sticky top-0 z-40 border-b border-white/[0.08] bg-obsidian-950/85 backdrop-blur-xl transition-colors duration-300"
        style={headerBgStyle}
      >
        {/* Row 1: Brand + 3 Primary Worlds */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('media', 'overview')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                section === 'xbox'
                  ? 'bg-gradient-xbox'
                  : section === 'best'
                  ? 'bg-gradient-gold'
                  : mediaTab === 'anime'
                  ? 'bg-gradient-anime'
                  : mediaTab === 'tamil'
                  ? 'bg-gradient-tamil'
                  : 'bg-gradient-vo shadow-glowViolet'
              }`}
            >
              {section === 'xbox' ? (
                <Gamepad2 className="w-4 h-4 text-white" />
              ) : section === 'best' ? (
                <Crown className="w-4 h-4 text-[#1C1304]" />
              ) : (
                <Play className="w-4 h-4 text-white fill-white ml-0.5" />
              )}
            </div>
            <div className="hidden md:block">
              <div className="font-display font-bold text-sm text-white leading-tight">
                Year in Review
              </div>
              <div className="text-[11px] text-zinc-400 leading-tight">{brandSubtitle}</div>
            </div>
          </button>

          {/* Primary Pillar Switcher */}
          <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar">
            {/* Multi-Year Switcher (auto-appears once 2027+ is added alongside frozen 2026) */}
            {availableYears.length > 1 && section !== 'best' && (
              <div
                className="inline-flex items-center gap-0.5 p-1 rounded-full bg-white/[0.05] border border-white/10 shrink-0"
                role="group"
                aria-label="Select review year"
              >
                {availableYears.map((yr) => {
                  const active = yr === selectedYear;
                  return (
                    <button
                      key={yr}
                      type="button"
                      disabled={loadingYear && !active}
                      onClick={() => navigate(section, mediaTab, yr)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold tabular-nums transition ${
                        active
                          ? 'bg-white text-obsidian-950 shadow'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Annual Live Review Group: Movies & TV vs Xbox */}
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/[0.05] border border-white/10">
              <button
                type="button"
                onClick={() => navigate('media', mediaTab)}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                  section === 'media'
                    ? mediaTab === 'anime'
                      ? 'bg-gradient-anime text-[#12101A]'
                      : mediaTab === 'tamil'
                      ? 'bg-gradient-tamil text-white'
                      : 'bg-gradient-vo text-white shadow-glowViolet'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>Movies &amp; TV</span>
                {availableYears.length === 1 && (
                  <span className="hidden sm:inline text-[10px] opacity-80">{meta.year}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate('xbox')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                  section === 'xbox'
                    ? 'bg-gradient-xbox text-white shadow-[0_0_24px_-6px_rgba(34,197,94,0.6)]'
                    : 'text-zinc-300 hover:text-[#4ADE80]'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>Xbox</span>
                {availableYears.length === 1 && (
                  <span className="hidden sm:inline text-[10px] opacity-80">{meta.year}</span>
                )}
              </button>
            </div>

            {/* Visual Divider separating 2026 live trackers from the 2011–2025 Archive */}
            <span className="h-6 w-px bg-white/15 shrink-0 hidden sm:block" aria-hidden="true" />

            {/* Standalone Hall of Fame Pillar */}
            <button
              type="button"
              onClick={() => navigate('best')}
              className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap border transition shrink-0 ${
                section === 'best'
                  ? 'bg-gradient-gold text-[#1C1304] border-amber-200/70 shadow-[0_0_24px_-4px_rgba(245,158,11,0.55)]'
                  : 'bg-amber-400/[0.08] border-amber-400/35 text-amber-200 hover:bg-amber-400/15 hover:border-amber-300/60'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Best By Year</span>
              <span className="hidden lg:inline text-[10px] opacity-80 font-semibold">
                {bestData?.meta?.minYear || 2011}–{bestData?.meta?.maxYear || 2025}
              </span>
            </button>
          </div>
        </div>

        {/* Row 2: Movies & TV Sub-Navigation (cleanly tucked only under Movies & TV!) */}
        {section === 'media' && (
          <div className="border-t border-white/[0.06] bg-black/20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
              {MEDIA_SUBTABS.map(({ id, label, icon: TabIcon }) => {
                const active = mediaTab === id;
                const count = subTabCounts[id];
                const activeCls =
                  id === 'anime'
                    ? 'bg-[#F472B6]/20 text-[#F472B6] border-[#F472B6]/45'
                    : id === 'tamil'
                    ? 'bg-[#F59E0B]/20 text-[#F59E0B] border-[#F59E0B]/45'
                    : 'bg-white/12 text-white border-cinemaViolet-400/50';
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigate('media', id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition ${
                      active
                        ? activeCls
                        : 'border-transparent text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <TabIcon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                    {count != null && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                          active ? 'bg-black/30 opacity-90' : 'bg-white/[0.06] text-zinc-400'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        {/* ================= MOVIES & TV (2026) ================= */}
        {section === 'media' && (
          <>
            {/* Shared Hero & KPIs on Overview only (keeps Top Rated / Analytics / All Titles crisp and immediate!) */}
            {mediaTab === 'overview' && (
              <>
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
                        <strong className="text-white">{summary.totalItems}</strong> movies, TV episodes, and series
                        watched in {meta.year} — highlighting your highest-rated episodes, favorite films, hidden gems,
                        and boldest hot takes.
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
                    </div>

                    {/* Hero spotlight poster trio */}
                    <div className="lg:col-span-5 grid grid-cols-3 gap-3 items-end">
                      {[topEpisode, topMovie, highlights.topEpisodes[1]].filter(Boolean).map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className={`group relative rounded-2xl overflow-hidden border border-white/15 shadow-2xl transition-transform duration-300 hover:-translate-y-1.5 text-left ${
                            idx === 1
                              ? 'aspect-[2/3] -translate-y-3 ring-2 ring-cinemaOrange-500/45 shadow-glowOrange'
                              : 'aspect-[2/3]'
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
                    label="Titles Watched"
                    value={summary.totalItems}
                    sub={`${summary.episodesCount} episodes · ${summary.moviesCount} movies · ${summary.seriesCount} series`}
                    accent="violet"
                  />
                  <KpiCard
                    icon={Clock}
                    label="Total Screen Time"
                    value={`${summary.totalHours}h`}
                    sub={`~${(summary.totalHours / 24).toFixed(1)} full days watched in ${meta.year}`}
                    accent="orange"
                  />
                  <KpiCard
                    icon={Star}
                    label="Average Rating"
                    value={summary.avgYourRating != null ? summary.avgYourRating.toFixed(2) : '—'}
                    sub={`IMDb avg ${summary.avgImdbRating != null ? summary.avgImdbRating.toFixed(2) : '—'} · All-time ${summary.allTimeAvg != null ? summary.allTimeAvg.toFixed(2) : '—'}`}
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

                {/* Quick Jump Cards to Dedicated Sections */}
                <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <button
                    type="button"
                    onClick={() => navigate('media', 'shows')}
                    className="group text-left glass-card glass-card-hover rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-cinemaViolet-300 flex items-center gap-1.5">
                        <Tv className="w-3.5 h-3.5" /> TV Shows
                      </div>
                      <div className="font-display font-bold text-base text-white mt-0.5">
                        {data.shows?.length || 0} Ranked Series
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('media', 'anime')}
                    className="group text-left glass-card glass-card-hover rounded-2xl p-4 flex items-center justify-between gap-3 border-[#F472B6]/25"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#F472B6] flex items-center gap-1.5">
                        <Tv2 className="w-3.5 h-3.5" /> Anime
                      </div>
                      <div className="font-display font-bold text-base text-white mt-0.5">
                        {meta.animeCount || 0} Episodes &amp; Shows
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-[#F472B6] group-hover:translate-x-0.5 transition" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('media', 'tamil')}
                    className="group text-left glass-card glass-card-hover rounded-2xl p-4 flex items-center justify-between gap-3 border-[#F59E0B]/25"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#F59E0B] flex items-center gap-1.5">
                        <Clapperboard className="w-3.5 h-3.5" /> Tamil
                      </div>
                      <div className="font-display font-bold text-base text-white mt-0.5">
                        {meta.tamilCount || 0} Films &amp; Shows
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-[#F59E0B] group-hover:translate-x-0.5 transition" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('media', 'analytics')}
                    className="group text-left glass-card glass-card-hover rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-cinemaOrange-300 flex items-center gap-1.5">
                        <BarChart2 className="w-3.5 h-3.5" /> Analytics
                      </div>
                      <div className="font-display font-bold text-base text-white mt-0.5">
                        Charts &amp; Heatmap
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition" />
                  </button>
                </section>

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
                      onClick={() => navigate('media', 'top')}
                      className="text-xs font-semibold text-cinemaOrange-300 hover:text-orange-200 transition"
                    >
                      View Top 12 →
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
                      onClick={() => navigate('media', 'top')}
                      className="text-xs font-semibold text-cinemaViolet-300 hover:text-violet-200 transition"
                    >
                      View Top 12 →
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

                {/* Trakt Watch Insights + Most Binged */}
                {traktInsights && (
                  <section className="glass-card rounded-3xl p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                          <Calendar className="w-5 h-5 text-cinemaOrange-400" />
                          Trakt Watch Summary
                        </h3>
                        {traktInsights.earliestWatchDate && (
                          <p className="text-xs text-zinc-400 mt-0.5">
                            Full watch history synced from {formatShortDate(traktInsights.earliestWatchDate)} to{' '}
                            {formatShortDate(traktInsights.latestWatchDate)}, {meta.year}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('media', 'analytics')}
                        className="text-xs font-semibold text-cinemaViolet-300 hover:text-violet-200 transition"
                      >
                        Open Full Analytics →
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                      <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                        <div className="text-xs text-zinc-400">Total Plays</div>
                        <div className="font-display font-bold text-xl text-white mt-0.5 tabular-nums">
                          {traktInsights.totalPlays}{' '}
                          <span className="text-xs font-normal text-zinc-400">
                            ({traktInsights.totalWatchHours}h)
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
                        <div className="text-xs text-zinc-400">Best Streak</div>
                        <div className="font-display font-bold text-xl text-cinemaOrange-300 mt-0.5 tabular-nums">
                          {summary.longestStreak} days
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                        <div className="text-xs text-zinc-400">Busiest Day</div>
                        <div className="font-display font-bold text-base text-white mt-1 tabular-nums">
                          {traktInsights.busiestDay
                            ? `${formatShortDate(traktInsights.busiestDay.date)} (${traktInsights.busiestDay.count})`
                            : '—'}
                        </div>
                      </div>
                    </div>

                    {traktInsights.mostBingedShows?.length > 0 && (
                      <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="uppercase tracking-wider font-semibold text-zinc-400">
                            Most Watched Shows in {meta.year}
                          </span>
                          <button
                            type="button"
                            onClick={() => navigate('media', 'shows')}
                            className="text-cinemaOrange-300 hover:text-orange-200 font-semibold transition"
                          >
                            All {data.shows?.length || 0} Shows →
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {traktInsights.mostBingedShows.slice(0, 8).map((s) => (
                            <span
                              key={s.showTitle}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs bg-white/[0.04] border border-white/10 text-zinc-200"
                            >
                              <span className="font-semibold text-white">{s.showTitle}</span>
                              <span className="text-cinemaViolet-300 font-bold tabular-nums">
                                {s.episodes} eps
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                )}
              </>
            )}

            {mediaTab === 'top' && (
              <div className="space-y-10">
                <section className="space-y-4">
                  <div>
                    <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white flex items-center gap-2.5">
                      <Tv className="w-7 h-7 text-cinemaViolet-400" />
                      Top 12 TV Episodes
                    </h1>
                    <p className="text-sm text-zinc-400 mt-1">
                      Highest-rated episodes watched in {meta.year}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                    {highlights.topEpisodes.map((item, idx) => (
                      <PosterCard key={item.id} item={item} rank={idx + 1} onClick={setSelectedItem} compact />
                    ))}
                  </div>
                </section>

                <section className="space-y-4">
                  <div>
                    <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                      <Film className="w-6 h-6 text-cinemaOrange-400" />
                      Top 12 Movies
                    </h2>
                    <p className="text-sm text-zinc-400 mt-1">
                      Highest-rated movies watched in {meta.year}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                    {highlights.topMovies.map((item, idx) => (
                      <PosterCard key={item.id} item={item} rank={idx + 1} onClick={setSelectedItem} compact />
                    ))}
                  </div>
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="glass-card rounded-2xl p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                        <Award className="w-5 h-5 text-cinemaViolet-400" />
                        Top Shows by {meta.year} Episode Avg
                      </h3>
                      <button
                        type="button"
                        onClick={() => navigate('media', 'shows')}
                        className="text-xs font-semibold text-cinemaViolet-300 hover:text-violet-200 transition"
                      >
                        Full TV Shows tab →
                      </button>
                    </div>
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

                <TasteSpotlight year={meta.year} highlights={highlights} onSelectItem={setSelectedItem} />
              </div>
            )}

            {mediaTab === 'shows' && (
              <TvShowsView year={meta.year} shows={data.shows || []} />
            )}

            {mediaTab === 'anime' && (
              <CategoryView
                mode="anime"
                year={meta.year}
                items={data.items}
                tmdbEnabled={meta.sources.tmdb.enabled}
                onSelectItem={setSelectedItem}
              />
            )}

            {mediaTab === 'tamil' && (
              <CategoryView
                mode="tamil"
                year={meta.year}
                items={data.items}
                tmdbEnabled={meta.sources.tmdb.enabled}
                onSelectItem={setSelectedItem}
              />
            )}

            {mediaTab === 'analytics' && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white flex items-center gap-2.5">
                    <BarChart2 className="w-7 h-7 text-cinemaViolet-400" />
                    {meta.year} Movies &amp; TV Analytics
                  </h1>
                  <p className="text-sm text-zinc-400 mt-1">
                    Monthly rhythm, rating distribution vs all-time history, activity heatmap, genres, and IMDb comparisons
                  </p>
                </div>
                <AnalyticsSection data={data} onSelectItem={setSelectedItem} />
              </div>
            )}

            {mediaTab === 'explorer' && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white flex items-center gap-2.5">
                    <Compass className="w-7 h-7 text-cinemaOrange-400" />
                    All {meta.year} Titles
                  </h1>
                  <p className="text-sm text-zinc-400 mt-1">
                    Search, filter, and sort all {summary.totalItems} movies, episodes, and series watched or rated in {meta.year}
                  </p>
                </div>
                <TitleExplorer items={data.items} genres={data.genres} onSelectItem={setSelectedItem} />
              </div>
            )}
          </>
        )}

        {/* ================= XBOX (2026) ================= */}
        {section === 'xbox' && (
          <XboxView xboxData={xboxData} year={meta.year} />
        )}

        {/* ================= BEST BY YEAR (2011–2025) ================= */}
        {section === 'best' && (
          <BestByYearView bestData={bestData} />
        )}
      </main>

      <footer className="border-t border-white/[0.08] py-6 px-4 sm:px-6 text-xs text-zinc-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            LOST Thanu · Year in Review · Updated{' '}
            {new Date(meta.generatedAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
          <span>Powered by Trakt, IMDb, TMDB &amp; Xbox Live</span>
        </div>
      </footer>

      {/* Floating Scroll-to-Top Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          className="fixed bottom-5 right-5 z-40 p-3 rounded-full bg-obsidian-900/90 hover:bg-obsidian-800 text-white border border-white/15 shadow-2xl backdrop-blur-md transition hover:-translate-y-0.5"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      <DetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />
    </div>
  );
}
