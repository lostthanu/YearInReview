import React, { useState } from 'react';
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
  ScatterChart,
  Scatter,
  ZAxis,
  ReferenceLine,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  Compass,
  Clock,
  Layers,
  Award,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import ActivityHeatmap from './ActivityHeatmap.jsx';

const TOOLTIP_STYLE = {
  backgroundColor: '#120f24',
  border: '1px solid rgba(168, 85, 247, 0.35)',
  borderRadius: '14px',
  boxShadow: '0 16px 36px rgba(0, 0, 0, 0.55)',
  padding: '10px 14px',
  fontSize: '12px',
  color: '#f4f4f8',
};

function CustomMonthlyTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div style={TOOLTIP_STYLE}>
      <div className="font-display font-bold text-white mb-1">{label} 2026</div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-violet-300">TV Episodes</span>
          <span className="font-bold tabular-nums">{row.episodes}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-orange-300">Movies</span>
          <span className="font-bold tabular-nums">{row.movies}</span>
        </div>
        {row.series > 0 && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-amber-200">Series / Mini</span>
            <span className="font-bold tabular-nums">{row.series}</span>
          </div>
        )}
        <div className="pt-1 mt-1 border-t border-white/10 flex items-center justify-between gap-4">
          <span className="text-zinc-400">Avg Rating</span>
          <span className="font-bold text-white tabular-nums">
            {row.avgRating != null ? `${row.avgRating.toFixed(2)}/10` : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}

function CustomDistTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div style={TOOLTIP_STYLE}>
      <div className="font-display font-bold text-white mb-1">Score: {label}/10</div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-violet-300">2026 Count</span>
          <span className="font-bold tabular-nums">
            {row.count} ({row.pct2026}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-orange-300">All-Time Share</span>
          <span className="font-bold tabular-nums">{row.allTimePct}%</span>
        </div>
        <div className="text-[11px] text-zinc-400 pt-1 border-t border-white/10">
          {row.episodes} eps · {row.movies} movies
        </div>
      </div>
    </div>
  );
}

function CustomScatterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const display = item.type === 'episode' && item.episodeTitle ? `${item.showTitle}: ${item.episodeTitle}` : item.title;
  return (
    <div style={TOOLTIP_STYLE} className="max-w-[240px]">
      <div className="font-display font-bold text-white leading-snug">{display}</div>
      <div className="text-[11px] text-zinc-400 mb-1.5">
        {item.type === 'episode' ? 'TV Episode' : item.type === 'movie' ? 'Movie' : 'TV Series'}
        {item.year ? ` · ${item.year}` : ''}
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-violet-300">Your Rating</span>
        <span className="font-bold tabular-nums">{item.yourRating}/10</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-amber-300">IMDb Avg</span>
        <span className="font-bold tabular-nums">{item.imdbRating.toFixed(1)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 pt-1 mt-1 border-t border-white/10">
        <span className="text-zinc-400">Difference</span>
        <span
          className={`font-bold tabular-nums ${
            item.delta > 0 ? 'text-violet-300' : item.delta < 0 ? 'text-orange-300' : 'text-zinc-200'
          }`}
        >
          {item.delta > 0 ? `+${item.delta.toFixed(1)}` : item.delta.toFixed(1)}
        </span>
      </div>
    </div>
  );
}

export default function AnalyticsSection({ data, onSelectItem }) {
  const [genreMode, setGenreMode] = useState('count'); // 'count' | 'avgRating'
  const { summary, monthly, ratingDistribution, genres, dayOfWeek, heatmap, releaseYears, highlights, items } = data;

  const scatterMovies = items.filter((i) => (i.type === 'movie' || i.type === 'tv_movie') && i.yourRating && i.imdbRating != null);
  const scatterEpisodes = items.filter((i) => (i.type === 'episode' || i.type === 'show' || i.type === 'miniseries') && i.yourRating && i.imdbRating != null);

  const genreChartData = [...genres]
    .sort((a, b) => (genreMode === 'count' ? b.count - a.count : (b.avgRating || 0) - (a.avgRating || 0)))
    .slice(0, 10);

  const pieData = [
    { name: 'TV Episodes', value: summary.episodesCount, color: '#8b5cf6' },
    { name: 'Movies', value: summary.moviesCount, color: '#f97316' },
    { name: 'Series / Mini', value: summary.seriesCount, color: '#fbbf24' },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Row 1: Monthly activity + Rating Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-cinemaViolet-400" />
                Monthly Activity &amp; Rating Trend
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Stacked episodes &amp; movies per month with average score overlay
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-cinemaViolet-600" /> Episodes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-cinemaOrange-500" /> Movies
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 rounded bg-amber-300" /> Avg
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthly} margin={{ top: 10, right: 4, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="barViolet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a855f7" />
                    <stop offset="100%" stopColor="#6d28d9" />
                  </linearGradient>
                  <linearGradient id="barOrange" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fb923c" />
                    <stop offset="100%" stopColor="#ea580c" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fill: '#a1a1aa', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[4, 10]}
                  tick={{ fill: '#fdba74', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  hide
                />
                <Tooltip content={<CustomMonthlyTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar yAxisId="left" dataKey="episodes" stackId="a" fill="url(#barViolet)" radius={[0, 0, 4, 4]} />
                <Bar yAxisId="left" dataKey="movies" stackId="a" fill="url(#barOrange)" radius={[0, 0, 0, 0]} />
                <Bar yAxisId="left" dataKey="series" stackId="a" fill="#fbbf24" radius={[6, 6, 0, 0]} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="avgRating"
                  stroke="#fcd34d"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#fcd34d', stroke: '#0c0a18', strokeWidth: 1.5 }}
                  activeDot={{ r: 5.5, fill: '#f97316' }}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-cinemaOrange-400" />
                Rating Distribution
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                2026 share (%) vs your all-time baseline ({summary.allTimeCount.toLocaleString()} titles)
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={ratingDistribution} margin={{ top: 10, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="score" tick={{ fill: '#a1a1aa', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip content={<CustomDistTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="pct2026" radius={[6, 6, 0, 0]}>
                  {ratingDistribution.map((entry) => (
                    <Cell
                      key={entry.score}
                      fill={entry.score >= 9 ? '#f97316' : entry.score >= 7 ? '#8b5cf6' : '#6366f1'}
                      fillOpacity={entry.count === 0 ? 0.2 : 0.92}
                    />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="allTimePct"
                  stroke="#fdba74"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={{ r: 3, fill: '#fb923c' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Activity Heatmap */}
      <ActivityHeatmap
        year={data.meta.year}
        heatmap={heatmap}
        longestStreak={summary.longestStreak}
        streakRange={summary.longestStreakRange}
        activeDays={summary.activeDays}
      />

      {/* Row 3: Genre Breakdown + You vs IMDb Scatter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-cinemaViolet-400" />
                Top Genres
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">Translated from IMDb tags</p>
            </div>
            <div className="inline-flex rounded-full p-0.5 bg-white/5 border border-white/10 text-[11px]">
              <button
                type="button"
                onClick={() => setGenreMode('count')}
                className={`px-2.5 py-1 rounded-full font-semibold transition ${
                  genreMode === 'count' ? 'bg-cinemaViolet-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Volume
              </button>
              <button
                type="button"
                onClick={() => setGenreMode('avgRating')}
                className={`px-2.5 py-1 rounded-full font-semibold transition ${
                  genreMode === 'avgRating' ? 'bg-cinemaOrange-500 text-obsidian-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Avg Score
              </button>
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={genreChartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                <XAxis
                  type="number"
                  domain={genreMode === 'avgRating' ? [5, 10] : [0, 'auto']}
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="genre"
                  width={76}
                  tick={{ fill: '#e4e4e7', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  formatter={(value) =>
                    genreMode === 'count' ? [`${value} titles`, 'Count'] : [`${value}/10`, 'Your Avg']
                  }
                />
                <Bar
                  dataKey={genreMode}
                  radius={[0, 8, 8, 0]}
                  barSize={18}
                >
                  {genreChartData.map((entry, idx) => (
                    <Cell
                      key={entry.genre}
                      fill={
                        genreMode === 'count'
                          ? idx % 2 === 0
                            ? '#8b5cf6'
                            : '#f97316'
                          : entry.avgRating >= 7.7
                          ? '#f97316'
                          : '#a855f7'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <Compass className="w-5 h-5 text-cinemaOrange-400" />
                You vs IMDb Community
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Above the dashed line = you loved it more than IMDb. Click a dot for details.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-cinemaViolet-400" /> TV / Episodes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-cinemaOrange-400" /> Movies
              </span>
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 16, left: -14, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  type="number"
                  dataKey="imdbRating"
                  name="IMDb"
                  domain={[4, 10]}
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  label={{ value: 'IMDb Rating', position: 'insideBottom', offset: -6, fill: '#71717a', fontSize: 11 }}
                />
                <YAxis
                  type="number"
                  dataKey="yourRating"
                  name="You"
                  domain={[2.5, 10.5]}
                  tick={{ fill: '#a1a1aa', fontSize: 11 }}
                  label={{ value: 'Your Score', angle: -90, position: 'insideLeft', offset: 18, fill: '#71717a', fontSize: 11 }}
                />
                <ZAxis range={[60, 110]} />
                <Tooltip content={<CustomScatterTooltip />} cursor={{ strokeDasharray: '3 3', stroke: 'rgba(255,255,255,0.2)' }} />
                <ReferenceLine
                  segment={[{ x: 4, y: 4 }, { x: 10, y: 10 }]}
                  stroke="rgba(253, 186, 116, 0.45)"
                  strokeDasharray="5 5"
                />
                <Scatter
                  name="TV / Episodes"
                  data={scatterEpisodes}
                  fill="#a855f7"
                  fillOpacity={0.78}
                  className="cursor-pointer"
                  onClick={(point) => onSelectItem?.(point.payload || point)}
                />
                <Scatter
                  name="Movies"
                  data={scatterMovies}
                  fill="#fb923c"
                  fillOpacity={0.85}
                  className="cursor-pointer"
                  onClick={(point) => onSelectItem?.(point.payload || point)}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 4: Split Donut + Day of Week + Release Years */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display font-bold text-base text-white flex items-center gap-2 mb-3">
            <Award className="w-4 h-4 text-cinemaViolet-400" />
            Format Breakdown
          </h3>
          <div className="h-48 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={4}
                  stroke="none"
                >
                  {pieData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div className="text-2xl font-display font-extrabold text-white tabular-nums">
                {summary.totalItems}
              </div>
              <div className="text-[11px] text-zinc-400">total</div>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-3 text-xs mt-1">
            {pieData.map((d) => (
              <span key={d.name} className="inline-flex items-center gap-1.5 text-zinc-300">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                {d.name}: <strong className="text-white tabular-nums">{d.value}</strong>
              </span>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display font-bold text-base text-white flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-cinemaOrange-400" />
            Day of Week
          </h3>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayOfWeek} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {dayOfWeek.map((entry, idx) => (
                    <Cell key={entry.label} fill={idx >= 4 ? '#f97316' : '#8b5cf6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display font-bold text-base text-white flex items-center gap-2 mb-3">
            <Layers className="w-4 h-4 text-cinemaViolet-400" />
            Release Era
          </h3>
          <div className="space-y-3 mt-4">
            {releaseYears.map((era, idx) => {
              const pct = Math.round((era.count / Math.max(1, summary.totalItems)) * 100);
              return (
                <div key={era.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-zinc-200 font-medium">{era.label}</span>
                    <span className="text-zinc-400 tabular-nums">
                      {era.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(pct, era.count ? 4 : 0)}%`,
                        background:
                          idx === 0
                            ? 'linear-gradient(90deg, #8b5cf6, #f97316)'
                            : idx === 1
                            ? '#a855f7'
                            : '#fb923c',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 5: Taste Divergences (Hidden Gems & Hot Takes) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-1">
            <ThumbsUp className="w-5 h-5 text-cinemaViolet-400" />
            Your Hidden Gems
          </h3>
          <p className="text-xs text-zinc-400 mb-4">Titles you rated highest above the IMDb consensus</p>
          <div className="space-y-2.5">
            {highlights.hiddenGems.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem?.(item)}
                className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] hover:bg-cinemaViolet-500/15 border border-white/[0.07] hover:border-cinemaViolet-400/40 transition"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {item.type === 'episode' && item.episodeTitle ? `${item.showTitle}: ${item.episodeTitle}` : item.title}
                  </div>
                  <div className="text-xs text-zinc-400">
                    You: <span className="text-white font-semibold">{item.yourRating}</span> · IMDb:{' '}
                    <span className="text-amber-300 font-semibold">{item.imdbRating?.toFixed(1)}</span>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-cinemaViolet-500/25 text-violet-200 border border-cinemaViolet-400/40 tabular-nums">
                  +{item.delta.toFixed(1)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2 mb-1">
            <ThumbsDown className="w-5 h-5 text-cinemaOrange-400" />
            Boldest Hot Takes
          </h3>
          <p className="text-xs text-zinc-400 mb-4">Titles where you were toughest compared to IMDb</p>
          <div className="space-y-2.5">
            {highlights.hotTakes.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem?.(item)}
                className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] hover:bg-cinemaOrange-500/15 border border-white/[0.07] hover:border-cinemaOrange-400/40 transition"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {item.type === 'episode' && item.episodeTitle ? `${item.showTitle}: ${item.episodeTitle}` : item.title}
                  </div>
                  <div className="text-xs text-zinc-400">
                    You: <span className="text-white font-semibold">{item.yourRating}</span> · IMDb:{' '}
                    <span className="text-amber-300 font-semibold">{item.imdbRating?.toFixed(1)}</span>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-cinemaOrange-500/20 text-orange-200 border border-cinemaOrange-400/40 tabular-nums">
                  {item.delta.toFixed(1)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
