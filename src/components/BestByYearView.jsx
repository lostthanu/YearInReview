import React, { useMemo, useState } from 'react';
import {
  Crown,
  Trophy,
  Medal,
  Gamepad2,
  Film,
  Tv,
  Tv2,
  Sparkles,
  Flame,
  Star,
  AlertTriangle,
  ExternalLink,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { formatDate, posterGradient } from '../utils/format.js';

const CATEGORY_META = {
  games: { icon: Gamepad2, color: '#4ADE80', label: 'Best Games' },
  proudest: { icon: Trophy, color: '#FACC15', label: 'Proudest Completion' },
  movies: { icon: Film, color: '#FB923C', label: 'Best Movies' },
  tv: { icon: Tv, color: '#A855F7', label: 'Best TV Shows' },
  anime: { icon: Tv2, color: '#F472B6', label: 'Best Anime' },
  arcade: { icon: Gamepad2, color: '#38BDF8', label: 'Best Arcade Game' },
  wp: { icon: Gamepad2, color: '#60A5FA', label: 'Best Windows Phone Game' },
  disappointment: { icon: AlertTriangle, color: '#F87171', label: 'Biggest Disappointment' },
};

function toHttps(url) {
  if (!url || typeof url !== 'string') return url;
  return url.replace(/^http:\/\//i, 'https://');
}

function CoverImg({ src, alt, className }) {
  const [failed, setFailed] = useState(false);
  const safeSrc = toHttps(src);
  if (!safeSrc || failed) return null;
  return (
    <img
      src={safeSrc}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function MedalCoverCard({ item, mediaType, yearTag = null, isDisappointment = false }) {
  const rank = item.rank;
  const isGold = rank === 1 && !isDisappointment;
  const isSilver = rank === 2 && !isDisappointment;
  const isBronze = rank === 3 && !isDisappointment;

  const frameClass = isGold
    ? 'medal-frame-gold p-[3px]'
    : isSilver
    ? 'medal-frame-silver p-[3px]'
    : isBronze
    ? 'medal-frame-bronze p-[3px]'
    : isDisappointment
    ? 'bg-gradient-to-br from-red-500/60 to-red-950/60 p-[2px]'
    : 'bg-white/10 p-[1px]';

  const medalBadge = isGold
    ? {
        bg: 'linear-gradient(135deg, #FEF08A, #F59E0B)',
        text: '#1C1304',
        label: yearTag ? `${yearTag} · #1` : '#1 GOLD',
        Icon: Crown,
      }
    : isSilver
    ? {
        bg: 'linear-gradient(135deg, #F8FAFC, #94A3B8)',
        text: '#0F172A',
        label: '#2 SILVER',
        Icon: Medal,
      }
    : isBronze
    ? {
        bg: 'linear-gradient(135deg, #FDBA74, #B45309)',
        text: '#FFF7ED',
        label: '#3 BRONZE',
        Icon: Medal,
      }
    : isDisappointment
    ? {
        bg: 'rgba(185, 28, 28, 0.9)',
        text: '#FEE2E2',
        label: 'LET-DOWN',
        Icon: AlertTriangle,
      }
    : {
        bg: 'rgba(15, 13, 26, 0.85)',
        text: '#E4E4E7',
        label: `#${rank}`,
        Icon: null,
      };

  const aspectClass = mediaType === 'game' ? 'aspect-[3/4]' : 'aspect-[2/3]';
  const BadgeIcon = medalBadge.Icon;

  const cardInner = (
    <div className="rounded-[17px] overflow-hidden bg-[#120F1D] flex flex-col h-full">
      <div
        className={`relative w-full overflow-hidden ${aspectClass}`}
        style={{ background: posterGradient(item.title) }}
      >
        <div className="w-full h-full p-4 flex flex-col justify-end bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.2),transparent_55%)]">
          <div className="font-display font-bold text-white text-base leading-tight drop-shadow">
            {item.title}
          </div>
        </div>
        {item.posterUrl && (
          <CoverImg
            src={item.posterUrl}
            alt={item.title}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

        {/* Medal Ribbon Top-Left */}
        <div
          className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider shadow-lg"
          style={{ background: medalBadge.bg, color: medalBadge.text }}
        >
          {BadgeIcon && <BadgeIcon className="w-3 h-3" />}
          {medalBadge.label}
        </div>

        {/* IMDb Personal Score if available */}
        {item.yourRating && (
          <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[11px] font-extrabold text-amber-300 backdrop-blur-sm tabular-nums">
            <Star className="w-2.5 h-2.5 fill-amber-300" />
            {item.yourRating}
          </div>
        )}

        {/* Note pill if blog post had commentary */}
        {item.note && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5">
            <span className="inline-block px-2 py-0.5 rounded-md bg-black/75 border border-white/10 text-[10px] font-medium text-amber-200 backdrop-blur-sm line-clamp-2">
              {item.note}
            </span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3.5 flex-1 flex flex-col justify-between bg-[#141120]">
        <div>
          <div
            className={`font-display font-bold text-sm leading-snug line-clamp-2 ${
              isGold ? 'text-amber-200' : isSilver ? 'text-slate-100' : isBronze ? 'text-orange-200' : 'text-zinc-100'
            }`}
          >
            {item.title}
          </div>
        </div>
        {item.imdbUrl && (
          <div className="mt-2 pt-2 border-t border-white/[0.07] flex items-center justify-between text-[11px] text-zinc-400">
            <span>{item.imdbRating ? `IMDb ${item.imdbRating.toFixed(1)}` : 'IMDb'}</span>
            <ExternalLink className="w-3 h-3 opacity-60 group-hover:opacity-100" />
          </div>
        )}
      </div>
    </div>
  );

  if (item.imdbUrl) {
    return (
      <a
        href={item.imdbUrl}
        target="_blank"
        rel="noreferrer"
        className={`group block rounded-[20px] transition-transform duration-300 hover:-translate-y-1.5 h-full ${frameClass}`}
      >
        {cardInner}
      </a>
    );
  }

  return (
    <div className={`group rounded-[20px] transition-transform duration-300 hover:-translate-y-1.5 h-full ${frameClass}`}>
      {cardInner}
    </div>
  );
}

function CategoryPodiumBlock({ category }) {
  const meta = CATEGORY_META[category.id] || { icon: Sparkles, color: '#F59E0B', label: category.label };
  const Icon = meta.icon;
  const isDisappointment = category.id === 'disappointment';

  const topThree = category.items.filter((i) => i.rank <= 3);
  const runnersUp = category.items.filter((i) => i.rank > 3);

  return (
    <section className="glass-card rounded-3xl p-5 sm:p-7 border border-white/10 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display font-bold text-xl sm:text-2xl text-white flex items-center gap-2.5">
          <span
            className="p-2 rounded-xl border border-white/15 bg-white/[0.05]"
            style={{ color: meta.color }}
          >
            <Icon className="w-5 h-5" />
          </span>
          {category.label}
        </h3>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
          {topThree.some((i) => i.rank === 1) && !isDisappointment && (
            <span className="px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-200 border border-amber-400/35">
              Gold
            </span>
          )}
          {topThree.some((i) => i.rank === 2) && (
            <span className="px-2 py-0.5 rounded-full bg-slate-300/15 text-slate-200 border border-slate-300/35">
              Silver
            </span>
          )}
          {topThree.some((i) => i.rank === 3) && (
            <span className="px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-200 border border-orange-500/35">
              Bronze
            </span>
          )}
        </div>
      </div>

      {/* Top 1–3 Podium with Metallic Gold / Silver / Bronze Frames */}
      <div
        className={`grid gap-4 sm:gap-5 ${
          topThree.length === 1
            ? 'grid-cols-1 max-w-[260px]'
            : topThree.length === 2
            ? 'grid-cols-2 max-w-[540px]'
            : 'grid-cols-1 sm:grid-cols-3 max-w-4xl'
        }`}
      >
        {topThree.map((item, idx) => (
          <MedalCoverCard
            key={`${item.title}-${idx}`}
            item={item}
            mediaType={category.mediaType}
            isDisappointment={isDisappointment}
          />
        ))}
      </div>

      {/* Runners-Up (#4–#10) — Prominent Vertical Cover-Art Cards */}
      {runnersUp.length > 0 && (
        <div className="pt-5 border-t border-white/[0.08] space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs uppercase tracking-wider font-bold text-zinc-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300/80" />
              Also Ranked (#4 – #{runnersUp[runnersUp.length - 1].rank})
            </span>
            <span className="text-[11px] text-zinc-500 tabular-nums">
              {runnersUp.length} title{runnersUp.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
            {runnersUp.map((item, idx) => (
              <MedalCoverCard
                key={`${item.rank}-${item.title}-${idx}`}
                item={item}
                mediaType={category.mediaType}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default function BestByYearView({ bestData }) {
  const years = bestData?.years || [];
  const [viewMode, setViewMode] = useState('year'); // 'year' | 'gold_timeline'
  const [selectedYear, setSelectedYear] = useState(years[0]?.year || 2025);
  const [catFilter, setCatFilter] = useState('all'); // 'all' | 'games' | 'proudest' | 'movies' | 'tv' | 'anime'
  const [timelineCat, setTimelineCat] = useState('games');

  const activeYearData = useMemo(
    () => years.find((y) => y.year === selectedYear) || years[0] || null,
    [years, selectedYear]
  );

  const visibleCategories = useMemo(() => {
    if (!activeYearData) return [];
    if (catFilter === 'most_wanted') return [];
    if (catFilter === 'all') return activeYearData.categories;
    return activeYearData.categories.filter((c) => c.id === catFilter);
  }, [activeYearData, catFilter]);

  const showMostWanted =
    Boolean(activeYearData?.mostWantedItems?.length || activeYearData?.mostWanted?.length) &&
    (catFilter === 'all' || catFilter === 'most_wanted');

  const goldTimeline = useMemo(() => {
    const entries = [];
    for (const yr of years) {
      const cat = yr.categories.find((c) => c.id === timelineCat);
      if (!cat) continue;
      for (const item of cat.items.filter((i) => i.rank === 1)) {
        entries.push({ year: yr.year, mediaType: cat.mediaType, item });
      }
    }
    return entries;
  }, [years, timelineCat]);

  if (!bestData || years.length === 0) {
    return (
      <div className="glass-card rounded-3xl p-10 text-center text-zinc-400">
        Loading Best By Year archive...
      </div>
    );
  }

  const { meta, repeatFavorites = [] } = bestData;

  return (
    <div className="space-y-8 text-[#F8FAFC]">
      {/* Hall of Fame Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-400/30 p-6 sm:p-8 bg-[#14101D]/90 backdrop-blur-xl">
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-amber-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-slate-300/10 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 text-xs font-bold uppercase tracking-wider text-amber-200">
              <Crown className="w-3.5 h-3.5" />
              Hall of Fame · {meta.minYear}–{meta.maxYear}
            </span>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl text-white">
              Best By <span className="text-gradient-gold">Year Archive</span>
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              {meta.yearsCount} years of your annual favorites from {meta.minYear} to {meta.maxYear} —
              showcased with <strong className="text-amber-300">Gold</strong>,{' '}
              <strong className="text-slate-200">Silver</strong>, and{' '}
              <strong className="text-orange-300">Bronze</strong> cover-art podium frames.
            </p>
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            <div className="inline-flex rounded-full p-1 bg-white/[0.05] border border-white/10 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('year')}
                className={`px-4 py-1.5 rounded-full transition ${
                  viewMode === 'year'
                    ? 'bg-gradient-gold text-[#1C1304] font-bold'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Browse by Year
              </button>
              <button
                type="button"
                onClick={() => setViewMode('gold_timeline')}
                className={`px-4 py-1.5 rounded-full transition ${
                  viewMode === 'gold_timeline'
                    ? 'bg-gradient-gold text-[#1C1304] font-bold'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                All #1 Gold Winners
              </button>
            </div>
            <div className="flex items-center justify-end gap-3 text-xs text-zinc-400 tabular-nums">
              <span>
                <strong className="text-amber-300">{meta.yearsCount}</strong> years
              </span>
              <span>·</span>
              <span>
                <strong className="text-white">{meta.totalPicks}</strong> ranked picks
              </span>
              <span>·</span>
              <span>
                <strong className="text-amber-200">{meta.goldCount}</strong> golds
              </span>
            </div>
          </div>
        </div>
      </section>

      {viewMode === 'year' ? (
        <>
          {/* Year Selector Strip */}
          <div className="glass-card rounded-2xl p-3.5 sm:p-4 space-y-3">
            <div className="flex items-center gap-2">
              {(() => {
                const idx = years.findIndex((y) => y.year === activeYearData?.year);
                const newerYear = idx > 0 ? years[idx - 1]?.year : null;
                const olderYear = idx >= 0 && idx < years.length - 1 ? years[idx + 1]?.year : null;
                return (
                  <>
                    <button
                      type="button"
                      disabled={!newerYear}
                      onClick={() => newerYear && setSelectedYear(newerYear)}
                      aria-label="Newer year"
                      title={newerYear ? `Go to ${newerYear}` : 'Latest year'}
                      className="p-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-zinc-300 hover:text-white hover:border-amber-400/40 disabled:opacity-30 disabled:pointer-events-none shrink-0 transition"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-1">
                      {years.map((yr) => {
                        const active = yr.year === activeYearData?.year;
                        return (
                          <button
                            key={yr.year}
                            type="button"
                            onClick={() => setSelectedYear(yr.year)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold tabular-nums transition shrink-0 border ${
                              active
                                ? 'bg-gradient-gold text-[#1C1304] border-amber-200/70 shadow-[0_0_20px_-4px_rgba(245,158,11,0.6)]'
                                : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white hover:border-amber-400/40'
                            }`}
                          >
                            {yr.year}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      disabled={!olderYear}
                      onClick={() => olderYear && setSelectedYear(olderYear)}
                      aria-label="Older year"
                      title={olderYear ? `Go to ${olderYear}` : 'Earliest year'}
                      className="p-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-zinc-300 hover:text-white hover:border-amber-400/40 disabled:opacity-30 disabled:pointer-events-none shrink-0 transition"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                );
              })()}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07] text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: 'All Categories' },
                  { id: 'games', label: 'Games' },
                  { id: 'proudest', label: 'Proudest Completion' },
                  { id: 'movies', label: 'Movies' },
                  { id: 'tv', label: 'TV Shows' },
                  { id: 'anime', label: 'Anime' },
                  { id: 'most_wanted', label: 'Most Wanted' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCatFilter(c.id)}
                    className={`px-2.5 py-1 rounded-full font-semibold border transition ${
                      catFilter === c.id
                        ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                        : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              {activeYearData?.postedDate && (
                <span className="inline-flex items-center gap-1 text-zinc-400">
                  <Calendar className="w-3.5 h-3.5 text-amber-300" />
                  Posted {formatDate(activeYearData.postedDate)}
                </span>
              )}
            </div>
          </div>

          {/* Selected Year's Category Podiums */}
          {activeYearData && (
            <div className="space-y-6">
              {visibleCategories.length > 0 ? (
                visibleCategories.map((cat) => (
                  <CategoryPodiumBlock key={`${activeYearData.year}-${cat.id}`} category={cat} />
                ))
              ) : !showMostWanted ? (
                <div className="glass-card rounded-2xl p-8 text-center text-sm text-zinc-400">
                  No entries in that category for {activeYearData.year}. Switch to &quot;All Categories&quot; to view all picks from {activeYearData.year}.
                </div>
              ) : null}

              {/* Most Wanted Next Year — Cover Art Cards with Release Date */}
              {showMostWanted && (
                <section className="glass-card rounded-3xl p-5 sm:p-7 border border-amber-400/20 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-xl sm:text-2xl text-white flex items-center gap-2.5">
                      <span className="p-2 rounded-xl border border-amber-400/35 bg-amber-400/10 text-amber-300">
                        <Flame className="w-5 h-5" />
                      </span>
                      Most Wanted for {activeYearData.year + 1}
                    </h3>
                    <span className="text-xs text-zinc-400 tabular-nums">
                      {(activeYearData.mostWantedItems || activeYearData.mostWanted).length} hyped games
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
                    {(
                      activeYearData.mostWantedItems ||
                      activeYearData.mostWanted.map((t) => ({ title: t }))
                    ).map((mw) => {
                      const isCancelled = mw.releaseDate && /cancelled/i.test(mw.releaseDate);
                      return (
                        <div
                          key={mw.title}
                          className="group glass-card glass-card-hover rounded-2xl overflow-hidden flex flex-col border border-white/10"
                        >
                          <div
                            className="relative aspect-[3/4] w-full overflow-hidden"
                            style={{ background: posterGradient(mw.title) }}
                          >
                            <div className="w-full h-full p-3.5 flex flex-col justify-end bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.2),transparent_55%)]">
                              <div className="font-display font-bold text-sm text-white leading-tight drop-shadow">
                                {mw.title}
                              </div>
                            </div>
                            {mw.posterUrl && (
                              <CoverImg
                                src={mw.posterUrl}
                                alt={mw.title}
                                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                            )}

                            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

                            {mw.yourRating && (
                              <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-black/75 border border-amber-400/40 text-[10px] font-bold text-amber-300 backdrop-blur-sm">
                                <Star className="w-2.5 h-2.5 fill-amber-300" />
                                {mw.yourRating}
                              </span>
                            )}

                            {mw.releaseDate && (
                              <div className="absolute bottom-2 left-2 right-2 flex">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-sm border truncate ${
                                    isCancelled
                                      ? 'bg-red-950/85 border-red-500/50 text-red-200'
                                      : 'bg-black/75 border-amber-400/35 text-amber-200'
                                  }`}
                                >
                                  <Calendar className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate">{mw.releaseDate}</span>
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="p-3 bg-[#141120] flex-1 flex flex-col justify-between">
                            <div className="font-display font-semibold text-xs sm:text-sm text-zinc-100 group-hover:text-amber-200 transition line-clamp-2 leading-snug">
                              {mw.title}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      ) : (
        /* Gold Winners Across All 15 Years */
        <section className="space-y-5">
          <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[
                { id: 'games', label: 'Best Games (#1)' },
                { id: 'proudest', label: 'Proudest Completions' },
                { id: 'movies', label: 'Best Movies (#1)' },
                { id: 'tv', label: 'Best TV Shows (#1)' },
                { id: 'anime', label: 'Best Anime (#1)' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setTimelineCat(c.id)}
                  className={`px-3.5 py-1.5 rounded-full font-bold border transition ${
                    timelineCat === c.id
                      ? 'bg-gradient-gold text-[#1C1304] border-amber-200/70'
                      : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-zinc-400 tabular-nums">
              {goldTimeline.length} Gold winners
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
            {goldTimeline.map(({ year, mediaType, item }, idx) => (
              <MedalCoverCard
                key={`${year}-${item.title}-${idx}`}
                item={item}
                mediaType={mediaType}
                yearTag={year}
              />
            ))}
          </div>
        </section>
      )}

      {/* All-Time Repeat Legends (2011–2025) */}
      {repeatFavorites.length > 0 && (
        <section className="glass-card rounded-3xl p-5 sm:p-6 border border-amber-400/20 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-300" />
                Multi-Year Legends ({meta.minYear}–{meta.maxYear})
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Titles that earned a spot on your Best By Year lists across multiple years
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {repeatFavorites.map((fav) => (
              <div
                key={`${fav.mediaType}-${fav.title}`}
                className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08]"
              >
                <div
                  className="w-11 h-16 rounded-lg overflow-hidden shrink-0 border border-amber-400/30"
                  style={{ background: posterGradient(fav.title) }}
                >
                  {fav.posterUrl && (
                    <img src={fav.posterUrl} alt={fav.title} loading="lazy" className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-white truncate">{fav.title}</div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    {fav.years.sort((a, b) => a - b).join(', ')}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-white/[0.07] text-zinc-200 font-bold tabular-nums">
                      {fav.count}× listed
                    </span>
                    {fav.golds > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-bold tabular-nums">
                        {fav.golds}× Gold
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
