import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, Grid, List, Star, Film, Tv } from 'lucide-react';
import PosterCard from './PosterCard.jsx';
import { formatDate, formatDelta, formatRuntime, typeLabel } from '../utils/format.js';

export default function TitleExplorer({ items, genres, onSelectItem }) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all'); // 'all' | 'anime' | 'tamil'
  const [genreFilter, setGenreFilter] = useState('all');
  const [minRating, setMinRating] = useState(0);
  const [sortBy, setSortBy] = useState('date_desc');
  const [viewMode, setViewMode] = useState('grid');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((item) => {
        if (typeFilter !== 'all') {
          if (typeFilter === 'movie' && item.type !== 'movie' && item.type !== 'tv_movie') return false;
          if (typeFilter === 'episode' && item.type !== 'episode') return false;
          if (typeFilter === 'show' && item.type !== 'show' && item.type !== 'miniseries') return false;
        }
        if (categoryFilter === 'anime' && !item.isAnime) return false;
        if (categoryFilter === 'tamil' && !item.isTamil) return false;
        if (genreFilter !== 'all' && !item.genres?.includes(genreFilter)) return false;
        if (minRating === -1 && !(item.yourRating > 0)) return false;
        if (minRating > 0 && (item.yourRating || 0) < minRating) return false;
        if (q) {
          const hay = [item.title, item.showTitle, item.episodeTitle, ...(item.directors || []), ...(item.genres || [])]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dateA = (a.lastWatchedAt || a.date || '').slice(0, 10);
        const dateB = (b.lastWatchedAt || b.date || '').slice(0, 10);
        switch (sortBy) {
          case 'rating_desc':
            return (b.yourRating || 0) - (a.yourRating || 0) || (b.imdbRating || 0) - (a.imdbRating || 0);
          case 'rating_asc':
            return (a.yourRating || 99) - (b.yourRating || 99) || (a.imdbRating || 99) - (b.imdbRating || 99);
          case 'imdb_desc':
            return (b.imdbRating || 0) - (a.imdbRating || 0);
          case 'delta_desc':
            return (b.delta ?? -99) - (a.delta ?? -99);
          case 'runtime_desc':
            return (b.runtimeMins || 0) - (a.runtimeMins || 0);
          case 'date_asc':
            return dateA.localeCompare(dateB);
          case 'date_desc':
          default:
            return dateB.localeCompare(dateA);
        }
      });
  }, [items, query, typeFilter, categoryFilter, genreFilter, minRating, sortBy]);

  return (
    <div className="space-y-5">
      {/* Filter bar */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search movies, shows, episodes, directors..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-cinemaViolet-400/60 focus:ring-2 focus:ring-cinemaViolet-500/20"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'grid' ? 'bg-cinemaViolet-600 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'table' ? 'bg-cinemaViolet-600 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1 text-zinc-400 mr-1">
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filters:
          </span>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-obsidian-850 border border-white/10 text-zinc-200 focus:outline-none focus:border-cinemaViolet-400"
          >
            <option value="all">All Formats</option>
            <option value="episode">TV Episodes</option>
            <option value="movie">Movies</option>
            <option value="show">Series / Miniseries</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-obsidian-850 border border-white/10 text-zinc-200 focus:outline-none focus:border-cinemaViolet-400"
          >
            <option value="all">All Categories</option>
            <option value="anime">Anime Only</option>
            <option value="tamil">Tamil Only</option>
          </select>

          <select
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-obsidian-850 border border-white/10 text-zinc-200 focus:outline-none focus:border-cinemaViolet-400"
          >
            <option value="all">All Genres</option>
            {genres.map((g) => (
              <option key={g.genre} value={g.genre}>
                {g.genre} ({g.count})
              </option>
            ))}
          </select>

          <select
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            className="px-3 py-1.5 rounded-lg bg-obsidian-850 border border-white/10 text-zinc-200 focus:outline-none focus:border-cinemaViolet-400"
          >
            <option value={0}>Any Rating</option>
            <option value={-1}>Rated Only</option>
            <option value={10}>10 only</option>
            <option value={9}>9+ Stars</option>
            <option value={8}>8+ Stars</option>
            <option value={7}>7+ Stars</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-obsidian-850 border border-white/10 text-zinc-200 focus:outline-none focus:border-cinemaOrange-400"
          >
            <option value="date_desc">Sort: Newest Watched</option>
            <option value="date_asc">Sort: Oldest Watched</option>
            <option value="rating_desc">Sort: Highest Rated</option>
            <option value="rating_asc">Sort: Lowest Rated</option>
            <option value="imdb_desc">Sort: Highest IMDb</option>
            <option value="delta_desc">Sort: Biggest Gem vs IMDb</option>
            <option value="runtime_desc">Sort: Longest Runtime</option>
          </select>

          <span className="ml-auto text-zinc-400 tabular-nums">
            Showing <strong className="text-white">{filtered.length}</strong> of {items.length}
          </span>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-zinc-400">
          No titles match those filters. Try clearing your search or lowering the minimum rating.
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filtered.map((item) => (
            <PosterCard key={item.id} item={item} onClick={onSelectItem} compact />
          ))}
        </div>
      ) : (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.04] text-[11px] uppercase tracking-wider text-zinc-400 border-b border-white/10">
                <tr>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">You</th>
                  <th className="py-3 px-3">IMDb</th>
                  <th className="py-3 px-3">Diff</th>
                  <th className="py-3 px-3 hidden sm:table-cell">Runtime</th>
                  <th className="py-3 px-4 hidden md:table-cell">Watched</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => onSelectItem?.(item)}
                    className="hover:bg-cinemaViolet-500/10 cursor-pointer transition"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">
                        {item.type === 'episode' && item.episodeTitle ? item.episodeTitle : item.title}
                      </div>
                      {item.type === 'episode' && item.showTitle && (
                        <div className="text-xs text-zinc-400">{item.showTitle}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-zinc-300 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        {item.type === 'episode' ? (
                          <Tv className="w-3.5 h-3.5 text-cinemaViolet-400" />
                        ) : (
                          <Film className="w-3.5 h-3.5 text-cinemaOrange-400" />
                        )}
                        {typeLabel(item.type)}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-bold tabular-nums text-white">
                      {item.yourRating ? `${item.yourRating}/10` : '—'}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-amber-300">
                      {item.imdbRating != null ? (
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3 h-3 fill-amber-300" />
                          {item.imdbRating.toFixed(1)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td
                      className={`py-3 px-3 font-semibold tabular-nums ${
                        item.delta > 0
                          ? 'text-cinemaViolet-300'
                          : item.delta < 0
                          ? 'text-cinemaOrange-300'
                          : 'text-zinc-400'
                      }`}
                    >
                      {formatDelta(item.delta)}
                    </td>
                    <td className="py-3 px-3 text-zinc-400 hidden sm:table-cell whitespace-nowrap">
                      {formatRuntime(item.runtimeMins)}
                    </td>
                    <td className="py-3 px-4 text-zinc-400 hidden md:table-cell whitespace-nowrap">
                      {formatDate((item.lastWatchedAt || item.date || '').slice(0, 10))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
