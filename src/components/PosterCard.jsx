import React from 'react';
import { Film, Tv, Sparkles, Star, Calendar } from 'lucide-react';
import { formatShortDate, posterGradient } from '../utils/format.js';

export default function PosterCard({ item, rank, onClick, compact = false, accent = 'default', showDeltaFooter = false }) {
  const hasPoster = Boolean(item.posterUrl || item.stillUrl);
  const displayTitle = item.type === 'episode' && item.episodeTitle ? item.episodeTitle : item.title;
  const subtitle =
    item.type === 'episode' && item.showTitle
      ? item.showTitle
      : item.year
      ? `${item.year}${item.directors?.length ? ` · ${item.directors[0]}` : ''}`
      : '';
  const delta = item.delta;
  const watchedDateLabel = formatShortDate(item.lastWatchedAt || item.date);

  const hoverRing =
    accent === 'sakura'
      ? 'hover:border-[#F472B6]/60'
      : accent === 'marigold'
      ? 'hover:border-[#F59E0B]/60'
      : accent === 'crimson'
      ? 'hover:border-[#B91C1C]/70'
      : accent === 'orange'
      ? 'hover:border-cinemaOrange-400/60 hover:shadow-glowOrange'
      : accent === 'violet'
      ? 'hover:border-cinemaViolet-400/60 hover:shadow-glowViolet'
      : '';

  return (
    <button
      type="button"
      onClick={() => onClick?.(item)}
      className={`group text-left glass-card glass-card-hover ${hoverRing} rounded-2xl overflow-hidden flex flex-col w-full h-full focus:outline-none focus:ring-2 focus:ring-cinemaViolet-500/70 ${
        compact ? 'p-2.5' : ''
      }`}
    >
      <div
        className={`relative w-full overflow-hidden ${
          compact ? 'aspect-[2/3] rounded-xl' : 'aspect-[2/3]'
        }`}
        style={{ background: posterGradient(item.showTitle || item.title) }}
      >
        {hasPoster ? (
          <img
            src={item.posterUrl || item.stillUrl}
            alt={item.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full relative flex flex-col justify-between p-3.5">
            {/* Cinematic geometric pattern */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.22),transparent_48%),radial-gradient(circle_at_80%_90%,rgba(0,0,0,0.45),transparent_55%)]" />
            <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full border border-white/15" />
            <div className="absolute -left-6 bottom-10 w-24 h-24 rounded-full border border-white/10" />
            <div className="relative flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/90 backdrop-blur-sm">
                {item.type === 'episode' ? <Tv className="w-3 h-3" /> : <Film className="w-3 h-3" />}
                {item.type === 'episode' ? 'EP' : item.type === 'movie' ? 'FILM' : 'TV'}
              </span>
              {item.year && <span className="text-[11px] font-semibold text-white/75">{item.year}</span>}
            </div>
            <div className="relative">
              {item.showTitle && item.type === 'episode' && (
                <div className="text-[10px] uppercase tracking-widest text-orange-200/90 font-semibold truncate mb-1">
                  {item.showTitle}
                </div>
              )}
              <div className="font-display font-bold text-white leading-tight line-clamp-3 text-base drop-shadow">
                {displayTitle}
              </div>
              {item.genres?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {item.genres.slice(0, 2).map((g) => (
                    <span
                      key={g}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-black/30 text-white/85 backdrop-blur-sm"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Dark bottom scrim for badges */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

        {/* Rank badge */}
        {rank != null && (
          <div className="absolute top-2.5 left-2.5 flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full bg-obsidian-950/80 border border-white/15 text-xs font-bold text-white backdrop-blur-md">
            #{rank}
          </div>
        )}

        {/* Your Rating glowing badge (or Episode Code / Watched badge for Trakt-only unrated entries) */}
        {item.yourRating != null && item.yourRating > 0 ? (
          <div
            className={`absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-1 rounded-full text-xs font-extrabold backdrop-blur-md border ${
              accent === 'sakura'
                ? item.yourRating >= 9
                  ? 'bg-gradient-anime text-[#12101A] border-[#F472B6]/70'
                  : 'bg-[#12101A]/85 text-[#F8FAFC] border-[#A78BFA]/55'
                : accent === 'marigold' || accent === 'crimson'
                ? item.yourRating >= 8
                  ? 'bg-[#F59E0B] text-[#0F111A] border-[#FCD34D]/70'
                  : item.yourRating <= 5
                  ? 'bg-[#B91C1C]/90 text-[#F8FAFC] border-[#F87171]/50'
                  : 'bg-[#0F111A]/85 text-[#F8FAFC] border-[#F59E0B]/50'
                : item.yourRating === 10
                ? 'bg-gradient-vo text-white border-orange-300/60 shadow-glowOrange'
                : item.yourRating >= 9
                ? 'bg-cinemaOrange-500/90 text-obsidian-950 border-orange-200/60'
                : item.yourRating <= 5
                ? 'bg-orange-950/90 text-orange-200 border-orange-500/60'
                : 'bg-obsidian-950/80 text-white border-cinemaViolet-400/50'
            }`}
          >
            {item.yourRating === 10 && <Sparkles className="w-3 h-3" />}
            <span>{item.yourRating}</span>
            <span className="text-[10px] opacity-75">/10</span>
          </div>
        ) : (
          <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-md bg-black/70 text-zinc-200 border border-white/15">
            {item.episodeCode || 'Watched'}
          </div>
        )}

        {/* Bottom overlay: watched date + IMDb rating & delta */}
        {(watchedDateLabel || item.imdbRating != null) && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 space-y-1.5">
            {watchedDateLabel && (
              <div className="flex items-center">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 border border-white/10 text-[10px] font-semibold text-zinc-100 backdrop-blur-sm tabular-nums">
                  <Calendar className="w-2.5 h-2.5 text-zinc-300" />
                  {watchedDateLabel}
                </span>
              </div>
            )}
            {item.imdbRating != null && (
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 text-amber-300 backdrop-blur-sm">
                  <Star className="w-3 h-3 fill-amber-300" />
                  {item.imdbRating.toFixed(1)}
                </span>
                {delta != null && delta !== 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-md backdrop-blur-sm font-extrabold tabular-nums border ${
                      delta > 0
                        ? 'bg-cinemaViolet-600/80 text-white border-violet-300/50'
                        : 'bg-cinemaOrange-600/85 text-white border-orange-200/50'
                    }`}
                  >
                    {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Card footer */}
      <div className={compact ? 'pt-2.5 px-0.5' : 'p-3.5'}>
        <div className="font-semibold text-sm text-zinc-100 group-hover:text-orange-300 transition-colors truncate">
          {displayTitle}
        </div>
        <div className="text-xs text-zinc-400 truncate mt-0.5">{subtitle}</div>
        {showDeltaFooter && item.imdbRating != null && (
          <div className="mt-2 pt-2 border-t border-white/[0.08] flex items-center justify-between gap-1 text-[11px] tabular-nums">
            <span className="text-zinc-400">
              {item.yourRating ? (
                <>
                  You <strong className="text-white">{item.yourRating}</strong> · IMDb{' '}
                </>
              ) : (
                <>IMDb </>
              )}
              <strong className="text-amber-300">{item.imdbRating.toFixed(1)}</strong>
            </span>
            {delta != null && (
              <span
                className={`font-extrabold ${
                  delta > 0
                    ? accent === 'sakura'
                      ? 'text-[#F472B6]'
                      : accent === 'marigold' || accent === 'crimson'
                      ? 'text-[#F59E0B]'
                      : 'text-cinemaViolet-300'
                    : delta < 0
                    ? accent === 'sakura'
                      ? 'text-[#A78BFA]'
                      : accent === 'marigold' || accent === 'crimson'
                      ? 'text-[#F87171]'
                      : 'text-cinemaOrange-300'
                    : 'text-zinc-400'
                }`}
              >
                {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
              </span>
            )}
          </div>
        )}
      </div>
    </button>
  );
}
