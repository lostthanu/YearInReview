import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  Gamepad2,
  Trophy,
  Flame,
  Gem,
  Calendar,
  BarChart3,
  CheckCircle2,
  Search,
  Grid,
  List,
  X,
  Star,
  Sparkles,
  Award,
  Monitor,
  Clock,
  Lock,
} from 'lucide-react';
import { formatDate, formatShortDate } from '../utils/format.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const XBOX_TOOLTIP = {
  backgroundColor: '#121C16',
  border: '1px solid rgba(34, 197, 94, 0.42)',
  borderRadius: '14px',
  boxShadow: '0 16px 36px rgba(0, 0, 0, 0.6)',
  padding: '10px 14px',
  fontSize: '12px',
  color: '#F8FAFC',
};

function heatColor(count) {
  if (!count) return 'rgba(255, 255, 255, 0.045)';
  if (count === 1) return '#14532D';
  if (count <= 3) return '#15803D';
  if (count <= 6) return '#22C55E';
  if (count <= 10) return '#4ADE80';
  return '#A3E635';
}

function XboxHeatmap({ year, heatmap = [], activeDays = 0, longestStreak = 0, streakRange }) {
  const { weeks, monthMarkers } = useMemo(() => {
    const map = new Map(heatmap.map((h) => [h.date, h]));
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year, 11, 31));

    const startDay = (start.getUTCDay() + 6) % 7;
    const cursor = new Date(start);
    cursor.setUTCDate(cursor.getUTCDate() - startDay);

    const grid = [];
    const markers = [];
    let lastMonth = -1;

    while (cursor <= end || grid.length === 0 || (cursor.getUTCDay() + 6) % 7 !== 0) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const iso = cursor.toISOString().slice(0, 10);
        const inYear = cursor.getUTCFullYear() === year;
        const m = cursor.getUTCMonth();
        if (inYear && m !== lastMonth && d === 0) {
          markers.push({ weekIdx: grid.length, label: MONTHS[m] });
          lastMonth = m;
        } else if (
          inYear &&
          m !== lastMonth &&
          cursor.getUTCDate() === 1 &&
          markers.every((x) => x.label !== MONTHS[m])
        ) {
          markers.push({ weekIdx: grid.length, label: MONTHS[m] });
          lastMonth = m;
        }
        const entry = inYear ? map.get(iso) : null;
        week.push({
          date: iso,
          inYear,
          count: entry?.count || 0,
          gamerscore: entry?.gamerscore || 0,
          games: entry?.games || [],
        });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
      grid.push(week);
      if (grid.length > 54) break;
    }

    return { weeks: grid, monthMarkers: markers };
  }, [year, heatmap]);

  return (
    <div className="glass-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#4ADE80]" />
            {year} Achievement Heatmap
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Every day you unlocked an Xbox achievement across {year}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-200">
            <span className="font-bold text-[#4ADE80] tabular-nums">{activeDays}</span> active days
          </div>
          <div
            className="px-2.5 py-1 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 text-emerald-200"
            title={streakRange || ''}
          >
            Best streak: <span className="font-bold tabular-nums">{longestStreak}d</span>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="min-w-[680px]">
          <div className="grid grid-flow-col auto-cols-[12px] gap-[3px] pl-7 mb-1.5 relative h-4">
            {weeks.map((_, wi) => {
              const marker = monthMarkers.find((m) => m.weekIdx === wi);
              return (
                <div key={wi} className="text-[10px] text-zinc-400 overflow-visible whitespace-nowrap">
                  {marker ? marker.label : ''}
                </div>
              );
            })}
          </div>

          <div className="flex gap-[3px]">
            <div className="flex flex-col gap-[3px] w-6 text-[10px] text-zinc-500 pr-1">
              <span className="h-[12px] leading-[12px]">M</span>
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]">W</span>
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]">F</span>
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]" />
            </div>
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-[3px]">
                {week.map((day) => (
                  <div
                    key={day.date}
                    title={
                      !day.inYear
                        ? ''
                        : day.count
                        ? `${day.date} — ${day.count} achievement${day.count > 1 ? 's' : ''} (+${day.gamerscore} G)\n${day.games.join(', ')}`
                        : `${day.date} — no unlocks`
                    }
                    className={`w-[12px] h-[12px] rounded-[3px] transition-transform ${
                      day.inYear ? 'hover:scale-125 hover:ring-1 hover:ring-white/60 cursor-default' : 'opacity-0'
                    }`}
                    style={{ backgroundColor: day.inYear ? heatColor(day.count) : 'transparent' }}
                  />
                ))}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-1.5 mt-3 text-[11px] text-zinc-400">
            <span>Less</span>
            {[0, 1, 2, 5, 8, 12].map((lvl) => (
              <span
                key={lvl}
                className="w-[11px] h-[11px] rounded-[2px] border border-white/10"
                style={{ backgroundColor: heatColor(lvl) }}
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function GameDetailModal({ game, year, onClose }) {
  useEffect(() => {
    if (!game) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [game, onClose]);

  if (!game) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-2xl rounded-3xl overflow-hidden border border-[#22C55E]/35 bg-[#0F1813] shadow-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Banner */}
        <div className="relative h-44 sm:h-52 shrink-0 overflow-hidden bg-gradient-to-br from-[#107C10] via-[#121C16] to-[#0A110D]">
          {game.displayImage && (
            <img
              src={game.displayImage}
              alt={game.name}
              className="w-full h-full object-cover opacity-75"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F1813] via-[#0F1813]/55 to-black/25" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 p-2 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/15 backdrop-blur-md transition"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-4 left-5 right-5">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              {game.isCompleted && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#22C55E]/25 border border-[#4ADE80]/50 text-[11px] font-bold text-[#4ADE80]">
                  <CheckCircle2 className="w-3 h-3" />
                  100% Completed
                </span>
              )}
              {game.devices?.slice(0, 2).map((d) => (
                <span
                  key={d}
                  className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-zinc-200"
                >
                  {d}
                </span>
              ))}
              {game.imdbRating?.yourRating && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-[11px] font-bold text-amber-200">
                  <Star className="w-3 h-3 fill-amber-300" />
                  Your IMDb: {game.imdbRating.yourRating}/10
                </span>
              )}
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-white leading-tight">
              {game.name}
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Progress bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">
                Overall Completion ({game.currentAchievements}/{game.totalAchievements} achievements)
              </span>
              <span className="font-bold text-[#4ADE80] tabular-nums">{game.progressPercentage}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-xbox"
                style={{ width: `${Math.min(100, game.progressPercentage)}%` }}
              />
            </div>
          </div>

          {/* Stat tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl p-3 bg-white/[0.04] border border-[#22C55E]/30">
              <div className="text-[11px] text-zinc-400">{year} Gamerscore</div>
              <div className="text-xl font-extrabold text-[#4ADE80] mt-0.5 tabular-nums">
                +{game.yearGamerscore.toLocaleString()} G
              </div>
            </div>
            <div className="rounded-2xl p-3 bg-white/[0.04] border border-white/10">
              <div className="text-[11px] text-zinc-400">{year} Unlocks</div>
              <div className="text-xl font-extrabold text-white mt-0.5 tabular-nums">
                {game.yearAchievementsCount}
              </div>
            </div>
            <div className="rounded-2xl p-3 bg-white/[0.04] border border-amber-400/30">
              <div className="text-[11px] text-zinc-400">Rare in {year}</div>
              <div className="text-xl font-extrabold text-amber-300 mt-0.5 tabular-nums">
                {game.yearRareCount}
              </div>
            </div>
            <div className="rounded-2xl p-3 bg-white/[0.04] border border-white/10">
              <div className="text-[11px] text-zinc-400">Total GS</div>
              <div className="text-xl font-extrabold text-white mt-0.5 tabular-nums">
                {game.currentGamerscore}/{game.totalGamerscore}
              </div>
            </div>
          </div>

          {/* 2026 Unlocked Achievements */}
          {game.yearAchievements?.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="uppercase tracking-wider font-semibold text-zinc-400">
                  Unlocked in {year} ({game.yearAchievements.length})
                </span>
                {game.firstUnlockDate && (
                  <span className="text-zinc-500">
                    {formatShortDate(game.firstUnlockDate)} – {formatShortDate(game.lastUnlockDate)}
                  </span>
                )}
              </div>
              <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden max-h-72 overflow-y-auto">
                {game.yearAchievements.map((ach) => (
                  <div key={ach.id} className="flex items-start gap-3 p-3 hover:bg-white/[0.03]">
                    {ach.iconUrl ? (
                      <img
                        src={ach.iconUrl}
                        alt={ach.name}
                        loading="lazy"
                        className="w-11 h-11 rounded-lg object-cover shrink-0 border border-white/10"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-[#22C55E]/20 border border-[#22C55E]/35 flex items-center justify-center shrink-0">
                        <Trophy className="w-5 h-5 text-[#4ADE80]" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-sm text-white">{ach.name}</span>
                        {ach.isRare && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 text-[10px] font-bold">
                            <Gem className="w-2.5 h-2.5" />
                            {ach.rarityPct != null ? `${ach.rarityPct}%` : 'Rare'}
                          </span>
                        )}
                        {ach.isSecret && <Lock className="w-3 h-3 text-zinc-500" title="Secret achievement" />}
                      </div>
                      {ach.description && (
                        <div className="text-xs text-zinc-400 mt-0.5 leading-snug">{ach.description}</div>
                      )}
                      <div className="text-[11px] text-zinc-500 mt-1">{formatDate(ach.date)}</div>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-extrabold bg-[#22C55E]/20 text-[#4ADE80] border border-[#22C55E]/35 tabular-nums">
                      +{ach.gamerscore} G
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl p-5 bg-white/[0.03] border border-white/10 text-xs text-zinc-400 text-center">
              Played in {year} (last played {formatDate(game.lastPlayedDate)}) with no new achievements unlocked this year.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function XboxView({ xboxData, year }) {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'completed' | 'unlocks' | 'inprogress'
  const [sortBy, setSortBy] = useState('year_gs_desc');
  const [viewMode, setViewMode] = useState('grid');
  const [achShowcaseMode, setAchShowcaseMode] = useState('rarest'); // 'rarest' | 'top_gs'
  const [selectedGame, setSelectedGame] = useState(null);

  const games = xboxData?.games || [];

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    return games
      .filter((g) => {
        if (filterMode === 'completed' && !g.completedInYear) return false;
        if (filterMode === 'unlocks' && g.yearAchievementsCount === 0) return false;
        if (filterMode === 'inprogress' && (g.isCompleted || g.yearAchievementsCount === 0)) return false;
        if (q && !g.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'year_ach_desc':
            return b.yearAchievementsCount - a.yearAchievementsCount || b.yearGamerscore - a.yearGamerscore;
          case 'progress_desc':
            return b.progressPercentage - a.progressPercentage || b.yearGamerscore - a.yearGamerscore;
          case 'last_played':
            return (b.lastTimePlayed || '').localeCompare(a.lastTimePlayed || '');
          case 'total_gs_desc':
            return b.currentGamerscore - a.currentGamerscore;
          case 'year_gs_desc':
          default:
            return b.yearGamerscore - a.yearGamerscore || b.yearAchievementsCount - a.yearAchievementsCount;
        }
      });
  }, [games, query, filterMode, sortBy]);

  if (!xboxData || !xboxData.meta?.enabled || !xboxData.summary) {
    return (
      <div className="glass-card rounded-3xl p-8 sm:p-12 text-center space-y-3 border border-[#22C55E]/30">
        <Gamepad2 className="w-11 h-11 mx-auto text-[#4ADE80]" />
        <h2 className="font-display font-bold text-2xl text-white">Xbox Live Data Not Loaded Yet</h2>
        <p className="text-sm text-zinc-400 max-w-lg mx-auto leading-relaxed">
          {xboxData?.meta?.error
            ? `xbl.io returned an error: ${xboxData.meta.error}`
            : `Once GitHub Actions runs with your XBL_API_KEY secret (or locally via npm run data:xbox), your ${year} Xbox achievements, heatmap, completed games, rarest diamonds, and best gaming days will appear here.`}
        </p>
      </div>
    );
  }

  const {
    profile,
    summary,
    monthly,
    dayOfWeek,
    heatmap,
    platforms,
    bestDays,
    completedGames,
    rarestAchievements,
    topGamerscoreAchievements = [],
  } = xboxData;
  const showcaseAchievements =
    achShowcaseMode === 'top_gs' && topGamerscoreAchievements.length > 0
      ? topGamerscoreAchievements
      : rarestAchievements;

  return (
    <div className="space-y-8 text-[#F8FAFC]">
      {/* Xbox Profile Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-[#22C55E]/35 p-6 sm:p-8 bg-[#121C16]/90 backdrop-blur-xl">
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#22C55E]/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-[#A3E635]/15 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4 sm:gap-5">
            {profile?.gamerpic ? (
              <img
                src={profile.gamerpic}
                alt={profile.gamertag || 'Xbox'}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-[#4ADE80]/60 shadow-[0_0_28px_rgba(34,197,94,0.35)] shrink-0"
              />
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-xbox flex items-center justify-center shrink-0">
                <Gamepad2 className="w-9 h-9 text-white" />
              </div>
            )}
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#4ADE80]/40 text-xs font-bold text-[#4ADE80] uppercase tracking-wider">
                <Gamepad2 className="w-3.5 h-3.5" />
                Xbox {year} Year in Review
                {profile?.gamertag && <span className="text-zinc-300 normal-case">· {profile.gamertag}</span>}
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl text-white">
                <span className="text-gradient-xbox">+{summary.totalGamerscore.toLocaleString()} G</span> Earned
              </h1>
              <p className="text-xs sm:text-sm text-zinc-400">
                {summary.totalAchievements.toLocaleString()} achievements unlocked across {summary.gamesPlayed} games played
                {profile?.totalGamerscore ? ` · ${profile.totalGamerscore.toLocaleString()} G lifetime` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {summary.peakMonth?.gamerscore > 0 && (
              <div className="px-3.5 py-2 rounded-2xl bg-white/[0.05] border border-[#22C55E]/35 text-xs">
                <span className="text-zinc-400">Peak Month: </span>
                <strong className="text-[#4ADE80]">
                  {summary.peakMonth.label} (+{summary.peakMonth.gamerscore.toLocaleString()} G)
                </strong>
              </div>
            )}
            {summary.bestDay && (
              <div className="px-3.5 py-2 rounded-2xl bg-white/[0.05] border border-[#A3E635]/35 text-xs">
                <span className="text-zinc-400">Best Day: </span>
                <strong className="text-[#A3E635]">
                  {formatShortDate(summary.bestDay.date)} (+{summary.bestDay.gamerscore} G)
                </strong>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card glass-card-hover rounded-2xl p-4 sm:p-5">
          <div className="flex items-start justify-between">
            <span className="text-xs uppercase tracking-wider text-zinc-400">Games Played</span>
            <span className="p-2 rounded-xl bg-[#22C55E]/15 text-[#4ADE80] border border-[#22C55E]/30">
              <Gamepad2 className="w-4 h-4" />
            </span>
          </div>
          <div className="font-display font-extrabold text-3xl text-white mt-3 tabular-nums">
            {summary.gamesPlayed}
          </div>
          <div className="text-xs text-zinc-400 mt-1">
            {summary.gamesWithUnlocks} with {year} unlocks · {summary.avgCompletionPct}% avg completion
          </div>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4 sm:p-5">
          <div className="flex items-start justify-between">
            <span className="text-xs uppercase tracking-wider text-zinc-400">Completed (100%)</span>
            <span className="p-2 rounded-xl bg-gradient-xbox text-white border border-white/20">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="font-display font-extrabold text-3xl text-[#4ADE80] mt-3 tabular-nums">
            {summary.completedGamesCount}
          </div>
          <div className="text-xs text-zinc-400 mt-1">
            Full 100% completions finished in {year}
          </div>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4 sm:p-5">
          <div className="flex items-start justify-between">
            <span className="text-xs uppercase tracking-wider text-zinc-400">Achievements</span>
            <span className="p-2 rounded-xl bg-[#A3E635]/15 text-[#A3E635] border border-[#A3E635]/30">
              <Trophy className="w-4 h-4" />
            </span>
          </div>
          <div className="font-display font-extrabold text-3xl text-white mt-3 tabular-nums">
            {summary.totalAchievements}
          </div>
          <div className="text-xs text-zinc-400 mt-1">
            +{summary.totalGamerscore.toLocaleString()} G · {summary.secretAchievements} secret
          </div>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-4 sm:p-5">
          <div className="flex items-start justify-between">
            <span className="text-xs uppercase tracking-wider text-zinc-400">Rare Diamonds</span>
            <span className="p-2 rounded-xl bg-amber-400/15 text-amber-300 border border-amber-400/35">
              <Gem className="w-4 h-4" />
            </span>
          </div>
          <div className="font-display font-extrabold text-3xl text-amber-300 mt-3 tabular-nums">
            {summary.rareAchievements}
          </div>
          <div className="text-xs text-zinc-400 mt-1">
            {summary.rarestPct != null ? `Rarest unlock: ${summary.rarestPct}% of players` : 'Under 10% rarity'}
          </div>
        </div>
      </section>

      {/* Achievement Heatmap */}
      <XboxHeatmap
        year={year}
        heatmap={heatmap}
        activeDays={summary.activeDays}
        longestStreak={summary.longestStreak}
        streakRange={summary.longestStreakRange}
      />

      {/* Completed Games Trophy Case */}
      {completedGames?.length > 0 && (
        <section className="glass-card rounded-3xl p-5 sm:p-7 border border-[#22C55E]/35 bg-[radial-gradient(ellipse_at_top_left,rgba(34,197,94,0.14),transparent_55%)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl bg-[#22C55E]/20 text-[#4ADE80] border border-[#4ADE80]/40 shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-2xl sm:text-3xl text-white">
                  100% Completed in {year}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
                  Every game you took all the way to full 100% completion this year
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[#22C55E]/20 text-[#4ADE80] border border-[#4ADE80]/40">
              {completedGames.length} Completed
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {completedGames.map((game) => (
              <button
                key={game.titleId}
                type="button"
                onClick={() => setSelectedGame(game)}
                className="group text-left glass-card glass-card-hover rounded-2xl overflow-hidden flex flex-col border border-[#4ADE80]/30"
              >
                <div className="relative aspect-square w-full overflow-hidden bg-[#0A110D]">
                  {game.displayImage ? (
                    <img
                      src={game.displayImage}
                      alt={game.name}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-xbox">
                      <Trophy className="w-10 h-10 text-white" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 to-transparent" />
                  <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-xbox text-white text-[11px] font-extrabold shadow">
                    <CheckCircle2 className="w-3 h-3" />
                    100%
                  </span>
                  {game.completionDate && (
                    <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 border border-white/10 text-[10px] font-semibold text-zinc-100 backdrop-blur-sm">
                      <Calendar className="w-2.5 h-2.5 text-[#4ADE80]" />
                      {formatShortDate(game.completionDate)}
                    </span>
                  )}
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-bold text-[#4ADE80] tabular-nums">
                    {game.totalGamerscore} G
                  </span>
                </div>
                <div className="p-3">
                  <div className="font-semibold text-sm text-white group-hover:text-[#4ADE80] transition truncate">
                    {game.name}
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5 flex items-center justify-between">
                    <span>{game.totalAchievements} achs</span>
                    {game.imdbRating?.yourRating && (
                      <span className="text-amber-300 font-semibold">★ {game.imdbRating.yourRating}/10</span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Charts Row: Monthly Gamerscore/Achievements + Best Days */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#4ADE80]" />
                Monthly Gamerscore &amp; Achievements
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Bars = Gamerscore earned · Line = Achievements unlocked
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E]" /> Gamerscore
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 rounded bg-[#A3E635]" /> Unlocks
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthly} margin={{ top: 10, right: 6, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#A1A1AA', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" hide />
                <Tooltip
                  contentStyle={XBOX_TOOLTIP}
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  formatter={(val, name) =>
                    name === 'gamerscore' ? [`+${val.toLocaleString()} G`, 'Gamerscore'] : [val, 'Achievements']
                  }
                />
                <Bar yAxisId="left" dataKey="gamerscore" radius={[6, 6, 0, 0]}>
                  {monthly.map((m) => (
                    <Cell
                      key={m.label}
                      fill={
                        m.gamerscore === summary.peakMonth?.gamerscore && m.gamerscore > 0
                          ? '#A3E635'
                          : '#22C55E'
                      }
                    />
                  ))}
                </Bar>
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="achievements"
                  stroke="#FACC15"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#FACC15', stroke: '#121C16', strokeWidth: 1.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-5 sm:p-6 flex flex-col">
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-1">
            <Award className="w-5 h-5 text-[#A3E635]" />
            Best Gaming Days
          </h3>
          <p className="text-xs text-zinc-400 mb-4">Your biggest single-day achievement hauls of {year}</p>
          <div className="space-y-2.5 flex-1">
            {bestDays.slice(0, 6).map((day, idx) => (
              <div
                key={day.date}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.07]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
                      idx === 0
                        ? 'bg-gradient-xbox text-white'
                        : 'bg-white/[0.06] text-zinc-300'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">{formatDate(day.date)}</div>
                    <div className="text-xs text-zinc-400 truncate">{day.games.join(', ')}</div>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="text-sm font-extrabold text-[#4ADE80]">+{day.gamerscore} G</div>
                  <div className="text-[11px] text-zinc-400">
                    {day.count} ach{day.count === 1 ? '' : 's'}
                    {day.rare > 0 ? ` · ${day.rare} rare` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Day of week + Platforms */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-5">
        <div className="md:col-span-7 glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="font-display font-bold text-base text-white flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-[#4ADE80]" />
            Achievements by Day of Week
          </h3>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayOfWeek} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={XBOX_TOOLTIP} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="achievements" radius={[6, 6, 0, 0]}>
                  {dayOfWeek.map((d, idx) => (
                    <Cell key={d.label} fill={idx >= 4 ? '#A3E635' : '#22C55E'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="md:col-span-5 glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="font-display font-bold text-base text-white flex items-center gap-2 mb-4">
            <Monitor className="w-4 h-4 text-[#A3E635]" />
            Platforms Played
          </h3>
          <div className="space-y-3">
            {platforms.map((p, idx) => {
              const maxP = Math.max(1, platforms[0]?.count || 1);
              const pct = Math.round((p.count / maxP) * 100);
              return (
                <div key={p.name}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-zinc-200 font-medium">{p.name}</span>
                    <span className="text-zinc-400 tabular-nums">{p.count} games</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(pct, 8)}%`,
                        background: idx === 0 ? 'linear-gradient(90deg, #107C10, #4ADE80)' : '#22C55E',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Rarest Achievements / Highest Gamerscore Showcase */}
      {showcaseAchievements?.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                {achShowcaseMode === 'top_gs' ? (
                  <Trophy className="w-6 h-6 text-[#4ADE80]" />
                ) : (
                  <Gem className="w-6 h-6 text-amber-300" />
                )}
                {achShowcaseMode === 'top_gs'
                  ? 'Biggest Gamerscore Achievements'
                  : 'Rarest Achievements Unlocked'}
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                {achShowcaseMode === 'top_gs'
                  ? `Your highest-value single achievements earned in ${year}`
                  : `Your hardest-to-earn diamonds of ${year}, ranked by global player unlock percentage`}
              </p>
            </div>
            {topGamerscoreAchievements.length > 0 && (
              <div className="inline-flex rounded-full p-0.5 bg-white/[0.05] border border-white/10 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setAchShowcaseMode('rarest')}
                  className={`px-3 py-1.5 rounded-full transition ${
                    achShowcaseMode === 'rarest'
                      ? 'bg-amber-400 text-[#1C1304] font-bold'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  Rarest Diamonds
                </button>
                <button
                  type="button"
                  onClick={() => setAchShowcaseMode('top_gs')}
                  className={`px-3 py-1.5 rounded-full transition ${
                    achShowcaseMode === 'top_gs'
                      ? 'bg-gradient-xbox text-white font-bold'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  Highest GS (+G)
                </button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {showcaseAchievements.slice(0, 9).map((ach, idx) => (
              <div
                key={ach.id}
                className="glass-card glass-card-hover rounded-2xl p-4 flex items-start gap-3.5 border border-amber-400/20"
              >
                <div className="relative shrink-0">
                  {ach.iconUrl || ach.gameImage ? (
                    <img
                      src={ach.iconUrl || ach.gameImage}
                      alt={ach.name}
                      loading="lazy"
                      className="w-14 h-14 rounded-xl object-cover border border-amber-400/35"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center">
                      <Gem className="w-6 h-6 text-amber-300" />
                    </div>
                  )}
                  <span className="absolute -top-1.5 -left-1.5 px-1.5 py-0.5 rounded-md bg-obsidian-950/90 border border-white/15 text-[10px] font-bold text-white">
                    #{idx + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/40 text-[11px] font-extrabold text-amber-200 tabular-nums">
                      <Gem className="w-3 h-3" />
                      {ach.rarityPct}%
                    </span>
                    <span className="text-xs font-extrabold text-[#4ADE80] tabular-nums">
                      +{ach.gamerscore} G
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-white mt-1.5 truncate">{ach.name}</div>
                  <div className="text-xs text-[#4ADE80]/90 truncate">{ach.gameName}</div>
                  {ach.description && (
                    <div className="text-[11px] text-zinc-400 line-clamp-2 mt-1">{ach.description}</div>
                  )}
                  <div className="text-[10px] text-zinc-500 mt-1.5">{formatDate(ach.date)}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* All Played Games in 2026 */}
      <section className="space-y-4">
        <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display font-bold text-xl text-white flex items-center gap-2 mr-auto">
              <Sparkles className="w-5 h-5 text-[#4ADE80]" />
              Games Played in {year} ({filteredGames.length})
            </h2>
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search games..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#4ADE80]/60"
              />
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded-lg transition ${
                  viewMode === 'grid' ? 'bg-[#22C55E] text-[#0A110D]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`p-1.5 rounded-lg transition ${
                  viewMode === 'list' ? 'bg-[#22C55E] text-[#0A110D]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[
              { id: 'all', label: `All (${games.length})` },
              { id: 'completed', label: `100% Completed (${completedGames.length})` },
              { id: 'unlocks', label: `With ${year} Unlocks (${summary.gamesWithUnlocks})` },
              { id: 'inprogress', label: 'In Progress' },
            ].map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setFilterMode(b.id)}
                className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                  filterMode === b.id
                    ? 'bg-[#22C55E]/25 border-[#4ADE80]/60 text-[#4ADE80]'
                    : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white'
                }`}
              >
                {b.label}
              </button>
            ))}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="ml-auto px-3 py-1.5 rounded-lg bg-[#0A110D] border border-white/10 text-zinc-200"
            >
              <option value="year_gs_desc">Sort: {year} Gamerscore</option>
              <option value="year_ach_desc">Sort: {year} Achievements</option>
              <option value="progress_desc">Sort: Completion %</option>
              <option value="last_played">Sort: Recently Played</option>
              <option value="total_gs_desc">Sort: Total Gamerscore</option>
            </select>
          </div>
        </div>

        {viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {filteredGames.map((game) => (
              <button
                key={game.titleId}
                type="button"
                onClick={() => setSelectedGame(game)}
                className="group text-left glass-card glass-card-hover rounded-2xl overflow-hidden flex flex-col w-full h-full"
              >
                <div className="relative aspect-square w-full overflow-hidden bg-[#0A110D]">
                  {game.displayImage ? (
                    <img
                      src={game.displayImage}
                      alt={game.name}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#107C10] to-[#0A110D]">
                      <Gamepad2 className="w-10 h-10 text-white/60" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

                  {game.isCompleted ? (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-xbox text-white text-[10px] font-extrabold">
                      <CheckCircle2 className="w-3 h-3" />
                      100%
                    </span>
                  ) : (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-zinc-200 tabular-nums backdrop-blur-sm">
                      {game.progressPercentage}%
                    </span>
                  )}

                  {game.imdbRating?.yourRating && (
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/75 border border-amber-400/40 text-[10px] font-bold text-amber-300">
                      <Star className="w-2.5 h-2.5 fill-amber-300" />
                      {game.imdbRating.yourRating}
                    </span>
                  )}

                  <div className="absolute bottom-2.5 left-2.5 right-2.5 space-y-1">
                    {(game.lastUnlockDate || game.lastPlayedDate) && (
                      <div className="flex">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 border border-white/10 text-[10px] font-semibold text-zinc-100 backdrop-blur-sm">
                          <Calendar className="w-2.5 h-2.5 text-[#4ADE80]" />
                          {formatShortDate(game.lastUnlockDate || game.lastPlayedDate)}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                      <span className="px-2 py-0.5 rounded-md bg-black/70 text-[#4ADE80]">
                        +{game.yearGamerscore} G
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-black/70 text-zinc-200">
                        {game.yearAchievementsCount} ach
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3 flex-1 flex flex-col justify-between">
                  <div className="font-semibold text-sm text-white group-hover:text-[#4ADE80] transition truncate">
                    {game.name}
                  </div>
                  <div className="mt-2 space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-xbox"
                        style={{ width: `${Math.min(100, game.progressPercentage)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-zinc-400 tabular-nums">
                      <span>
                        {game.currentAchievements}/{game.totalAchievements} total
                      </span>
                      <span>
                        {game.currentGamerscore}/{game.totalGamerscore} G
                      </span>
                    </div>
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
                    <th className="py-3 px-4">Game</th>
                    <th className="py-3 px-3">{year} GS</th>
                    <th className="py-3 px-3">{year} Unlocks</th>
                    <th className="py-3 px-3">Completion</th>
                    <th className="py-3 px-4 hidden md:table-cell">Last Played</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredGames.map((game) => (
                    <tr
                      key={game.titleId}
                      onClick={() => setSelectedGame(game)}
                      className="hover:bg-[#22C55E]/10 cursor-pointer transition"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {game.displayImage && (
                            <img
                              src={game.displayImage}
                              alt={game.name}
                              className="w-10 h-10 rounded-lg object-cover shrink-0 border border-white/10"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">{game.name}</div>
                            <div className="text-xs text-zinc-400">
                              {game.currentGamerscore}/{game.totalGamerscore} G total
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-extrabold text-[#4ADE80] tabular-nums">
                        +{game.yearGamerscore} G
                      </td>
                      <td className="py-3 px-3 text-white font-semibold tabular-nums">
                        {game.yearAchievementsCount}
                      </td>
                      <td className="py-3 px-3 tabular-nums">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            game.isCompleted
                              ? 'bg-[#22C55E]/25 text-[#4ADE80]'
                              : 'bg-white/[0.06] text-zinc-200'
                          }`}
                        >
                          {game.progressPercentage}%
                        </span>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell text-zinc-400 whitespace-nowrap">
                        {formatDate(game.lastPlayedDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <GameDetailModal game={selectedGame} year={year} onClose={() => setSelectedGame(null)} />
    </div>
  );
}
