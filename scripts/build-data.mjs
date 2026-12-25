import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const args = new Set(process.argv.slice(2));
const SKIP_TRAKT = args.has('--skip-trakt');
const SKIP_TMDB = args.has('--skip-tmdb');

// --- Minimal zero-dependency .env loader ---
function loadEnvFile() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env) || process.env[key] === '') {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const REVIEW_YEAR = Number(process.env.REVIEW_YEAR || 2026);
const TRAKT_CLIENT_ID = (process.env.TRAKT_CLIENT_ID || '').trim();
const TRAKT_USERNAME = (process.env.TRAKT_USERNAME || '').trim();
const TRAKT_ACCESS_TOKEN = (process.env.TRAKT_ACCESS_TOKEN || '').trim();
const TMDB_API_KEY = (process.env.TMDB_API_KEY || '').trim();

const CSV_PATH = path.join(ROOT, 'data', 'imdb_ratings.csv');
const TMDB_CACHE_PATH = path.join(ROOT, 'data', 'tmdb_cache.json');
const OUTPUT_PATH = path.join(ROOT, 'public', 'data', `year_${REVIEW_YEAR}.json`);

// --- German -> English translation maps for IMDb CSV exports ---
const TYPE_MAP = {
  Fernsehepisode: 'episode',
  'TV Episode': 'episode',
  Film: 'movie',
  Movie: 'movie',
  Fernsehserie: 'show',
  'TV Series': 'show',
  Miniserie: 'miniseries',
  'TV Mini Series': 'miniseries',
  Fernsehfilm: 'tv_movie',
  'TV Movie': 'tv_movie',
  Kurzfilm: 'short',
  Short: 'short',
  Video: 'video',
  Videospiel: 'game',
  'Video Game': 'game',
};

const GENRE_MAP = {
  Abenteuer: 'Adventure',
  Action: 'Action',
  Animation: 'Animation',
  Biografie: 'Biography',
  Dokumentarfilm: 'Documentary',
  Drama: 'Drama',
  Familienfilm: 'Family',
  Fantasy: 'Fantasy',
  Geschichte: 'History',
  Horror: 'Horror',
  'Komödie': 'Comedy',
  Krimi: 'Crime',
  Kriegsfilm: 'War',
  Kurzfilm: 'Short',
  Liebesfilm: 'Romance',
  Musical: 'Musical',
  Musikfilm: 'Music',
  Mystery: 'Mystery',
  'Science-Fiction': 'Sci-Fi',
  Sportfilm: 'Sport',
  Thriller: 'Thriller',
  Western: 'Western',
  Filmnoir: 'Film-Noir',
};

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function parseCSV(str) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    const n = str[i + 1];
    if (inQuotes) {
      if (c === '"' && n === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\r' && n === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function round(num, digits = 2) {
  if (!Number.isFinite(num)) return 0;
  const f = 10 ** digits;
  return Math.round(num * f) / f;
}

function translateGenres(raw) {
  if (!raw) return [];
  return raw
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean)
    .map((g) => GENRE_MAP[g] || g);
}

// Detect show names accurately even when show titles contain colons (e.g. "Dexter: Resurrection: Game On")
// while avoiding splitting episode subtitles like "Stranger Things: Chapter Four: Sorcerer" into the show name.
const EPISODE_SUBPREFIX_RE = /:\s*(Chapter|Episode|Part|Vol\.?|Volume|Book|Act)\s+/i;

function buildShowPrefixSet(episodeRows, knownShows) {
  const prefixCounts = new Map();
  for (const title of episodeRows) {
    const parts = title.split(': ');
    for (let len = 1; len < parts.length; len++) {
      const prefix = parts.slice(0, len).join(': ').trim();
      prefixCounts.set(prefix, (prefixCounts.get(prefix) || 0) + 1);
    }
  }
  const exactShows = new Set(knownShows.map((s) => s.trim()));
  const set = new Set(exactShows);
  for (const [prefix, count] of prefixCounts.entries()) {
    if (count >= 2 && prefix.length >= 2) {
      if (EPISODE_SUBPREFIX_RE.test(prefix) && !exactShows.has(prefix)) continue;
      set.add(prefix);
    }
  }
  return { exactShows, knownPrefixes: set };
}

function splitEpisodeTitle(fullTitle, prefixInfo) {
  const { exactShows, knownPrefixes } = prefixInfo;
  const parts = fullTitle.split(': ');
  if (parts.length <= 1) return { showTitle: fullTitle, episodeTitle: fullTitle };
  // 1. Prefer exact match from TV series / miniseries rows
  for (let len = parts.length - 1; len >= 1; len--) {
    const candidate = parts.slice(0, len).join(': ').trim();
    if (exactShows.has(candidate)) {
      return {
        showTitle: candidate,
        episodeTitle: parts.slice(len).join(': ').trim(),
      };
    }
  }
  // 2. Otherwise prefer longest recurring colon prefix
  for (let len = parts.length - 1; len >= 1; len--) {
    const candidate = parts.slice(0, len).join(': ').trim();
    if (knownPrefixes.has(candidate)) {
      return {
        showTitle: candidate,
        episodeTitle: parts.slice(len).join(': ').trim(),
      };
    }
  }
  return {
    showTitle: parts[0].trim(),
    episodeTitle: parts.slice(1).join(': ').trim(),
  };
}

function computeLongestStreak(dateSet) {
  if (dateSet.size === 0) return { longest: 0, start: null, end: null };
  const sorted = [...dateSet].sort();
  let best = 1;
  let bestStart = sorted[0];
  let bestEnd = sorted[0];
  let cur = 1;
  let curStart = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T12:00:00Z`).getTime();
    const curr = new Date(`${sorted[i]}T12:00:00Z`).getTime();
    const diffDays = Math.round((curr - prev) / 86400000);
    if (diffDays === 1) {
      cur++;
    } else {
      cur = 1;
      curStart = sorted[i];
    }
    if (cur > best) {
      best = cur;
      bestStart = curStart;
      bestEnd = sorted[i];
    }
  }
  return { longest: best, start: bestStart, end: bestEnd };
}

function loadTmdbCache() {
  if (!fs.existsSync(TMDB_CACHE_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(TMDB_CACHE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveTmdbCache(cache) {
  fs.mkdirSync(path.dirname(TMDB_CACHE_PATH), { recursive: true });
  fs.writeFileSync(TMDB_CACHE_PATH, JSON.stringify(cache, null, 2));
}

const inFlightTmdb = new Map();

async function tmdbFetch(endpoint, attempt = 1) {
  const isV4Token = TMDB_API_KEY.startsWith('eyJ');
  const sep = endpoint.includes('?') ? '&' : '?';
  const url = isV4Token
    ? `https://api.themoviedb.org/3${endpoint}`
    : `https://api.themoviedb.org/3${endpoint}${sep}api_key=${encodeURIComponent(TMDB_API_KEY)}`;
  const headers = isV4Token
    ? { Authorization: `Bearer ${TMDB_API_KEY}`, Accept: 'application/json' }
    : { Accept: 'application/json' };
  const res = await fetch(url, { headers });
  if (res.status === 429 && attempt <= 4) {
    const retryAfter = Number(res.headers.get('retry-after') || 2);
    await sleep(Math.max(1000, retryAfter * 1000));
    return tmdbFetch(endpoint, attempt + 1);
  }
  if (!res.ok) {
    throw new Error(`TMDB ${res.status} on ${endpoint}`);
  }
  return res.json();
}

async function fetchTmdbShowCached(showTmdbId, cache) {
  const showKey = `show_id:${showTmdbId}`;
  const cached = cache[showKey];
  if (cached && 'originalLanguage' in cached) return cached;
  if (inFlightTmdb.has(showKey)) return inFlightTmdb.get(showKey);
  const promise = (async () => {
    const show = await tmdbFetch(`/tv/${showTmdbId}`);
    const showArt = {
      posterUrl: tmdbImage(show.poster_path, 'w500'),
      backdropUrl: tmdbImage(show.backdrop_path, 'w1280'),
      originalLanguage: show.original_language || null,
      originCountry: Array.isArray(show.origin_country) ? show.origin_country : [],
      tmdbGenreIds: Array.isArray(show.genres) ? show.genres.map((g) => g.id) : [],
    };
    cache[showKey] = showArt;
    return showArt;
  })().finally(() => inFlightTmdb.delete(showKey));
  inFlightTmdb.set(showKey, promise);
  return promise;
}

async function fetchTmdbMovieCached(movieTmdbId, cache) {
  const movieKey = `movie_id:${movieTmdbId}`;
  const cached = cache[movieKey];
  if (cached && 'originalLanguage' in cached) return cached;
  if (inFlightTmdb.has(movieKey)) return inFlightTmdb.get(movieKey);
  const promise = (async () => {
    const movie = await tmdbFetch(`/movie/${movieTmdbId}`);
    const movieArt = {
      posterUrl: tmdbImage(movie.poster_path, 'w500'),
      backdropUrl: tmdbImage(movie.backdrop_path, 'w1280'),
      originalLanguage: movie.original_language || null,
      originCountry: Array.isArray(movie.origin_country) ? movie.origin_country : [],
      tmdbGenreIds: Array.isArray(movie.genres) ? movie.genres.map((g) => g.id) : [],
    };
    cache[movieKey] = movieArt;
    return movieArt;
  })().finally(() => inFlightTmdb.delete(movieKey));
  inFlightTmdb.set(movieKey, promise);
  return promise;
}

function tmdbImage(filePath, size = 'w500') {
  return filePath ? `https://image.tmdb.org/t/p/${size}${filePath}` : null;
}

async function fetchTmdbArtworkForItem(item, cache) {
  const cacheKey = item.imdbId || `${item.type}:${item.showTitle || item.title}:${item.year || ''}`;
  const cached = cache[cacheKey];
  // Re-fetch older cache entries that don't yet include language/origin metadata (needed for Anime & Tamil detection)
  if (cached && 'originalLanguage' in cached) return cached;

  let posterUrl = cached?.posterUrl || null;
  let backdropUrl = cached?.backdropUrl || null;
  let stillUrl = cached?.stillUrl || null;
  let tmdbId = cached?.tmdbId || item.tmdbId || null;
  let originalLanguage = null;
  let originCountry = [];
  let tmdbGenreIds = [];

  try {
    // 0. Fast path when Trakt already provided the TMDB ID (deduplicated per show/movie!)
    if (item.type === 'episode' && item.tmdbId) {
      const showArt = await fetchTmdbShowCached(item.tmdbId, cache);
      if (showArt.posterUrl && showArt.originalLanguage) {
        const art = {
          posterUrl: showArt.posterUrl,
          backdropUrl: showArt.backdropUrl,
          stillUrl: cached?.stillUrl || null,
          tmdbId: item.tmdbId,
          originalLanguage: showArt.originalLanguage,
          originCountry: showArt.originCountry || [],
          tmdbGenreIds: showArt.tmdbGenreIds || [],
        };
        cache[cacheKey] = art;
        return art;
      }
    } else if ((item.type === 'movie' || item.type === 'tv_movie') && item.tmdbId) {
      const movieArt = await fetchTmdbMovieCached(item.tmdbId, cache);
      if (movieArt.posterUrl && movieArt.originalLanguage) {
        const art = {
          posterUrl: movieArt.posterUrl,
          backdropUrl: movieArt.backdropUrl,
          stillUrl: null,
          tmdbId: item.tmdbId,
          originalLanguage: movieArt.originalLanguage,
          originCountry: movieArt.originCountry || [],
          tmdbGenreIds: movieArt.tmdbGenreIds || [],
        };
        cache[cacheKey] = art;
        return art;
      }
    }

    // 1. Direct lookup via IMDb ID
    if (item.imdbId) {
      const data = await tmdbFetch(`/find/${encodeURIComponent(item.imdbId)}?external_source=imdb_id`);
      const movieHit = data.movie_results?.[0];
      const tvHit = data.tv_results?.[0];
      const epHit = data.tv_episode_results?.[0];

      if (movieHit) {
        tmdbId = movieHit.id;
        posterUrl = tmdbImage(movieHit.poster_path, 'w500');
        backdropUrl = tmdbImage(movieHit.backdrop_path, 'w1280');
        originalLanguage = movieHit.original_language || null;
        originCountry = Array.isArray(movieHit.origin_country) ? movieHit.origin_country : [];
        tmdbGenreIds = Array.isArray(movieHit.genre_ids) ? movieHit.genre_ids : [];
      } else if (tvHit) {
        tmdbId = tvHit.id;
        posterUrl = tmdbImage(tvHit.poster_path, 'w500');
        backdropUrl = tmdbImage(tvHit.backdrop_path, 'w1280');
        originalLanguage = tvHit.original_language || null;
        originCountry = Array.isArray(tvHit.origin_country) ? tvHit.origin_country : [];
        tmdbGenreIds = Array.isArray(tvHit.genre_ids) ? tvHit.genre_ids : [];
      } else if (epHit) {
        stillUrl = tmdbImage(epHit.still_path, 'w780');
        if (epHit.show_id) {
          const showArt = await fetchTmdbShowCached(epHit.show_id, cache);
          posterUrl = showArt.posterUrl;
          backdropUrl = showArt.backdropUrl;
          originalLanguage = showArt.originalLanguage || null;
          originCountry = showArt.originCountry || [];
          tmdbGenreIds = showArt.tmdbGenreIds || [];
          tmdbId = epHit.show_id;
        }
      }
    }

    // 2. Fallback search by show or movie title (also used if language metadata wasn't found)
    if ((!posterUrl || !originalLanguage) && (item.showTitle || item.title)) {
      const queryTitle = item.type === 'episode' ? item.showTitle || item.title : item.title;
      const showCacheKey = `search:${item.type === 'movie' ? 'movie' : 'tv'}:${queryTitle.toLowerCase()}`;
      const cachedSearch = cache[showCacheKey];
      if (cachedSearch && 'originalLanguage' in cachedSearch) {
        posterUrl = posterUrl || cachedSearch.posterUrl;
        backdropUrl = backdropUrl || cachedSearch.backdropUrl;
        originalLanguage = originalLanguage || cachedSearch.originalLanguage;
        if (!originCountry.length) originCountry = cachedSearch.originCountry || [];
        if (!tmdbGenreIds.length) tmdbGenreIds = cachedSearch.tmdbGenreIds || [];
      } else {
        const endpoint =
          item.type === 'movie' || item.type === 'tv_movie'
            ? `/search/movie?query=${encodeURIComponent(queryTitle)}${item.year ? `&year=${item.year}` : ''}`
            : `/search/tv?query=${encodeURIComponent(queryTitle)}`;
        const searchRes = await tmdbFetch(endpoint);
        const hit = searchRes.results?.[0];
        if (hit) {
          const entry = {
            posterUrl: tmdbImage(hit.poster_path, 'w500'),
            backdropUrl: tmdbImage(hit.backdrop_path, 'w1280'),
            originalLanguage: hit.original_language || null,
            originCountry: Array.isArray(hit.origin_country) ? hit.origin_country : [],
            tmdbGenreIds: Array.isArray(hit.genre_ids) ? hit.genre_ids : [],
          };
          cache[showCacheKey] = entry;
          posterUrl = posterUrl || entry.posterUrl;
          backdropUrl = backdropUrl || entry.backdropUrl;
          originalLanguage = originalLanguage || entry.originalLanguage;
          if (!originCountry.length) originCountry = entry.originCountry;
          if (!tmdbGenreIds.length) tmdbGenreIds = entry.tmdbGenreIds;
        }
      }
    }
  } catch (err) {
    console.warn(`  [TMDB] Warning for "${item.title}": ${err.message}`);
    return { posterUrl, backdropUrl, stillUrl, tmdbId, originalLanguage, originCountry, tmdbGenreIds };
  }

  const art = { posterUrl, backdropUrl, stillUrl, tmdbId, originalLanguage, originCountry, tmdbGenreIds };
  cache[cacheKey] = art;
  return art;
}

async function mapWithConcurrency(items, concurrency, fn) {
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const current = idx++;
      await fn(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function traktGetJson(url, attempt = 1) {
  const headers = {
    'Content-Type': 'application/json',
    'trakt-api-version': '2',
    'trakt-api-key': TRAKT_CLIENT_ID,
  };
  if (TRAKT_ACCESS_TOKEN) {
    headers.Authorization = `Bearer ${TRAKT_ACCESS_TOKEN}`;
  }
  const res = await fetch(url, { headers });
  if (res.status === 429 && attempt <= 4) {
    const retryAfter = Number(res.headers.get('retry-after') || 2);
    console.warn(`  [Trakt] Rate limited (429), waiting ${retryAfter}s...`);
    await sleep(Math.max(1000, retryAfter * 1000));
    return traktGetJson(url, attempt + 1);
  }
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('Trakt returned 401 Unauthorized (check TRAKT_CLIENT_ID, TRAKT_ACCESS_TOKEN, or profile privacy).');
    }
    if (res.status === 404) {
      throw new Error(`Trakt user "${TRAKT_USERNAME}" not found (check TRAKT_USERNAME).`);
    }
    throw new Error(`Trakt API error ${res.status} on ${url}`);
  }
  const data = await res.json();
  return { data, headers: res.headers };
}

async function fetchTraktHistory(year) {
  const startAt = `${year}-01-01T00:00:00.000Z`;
  let cursorEndAt = `${year}-12-31T23:59:59.999Z`;
  const seenEventIds = new Set();
  const allEntries = [];
  const MAX_WINDOWS = 45;
  const MAX_PAGES_PER_WINDOW = 60;
  let totalPagesFetched = 0;
  let windowsFetched = 0;
  let firstPageSampleHeaders = {};

  const baseHistoryUrl = TRAKT_ACCESS_TOKEN
    ? 'https://api.trakt.tv/sync/history'
    : `https://api.trakt.tv/users/${encodeURIComponent(TRAKT_USERNAME)}/history`;

  console.log(
    `[Trakt] Fetching ${year} watch history for @${TRAKT_USERNAME} (auth=${TRAKT_ACCESS_TOKEN ? 'oauth' : 'public'})...`
  );

  while (windowsFetched < MAX_WINDOWS && cursorEndAt >= startAt) {
    windowsFetched++;
    let page = 1;
    let totalPagesHeader = null;
    let limitHeader = null;
    let windowAdded = 0;
    let windowEarliest = null;
    let passedStartOfYear = false;

    while (page <= MAX_PAGES_PER_WINDOW) {
      const url = `${baseHistoryUrl}?start_at=${encodeURIComponent(startAt)}&end_at=${encodeURIComponent(cursorEndAt)}&limit=100&page=${page}&extended=full`;
      const { data: batch, headers } = await traktGetJson(url);
      totalPagesFetched++;

      if (windowsFetched === 1 && page === 1) {
        firstPageSampleHeaders = {
          page: headers.get('x-pagination-page'),
          limit: headers.get('x-pagination-limit'),
          pageCount: headers.get('x-pagination-page-count'),
          itemCount: headers.get('x-pagination-item-count'),
        };
        console.log(
          `  [Trakt] Window 1 pagination headers: limit=${firstPageSampleHeaders.limit}, pageCount=${firstPageSampleHeaders.pageCount}, itemCount=${firstPageSampleHeaders.itemCount}`
        );
      }
      if (page === 1) {
        limitHeader = Number(headers.get('x-pagination-limit') || 0) || null;
        totalPagesHeader = Number(headers.get('x-pagination-page-count') || 0) || null;
      }

      if (!Array.isArray(batch) || batch.length === 0) break;

      let addedThisPage = 0;
      for (const ev of batch) {
        if (ev.watched_at && ev.watched_at < startAt) {
          passedStartOfYear = true;
          continue;
        }
        if (ev.watched_at && (!windowEarliest || ev.watched_at < windowEarliest)) {
          windowEarliest = ev.watched_at;
        }
        const evId =
          ev.id != null
            ? String(ev.id)
            : `${ev.type}:${ev.watched_at}:${ev.episode?.ids?.trakt || ev.movie?.ids?.trakt}`;
        if (seenEventIds.has(evId)) continue;
        seenEventIds.add(evId);
        allEntries.push(ev);
        addedThisPage++;
        windowAdded++;
      }

      console.log(
        `  [Trakt] W${windowsFetched} P${page}/${totalPagesHeader || '?'} (received=${batch.length}, added=${addedThisPage}, total=${allEntries.length})`
      );

      if (passedStartOfYear || addedThisPage === 0) break;
      if (totalPagesHeader && page >= totalPagesHeader && (!limitHeader || batch.length < limitHeader)) {
        if (batch.length < 25 || totalPagesHeader > 1) break;
      }

      page++;
      await sleep(100);
    }

    // If this window added new events and hasn't passed Jan 1, slide end_at backwards to 1s before the earliest event
    // This handles Trakt capping each unauthenticated /history query window at 25 items!
    if (passedStartOfYear || windowAdded === 0 || !windowEarliest) break;
    const prevMs = Date.parse(windowEarliest) - 1000;
    if (!Number.isFinite(prevMs)) break;
    const nextCursor = new Date(prevMs).toISOString();
    if (nextCursor >= cursorEndAt || nextCursor < startAt) break;
    cursorEndAt = nextCursor;
    await sleep(120);
  }

  const fromHistoryCount = allEntries.length;

  // Cross-check /watched/movies and /watched/shows in case /history missed any plays
  const historyMovieIds = new Set();
  const historyEpKeys = new Set();
  for (const ev of allEntries) {
    if (ev.type === 'movie' && ev.movie) {
      if (ev.movie.ids?.trakt) historyMovieIds.add(`t:${ev.movie.ids.trakt}`);
      if (ev.movie.ids?.imdb) historyMovieIds.add(`i:${ev.movie.ids.imdb}`);
    } else if (ev.type === 'episode' && ev.show && ev.episode) {
      const shId = ev.show.ids?.trakt || ev.show.title;
      historyEpKeys.add(`${shId}:S${ev.episode.season}E${ev.episode.number}`);
    }
  }

  async function fetchPaginatedWatched(kind) {
    const out = [];
    const seen = new Set();
    let p = 1;
    const baseWatched = TRAKT_ACCESS_TOKEN
      ? `https://api.trakt.tv/sync/watched/${kind}`
      : `https://api.trakt.tv/users/${encodeURIComponent(TRAKT_USERNAME)}/watched/${kind}`;
    while (p <= 40) {
      const url = `${baseWatched}?extended=full&page=${p}&limit=100`;
      const { data: batch, headers } = await traktGetJson(url);
      if (!Array.isArray(batch) || batch.length === 0) break;
      let added = 0;
      for (const row of batch) {
        const key = kind === 'movies' ? row.movie?.ids?.trakt : row.show?.ids?.trakt;
        if (key && seen.has(key)) continue;
        if (key) seen.add(key);
        out.push(row);
        added++;
      }
      const pCount = Number(headers.get('x-pagination-page-count') || 0);
      if (added === 0) break;
      if (pCount && p >= pCount) break;
      if (!pCount) break;
      p++;
      await sleep(100);
    }
    return out;
  }

  let addedFromWatchedMovies = 0;
  let addedFromWatchedShows = 0;
  let watchedMoviesRawCount = 0;
  let watchedShowsRawCount = 0;
  let watchedShowsError = null;
  let watchedShowsSample = null;

  try {
    const watchedMovies = await fetchPaginatedWatched('movies');
    watchedMoviesRawCount = watchedMovies.length;
    for (const row of watchedMovies) {
      const wAt = row.last_watched_at || '';
      if (!wAt.startsWith(`${year}-`) || !row.movie) continue;
      const m = row.movie;
      if (
        (m.ids?.trakt && historyMovieIds.has(`t:${m.ids.trakt}`)) ||
        (m.ids?.imdb && historyMovieIds.has(`i:${m.ids.imdb}`))
      ) {
        continue;
      }
      allEntries.push({ type: 'movie', watched_at: wAt, movie: m, fromWatchedFallback: true });
      addedFromWatchedMovies++;
    }
  } catch (err) {
    console.warn(`  [Trakt] Could not fetch /watched/movies: ${err.message}`);
  }

  try {
    const watchedShows = await fetchPaginatedWatched('shows');
    watchedShowsRawCount = watchedShows.length;
    if (watchedShows[0]) {
      watchedShowsSample = {
        keys: Object.keys(watchedShows[0]),
        showTitle: watchedShows[0].show?.title || null,
        lastWatchedAt: watchedShows[0].last_watched_at || null,
        seasonsCount: Array.isArray(watchedShows[0].seasons) ? watchedShows[0].seasons.length : null,
      };
    }
    for (const row of watchedShows) {
      if (!row.show || !Array.isArray(row.seasons)) continue;
      const sh = row.show;
      const shId = sh.ids?.trakt || sh.title;
      for (const season of row.seasons) {
        for (const ep of season.episodes || []) {
          const wAt = ep.last_watched_at || '';
          if (!wAt.startsWith(`${year}-`)) continue;
          const epKey = `${shId}:S${season.number}E${ep.number}`;
          if (historyEpKeys.has(epKey)) continue;
          historyEpKeys.add(epKey);
          const code = `S${String(season.number).padStart(2, '0')}E${String(ep.number).padStart(2, '0')}`;
          allEntries.push({
            type: 'episode',
            watched_at: wAt,
            show: sh,
            episode: {
              season: season.number,
              number: ep.number,
              title: code,
              runtime: sh.runtime || 0,
              ids: { trakt: `${shId}:${code}` },
            },
            fromWatchedFallback: true,
          });
          addedFromWatchedShows++;
        }
      }
    }
    if (addedFromWatchedMovies || addedFromWatchedShows) {
      console.log(
        `  [Trakt] Added from /watched fallback: ${addedFromWatchedMovies} movies, ${addedFromWatchedShows} episodes`
      );
    }
  } catch (err) {
    watchedShowsError = err.message;
    console.warn(`  [Trakt] Could not fetch /watched/shows: ${err.message}`);
  }

  let stats = null;
  try {
    const res = await traktGetJson(`https://api.trakt.tv/users/${encodeURIComponent(TRAKT_USERNAME)}/stats`);
    stats = {
      moviesWatched: res.data?.movies?.watched ?? null,
      episodesWatched: res.data?.episodes?.watched ?? null,
      showsWatched: res.data?.shows?.watched ?? null,
    };
  } catch (err) {
    console.warn(`  [Trakt] Could not fetch /stats: ${err.message}`);
  }

  return {
    entries: allEntries,
    debug: {
      authMode: TRAKT_ACCESS_TOKEN ? 'oauth' : 'public',
      windowsFetched,
      pagesFetched: totalPagesFetched,
      paginationHeaders: firstPageSampleHeaders,
      fromHistoryCount,
      watchedMoviesRawCount,
      addedFromWatchedMovies,
      watchedShowsRawCount,
      addedFromWatchedShows,
      watchedShowsError,
      watchedShowsSample,
      totalReceived: allEntries.length,
      accountAllTimeStats: stats,
    },
  };
}

async function main() {
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error(`IMDb CSV not found at ${CSV_PATH}`);
  }

  // 1. Parse IMDb CSV
  const csvRaw = fs.readFileSync(CSV_PATH, 'utf8');
  const parsedRows = parseCSV(csvRaw);
  const header = parsedRows[0].map((h) => h.trim());
  const col = (name) => header.indexOf(name);

  const allImdbRows = parsedRows
    .slice(1)
    .filter((r) => r.length >= 10 && r[col('Const')])
    .map((r) => {
      const rawType = (r[col('Title Type')] || '').trim();
      const type = TYPE_MAP[rawType] || 'other';
      const origTitle = (r[col('Original Title')] || r[col('Title')] || '').trim();
      const localTitle = (r[col('Title')] || origTitle).trim();
      return {
        imdbId: r[col('Const')].trim(),
        yourRating: Number(r[col('Your Rating')]) || 0,
        dateRated: (r[col('Date Rated')] || '').trim(),
        title: origTitle,
        localTitle,
        imdbUrl: (r[col('URL')] || `https://www.imdb.com/title/${r[col('Const')].trim()}`).trim(),
        type,
        imdbRating: Number(r[col('IMDb Rating')]) || null,
        runtimeMins: Number(r[col('Runtime (mins)')]) || 0,
        year: Number(r[col('Year')]) || null,
        genres: translateGenres(r[col('Genres')]),
        numVotes: Number(r[col('Num Votes')]) || 0,
        releaseDate: (r[col('Release Date')] || '').trim(),
        directors: (r[col('Directors')] || '')
          .split(',')
          .map((d) => d.trim())
          .filter(Boolean),
      };
    });

  // Build smart show prefix list using full history so colons in show names are preserved
  const allEpisodeTitles = allImdbRows.filter((r) => r.type === 'episode').map((r) => r.title);
  const allShowTitles = allImdbRows
    .filter((r) => r.type === 'show' || r.type === 'miniseries')
    .map((r) => r.title);
  const knownPrefixes = buildShowPrefixSet(allEpisodeTitles, allShowTitles);

  const nonGameAllTime = allImdbRows.filter((r) => r.type !== 'game' && r.yourRating > 0);
  const allTimeAvg =
    nonGameAllTime.length > 0
      ? round(nonGameAllTime.reduce((s, r) => s + r.yourRating, 0) / nonGameAllTime.length)
      : 0;
  const allTimeDist = Array.from({ length: 10 }, (_, idx) => {
    const score = idx + 1;
    const count = nonGameAllTime.filter((r) => r.yourRating === score).length;
    return { score, count, pct: round((count / Math.max(1, nonGameAllTime.length)) * 100, 1) };
  });

  const excludedGamesCount = allImdbRows.filter(
    (r) => r.dateRated.startsWith(`${REVIEW_YEAR}-`) && r.type === 'game'
  ).length;

  // Map all-time IMDb ratings by IMDb ID for enrichment with Trakt
  const imdbById = new Map(allImdbRows.map((r) => [r.imdbId, r]));

  const yearImdbRows = nonGameAllTime
    .filter((r) => r.dateRated.startsWith(`${REVIEW_YEAR}-`))
    .map((r) => {
      const split =
        r.type === 'episode'
          ? splitEpisodeTitle(r.title, knownPrefixes)
          : { showTitle: r.type === 'show' || r.type === 'miniseries' ? r.title : null, episodeTitle: null };
      const delta = r.imdbRating != null ? round(r.yourRating - r.imdbRating, 1) : null;
      return {
        id: r.imdbId,
        imdbId: r.imdbId,
        showImdbId: r.type === 'show' || r.type === 'miniseries' ? r.imdbId : null,
        tmdbId: null,
        title: r.title,
        showTitle: split.showTitle,
        episodeTitle: split.episodeTitle,
        season: null,
        episode: null,
        type: r.type,
        yourRating: r.yourRating,
        imdbRating: r.imdbRating,
        delta,
        numVotes: r.numVotes,
        runtimeMins: r.runtimeMins,
        year: r.year,
        releaseDate: r.releaseDate,
        date: r.dateRated,
        month: Number(r.dateRated.slice(5, 7)) || 1,
        genres: r.genres,
        directors: r.directors,
        imdbUrl: r.imdbUrl,
        traktWatchedCount: 0,
        lastWatchedAt: null,
        posterUrl: null,
        backdropUrl: null,
        stillUrl: null,
        originalLanguage: null,
        originCountry: [],
        tmdbGenreIds: [],
        source: ['imdb'],
      };
    });

  // 2. Optional Trakt API v2 enrichment
  let traktUsed = false;
  let traktError = null;
  let traktInsights = null;
  const itemsByKey = new Map(yearImdbRows.map((item) => [item.imdbId, item]));
  const watchEvents = [];

  if (!SKIP_TRAKT && TRAKT_CLIENT_ID && TRAKT_USERNAME) {
    try {
      const { entries: history, debug: traktDebug } = await fetchTraktHistory(REVIEW_YEAR);
      traktUsed = true;

      const hourBuckets = Array(24).fill(0);
      const rewatchItems = new Map();
      const showWatchMap = new Map();
      const seenEpisodeOrMovie = new Map();
      let totalWatchMinutes = 0;

      for (const ev of history) {
        const watchedAt = ev.watched_at;
        const date = watchedAt ? watchedAt.slice(0, 10) : null;
        if (!date || !date.startsWith(`${REVIEW_YEAR}-`)) continue;

        const hour = new Date(watchedAt).getUTCHours();
        hourBuckets[hour]++;

        if (ev.type === 'movie' && ev.movie) {
          const m = ev.movie;
          const imdbId = m.ids?.imdb || null;
          const tmdbId = m.ids?.tmdb || null;
          const key = imdbId || `trakt:movie:${m.ids?.trakt}`;
          const runtime = m.runtime || imdbById.get(imdbId)?.runtimeMins || 0;
          totalWatchMinutes += runtime;
          seenEpisodeOrMovie.set(key, (seenEpisodeOrMovie.get(key) || 0) + 1);
          if (seenEpisodeOrMovie.get(key) > 1) {
            rewatchItems.set(key, { title: m.title, count: seenEpisodeOrMovie.get(key), type: 'movie' });
          }

          watchEvents.push({ type: 'movie', date, runtime, title: m.title, imdbId });

          if (itemsByKey.has(key)) {
            const existing = itemsByKey.get(key);
            existing.traktWatchedCount++;
            existing.tmdbId = existing.tmdbId || tmdbId;
            if (!existing.originalLanguage && m.language) existing.originalLanguage = m.language;
            if (!existing.originCountry?.length && m.country) existing.originCountry = [m.country.toUpperCase()];
            if (!existing.source.includes('trakt')) existing.source.push('trakt');
            if (!existing.lastWatchedAt || watchedAt > existing.lastWatchedAt) {
              existing.lastWatchedAt = watchedAt;
            }
          } else {
            const rated = imdbId ? imdbById.get(imdbId) : null;
            itemsByKey.set(key, {
              id: key,
              imdbId,
              tmdbId,
              title: m.title,
              showTitle: null,
              episodeTitle: null,
              season: null,
              episode: null,
              type: 'movie',
              yourRating: rated?.yourRating || null,
              imdbRating: rated?.imdbRating || (m.rating ? round(m.rating, 1) : null),
              delta:
                rated?.yourRating && rated?.imdbRating
                  ? round(rated.yourRating - rated.imdbRating, 1)
                  : null,
              numVotes: rated?.numVotes || m.votes || 0,
              runtimeMins: runtime,
              year: m.year || rated?.year || null,
              releaseDate: m.released || rated?.releaseDate || '',
              date,
              month: Number(date.slice(5, 7)),
              genres:
                rated?.genres?.length
                  ? rated.genres
                  : (m.genres || []).map((g) => g.charAt(0).toUpperCase() + g.slice(1)),
              directors: rated?.directors || [],
              imdbUrl: imdbId ? `https://www.imdb.com/title/${imdbId}` : null,
              traktWatchedCount: 1,
              lastWatchedAt: watchedAt,
              posterUrl: null,
              backdropUrl: null,
              stillUrl: null,
              originalLanguage: m.language || null,
              originCountry: m.country ? [m.country.toUpperCase()] : [],
              tmdbGenreIds: [],
              source: rated ? ['trakt', 'imdb'] : ['trakt'],
            });
          }
        } else if (ev.type === 'episode' && ev.episode && ev.show) {
          const ep = ev.episode;
          const sh = ev.show;
          const imdbId = ep.ids?.imdb || null;
          const showImdbId = sh.ids?.imdb || null;
          const showTmdbId = sh.ids?.tmdb || null;
          const key = imdbId || `trakt:ep:${ep.ids?.trakt}`;
          const runtime = ep.runtime || sh.runtime || imdbById.get(imdbId)?.runtimeMins || 0;
          totalWatchMinutes += runtime;
          seenEpisodeOrMovie.set(key, (seenEpisodeOrMovie.get(key) || 0) + 1);
          if (seenEpisodeOrMovie.get(key) > 1) {
            rewatchItems.set(key, {
              title: `${sh.title}: ${ep.title}`,
              count: seenEpisodeOrMovie.get(key),
              type: 'episode',
            });
          }

          watchEvents.push({ type: 'episode', date, runtime, showTitle: sh.title, imdbId });

          const sEntry = showWatchMap.get(sh.title) || {
            showTitle: sh.title,
            episodes: 0,
            minutes: 0,
            imdbId: sh.ids?.imdb || null,
            tmdbId: showTmdbId,
          };
          sEntry.episodes++;
          sEntry.minutes += runtime;
          showWatchMap.set(sh.title, sEntry);

          const code =
            ep.season != null && ep.number != null
              ? `S${String(ep.season).padStart(2, '0')}E${String(ep.number).padStart(2, '0')}`
              : null;

          if (itemsByKey.has(key)) {
            const existing = itemsByKey.get(key);
            existing.traktWatchedCount++;
            existing.showTitle = sh.title;
            existing.episodeTitle = ep.title || existing.episodeTitle;
            existing.season = ep.season ?? existing.season;
            existing.episode = ep.number ?? existing.episode;
            existing.episodeCode = code;
            existing.showImdbId = existing.showImdbId || showImdbId;
            existing.tmdbId = existing.tmdbId || showTmdbId;
            if (!existing.originalLanguage && sh.language) existing.originalLanguage = sh.language;
            if (!existing.originCountry?.length && sh.country) existing.originCountry = [sh.country.toUpperCase()];
            if (!existing.source.includes('trakt')) existing.source.push('trakt');
            if (!existing.lastWatchedAt || watchedAt > existing.lastWatchedAt) {
              existing.lastWatchedAt = watchedAt;
            }
          } else {
            const rated = imdbId ? imdbById.get(imdbId) : null;
            itemsByKey.set(key, {
              id: key,
              imdbId,
              showImdbId,
              tmdbId: showTmdbId,
              title: `${sh.title}: ${ep.title}`,
              showTitle: sh.title,
              episodeTitle: ep.title,
              season: ep.season ?? null,
              episode: ep.number ?? null,
              episodeCode: code,
              type: 'episode',
              yourRating: rated?.yourRating || null,
              imdbRating: rated?.imdbRating || (ep.rating ? round(ep.rating, 1) : null),
              delta:
                rated?.yourRating && rated?.imdbRating
                  ? round(rated.yourRating - rated.imdbRating, 1)
                  : null,
              numVotes: rated?.numVotes || ep.votes || 0,
              runtimeMins: runtime,
              year: sh.year || rated?.year || null,
              releaseDate: ep.first_aired ? ep.first_aired.slice(0, 10) : rated?.releaseDate || '',
              date,
              month: Number(date.slice(5, 7)),
              genres:
                rated?.genres?.length
                  ? rated.genres
                  : (sh.genres || []).map((g) => g.charAt(0).toUpperCase() + g.slice(1)),
              directors: rated?.directors || [],
              imdbUrl: imdbId ? `https://www.imdb.com/title/${imdbId}` : null,
              traktWatchedCount: 1,
              lastWatchedAt: watchedAt,
              posterUrl: null,
              backdropUrl: null,
              stillUrl: null,
              originalLanguage: sh.language || null,
              originCountry: sh.country ? [sh.country.toUpperCase()] : [],
              tmdbGenreIds: [],
              source: rated ? ['trakt', 'imdb'] : ['trakt'],
            });
          }
        }
      }

      const dayCounts = new Map();
      for (const ev of watchEvents) {
        dayCounts.set(ev.date, (dayCounts.get(ev.date) || 0) + 1);
      }
      let busiestDay = null;
      for (const [date, count] of dayCounts.entries()) {
        if (!busiestDay || count > busiestDay.count) busiestDay = { date, count };
      }

      traktInsights = {
        totalPlays: history.length,
        totalMoviesWatched: watchEvents.filter((e) => e.type === 'movie').length,
        totalEpisodesWatched: watchEvents.filter((e) => e.type === 'episode').length,
        totalWatchMinutes,
        totalWatchHours: round(totalWatchMinutes / 60, 1),
        earliestWatchDate: watchEvents.length
          ? watchEvents.reduce((min, e) => (e.date < min ? e.date : min), watchEvents[0].date)
          : null,
        latestWatchDate: watchEvents.length
          ? watchEvents.reduce((max, e) => (e.date > max ? e.date : max), watchEvents[0].date)
          : null,
        uniqueShowsWatched: showWatchMap.size,
        rewatchCount: [...rewatchItems.values()].reduce((s, r) => s + (r.count - 1), 0),
        topRewatches: [...rewatchItems.values()].sort((a, b) => b.count - a.count).slice(0, 5),
        busiestDay,
        mostBingedShows: [...showWatchMap.values()]
          .sort((a, b) => b.episodes - a.episodes || b.minutes - a.minutes)
          .slice(0, 10),
        hourOfDayUtc: hourBuckets.map((count, hour) => ({
          hour: `${String(hour).padStart(2, '0')}:00`,
          count,
        })),
        debug: traktDebug,
      };
    } catch (err) {
      traktError = err.message;
      console.warn(`[Trakt] Skipped due to error: ${err.message}`);
    }
  } else if (!SKIP_TRAKT) {
    if (TRAKT_CLIENT_ID && !TRAKT_USERNAME) {
      console.warn('[Trakt] TRAKT_CLIENT_ID is set, but TRAKT_USERNAME is missing — skipping Trakt fetch. Add TRAKT_USERNAME to .env or GitHub Actions secrets/variables.');
    } else {
      console.log('[Trakt] TRAKT_CLIENT_ID or TRAKT_USERNAME not set — using IMDb CSV data only.');
    }
  }

  const items = [...itemsByKey.values()];

  // 3. Optional TMDB cover art fetch
  let tmdbUsed = false;
  let tmdbError = null;
  let postersFetched = 0;

  if (!SKIP_TMDB && TMDB_API_KEY) {
    try {
      console.log(`[TMDB] Fetching cover art for ${items.length} items...`);
      const cache = loadTmdbCache();
      await mapWithConcurrency(items, 4, async (item) => {
        const art = await fetchTmdbArtworkForItem(item, cache);
        item.posterUrl = art.posterUrl;
        item.backdropUrl = art.backdropUrl;
        item.stillUrl = art.stillUrl;
        if (art.tmdbId) item.tmdbId = art.tmdbId;
        if (art.originalLanguage) item.originalLanguage = art.originalLanguage;
        if (art.originCountry?.length) item.originCountry = art.originCountry;
        if (art.tmdbGenreIds?.length) item.tmdbGenreIds = art.tmdbGenreIds;
        if (art.posterUrl) postersFetched++;
      });
      saveTmdbCache(cache);
      tmdbUsed = postersFetched > 0;
      console.log(`[TMDB] Resolved posters for ${postersFetched}/${items.length} items.`);
    } catch (err) {
      tmdbError = err.message;
      console.warn(`[TMDB] Skipped due to error: ${err.message}`);
    }
  } else if (!SKIP_TMDB) {
    console.log('[TMDB] TMDB_API_KEY not set — site will render stylized poster placeholders.');
  }

  // Classify Anime & Tamil using TMDB original_language / origin_country / Animation genre (id 16)
  for (const item of items) {
    const lang = (item.originalLanguage || '').toLowerCase();
    const countries = (item.originCountry || []).map((c) => c.toUpperCase());
    const isAnim = (item.genres || []).includes('Animation') || (item.tmdbGenreIds || []).includes(16);
    item.isAnime = isAnim && (lang === 'ja' || countries.includes('JP'));
    item.isTamil = lang === 'ta';
  }
  const animeCount = items.filter((i) => i.isAnime).length;
  const tamilCount = items.filter((i) => i.isTamil).length;

  // 4. Compute rich year-in-review analytics
  const ratedItems = items.filter((i) => i.yourRating != null && i.yourRating > 0);
  const movies = items.filter((i) => i.type === 'movie' || i.type === 'tv_movie');
  const episodes = items.filter((i) => i.type === 'episode');
  const series = items.filter((i) => i.type === 'show' || i.type === 'miniseries');

  const avgYourRating =
    ratedItems.length > 0
      ? round(ratedItems.reduce((s, i) => s + i.yourRating, 0) / ratedItems.length)
      : 0;
  const withImdb = ratedItems.filter((i) => i.imdbRating != null);
  const avgImdbRating =
    withImdb.length > 0
      ? round(withImdb.reduce((s, i) => s + i.imdbRating, 0) / withImdb.length)
      : 0;
  const avgDelta =
    withImdb.length > 0 ? round(avgYourRating - avgImdbRating, 2) : 0;

  // Combine runtime across ALL 2026 items (IMDb + Trakt) so partial Trakt history doesn't drop earlier months.
  // Multiply by traktWatchedCount so rewatches logged on Trakt are included without double-counting single watches.
  const totalMinutes = items.reduce(
    (s, i) => s + (i.runtimeMins || 0) * Math.max(1, i.traktWatchedCount || 1),
    0
  );

  // Monthly breakdown
  const monthly = MONTH_LABELS.map((label, idx) => {
    const m = idx + 1;
    const mItems = items.filter((i) => i.month === m);
    const mRated = mItems.filter((i) => i.yourRating != null && i.yourRating > 0);
    return {
      month: m,
      label,
      total: mItems.length,
      movies: mItems.filter((i) => i.type === 'movie' || i.type === 'tv_movie').length,
      episodes: mItems.filter((i) => i.type === 'episode').length,
      series: mItems.filter((i) => i.type === 'show' || i.type === 'miniseries').length,
      minutes: mItems.reduce((s, i) => s + (i.runtimeMins || 0), 0),
      avgRating:
        mRated.length > 0
          ? round(mRated.reduce((s, i) => s + i.yourRating, 0) / mRated.length, 2)
          : null,
    };
  });

  const peakMonth = monthly.reduce((best, m) => (m.total > best.total ? m : best), monthly[0]);

  // Rating distribution (target year vs all-time percentage)
  const ratingDistribution = Array.from({ length: 10 }, (_, idx) => {
    const score = idx + 1;
    const matching = ratedItems.filter((i) => i.yourRating === score);
    const pctYear = round((matching.length / Math.max(1, ratedItems.length)) * 100, 1);
    return {
      score,
      count: matching.length,
      movies: matching.filter((i) => i.type === 'movie' || i.type === 'tv_movie').length,
      episodes: matching.filter((i) => i.type === 'episode').length,
      series: matching.filter((i) => i.type === 'show' || i.type === 'miniseries').length,
      pctYear,
      pct2026: pctYear,
      allTimePct: allTimeDist[idx].pct,
    };
  });

  // Genre breakdown
  const genreMap = new Map();
  for (const item of items) {
    for (const g of item.genres) {
      const entry = genreMap.get(g) || {
        genre: g,
        count: 0,
        ratedCount: 0,
        ratingSum: 0,
        imdbCount: 0,
        imdbSum: 0,
        movies: 0,
        episodes: 0,
        minutes: 0,
      };
      entry.count++;
      entry.minutes += item.runtimeMins || 0;
      if (item.type === 'movie' || item.type === 'tv_movie') entry.movies++;
      if (item.type === 'episode') entry.episodes++;
      if (item.yourRating) {
        entry.ratedCount++;
        entry.ratingSum += item.yourRating;
      }
      if (item.imdbRating != null) {
        entry.imdbCount++;
        entry.imdbSum += item.imdbRating;
      }
      genreMap.set(g, entry);
    }
  }
  const genres = [...genreMap.values()]
    .map((g) => ({
      genre: g.genre,
      count: g.count,
      movies: g.movies,
      episodes: g.episodes,
      minutes: g.minutes,
      avgRating: g.ratedCount > 0 ? round(g.ratingSum / g.ratedCount, 2) : null,
      avgImdb: g.imdbCount > 0 ? round(g.imdbSum / g.imdbCount, 2) : null,
    }))
    .sort((a, b) => b.count - a.count);

  // Day-of-week distribution (Mon=0 ... Sun=6)
  const dowStats = DOW_LABELS.map((label) => ({
    label,
    count: 0,
    ratedCount: 0,
    ratingSum: 0,
  }));
  const activeDates = new Set();
  const heatmapMap = new Map();

  for (const item of items) {
    if (!item.date) continue;
    activeDates.add(item.date);
    const dt = new Date(`${item.date}T12:00:00Z`);
    const jsDay = dt.getUTCDay(); // 0=Sun..6=Sat
    const idx = jsDay === 0 ? 6 : jsDay - 1;
    dowStats[idx].count++;
    if (item.yourRating) {
      dowStats[idx].ratedCount++;
      dowStats[idx].ratingSum += item.yourRating;
    }

    const hm = heatmapMap.get(item.date) || { date: item.date, count: 0, titles: [] };
    hm.count++;
    if (hm.titles.length < 4) hm.titles.push(item.title);
    heatmapMap.set(item.date, hm);
  }

  const dayOfWeek = dowStats.map((d) => ({
    label: d.label,
    count: d.count,
    avgRating: d.ratedCount > 0 ? round(d.ratingSum / d.ratedCount, 2) : null,
  }));
  const heatmap = [...heatmapMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  const streak = computeLongestStreak(activeDates);

  // Release year distribution
  const eraBuckets = [
    { label: `${REVIEW_YEAR}`, test: (y) => y === REVIEW_YEAR },
    { label: `${REVIEW_YEAR - 1}`, test: (y) => y === REVIEW_YEAR - 1 },
    { label: `2020–${REVIEW_YEAR - 2}`, test: (y) => y >= 2020 && y <= REVIEW_YEAR - 2 },
    { label: '2010s', test: (y) => y >= 2010 && y <= 2019 },
    { label: '2000s & Older', test: (y) => y > 0 && y < 2010 },
  ];
  const releaseYears = eraBuckets.map((bucket) => ({
    label: bucket.label,
    count: items.filter((i) => i.year && bucket.test(i.year)).length,
  }));

  // All-time IMDb series/miniseries rating lookup (matched by IMDb ID first, then title)
  const allTimeSeriesRows = allImdbRows.filter((r) => r.type === 'show' || r.type === 'miniseries');
  const allTimeSeriesById = new Map(allTimeSeriesRows.map((r) => [r.imdbId, r]));
  const allTimeSeriesByTitle = new Map();
  for (const r of allTimeSeriesRows) {
    if (r.title) allTimeSeriesByTitle.set(r.title.toLowerCase(), r);
    if (r.localTitle) allTimeSeriesByTitle.set(r.localTitle.toLowerCase(), r);
  }

  // Full 2026 TV shows rollup (merges Trakt/IMDb episodes with overall IMDb series ratings)
  const showRollupMap = new Map();
  for (const ep of episodes) {
    if (!ep.showTitle) continue;
    const key = ep.showImdbId || `title:${ep.showTitle.toLowerCase()}`;
    const entry = showRollupMap.get(key) || {
      id: ep.showImdbId || key,
      showTitle: ep.showTitle,
      imdbId: ep.showImdbId || null,
      tmdbId: ep.tmdbId || null,
      year: ep.year || null,
      episodeCount: 0,
      ratedCount: 0,
      ratingSum: 0,
      imdbSum: 0,
      imdbCount: 0,
      minutes: 0,
      firstWatchedDate: ep.date || null,
      lastWatchedDate: ep.date || null,
      bestEpisode: null,
      posterUrl: ep.posterUrl,
      backdropUrl: ep.backdropUrl,
      genres: ep.genres || [],
      originalLanguage: ep.originalLanguage || null,
      isAnime: Boolean(ep.isAnime),
      isTamil: Boolean(ep.isTamil),
      episodesList: [],
    };
    const plays = Math.max(1, ep.traktWatchedCount || 1);
    entry.episodeCount += plays;
    entry.minutes += (ep.runtimeMins || 0) * plays;
    if (!entry.imdbId && ep.showImdbId) entry.imdbId = ep.showImdbId;
    if (!entry.tmdbId && ep.tmdbId) entry.tmdbId = ep.tmdbId;
    if (!entry.posterUrl && ep.posterUrl) entry.posterUrl = ep.posterUrl;
    if (!entry.backdropUrl && ep.backdropUrl) entry.backdropUrl = ep.backdropUrl;
    if (!entry.originalLanguage && ep.originalLanguage) entry.originalLanguage = ep.originalLanguage;
    if (ep.isAnime) entry.isAnime = true;
    if (ep.isTamil) entry.isTamil = true;
    if (!entry.genres.length && ep.genres?.length) entry.genres = ep.genres;
    if (ep.date) {
      if (!entry.firstWatchedDate || ep.date < entry.firstWatchedDate) entry.firstWatchedDate = ep.date;
      if (!entry.lastWatchedDate || ep.date > entry.lastWatchedDate) entry.lastWatchedDate = ep.date;
    }
    entry.episodesList.push({
      id: ep.id,
      title: ep.episodeTitle || ep.title,
      episodeCode: ep.episodeCode || null,
      season: ep.season ?? null,
      episode: ep.episode ?? null,
      date: ep.date || null,
      yourRating: ep.yourRating || null,
      imdbRating: ep.imdbRating ?? null,
      runtimeMins: ep.runtimeMins || 0,
      imdbUrl: ep.imdbUrl || null,
    });
    if (ep.yourRating) {
      entry.ratedCount++;
      entry.ratingSum += ep.yourRating;
      if (
        !entry.bestEpisode ||
        ep.yourRating > entry.bestEpisode.yourRating ||
        (ep.yourRating === entry.bestEpisode.yourRating &&
          (ep.imdbRating || 0) > (entry.bestEpisode.imdbRating || 0))
      ) {
        entry.bestEpisode = {
          title: ep.episodeTitle || ep.title,
          episodeCode: ep.episodeCode || null,
          yourRating: ep.yourRating,
          imdbRating: ep.imdbRating,
          imdbUrl: ep.imdbUrl,
        };
      }
    }
    if (ep.imdbRating != null) {
      entry.imdbCount++;
      entry.imdbSum += ep.imdbRating;
    }
    showRollupMap.set(key, entry);
  }

  // Also include any 2026 series/miniseries ratings that didn't have individual episodes logged
  for (const s of series) {
    const existing =
      (s.imdbId && showRollupMap.get(s.imdbId)) ||
      [...showRollupMap.values()].find(
        (e) => e.imdbId === s.imdbId || e.showTitle.toLowerCase() === s.title.toLowerCase()
      );
    if (existing) {
      if (!existing.posterUrl && s.posterUrl) existing.posterUrl = s.posterUrl;
      if (!existing.backdropUrl && s.backdropUrl) existing.backdropUrl = s.backdropUrl;
      if (!existing.imdbId && s.imdbId) existing.imdbId = s.imdbId;
      if (s.isAnime) existing.isAnime = true;
      if (s.isTamil) existing.isTamil = true;
      continue;
    }
    const key = s.imdbId || `title:${s.title.toLowerCase()}`;
    showRollupMap.set(key, {
      id: key,
      showTitle: s.title,
      imdbId: s.imdbId || null,
      tmdbId: s.tmdbId || null,
      year: s.year || null,
      episodeCount: 0,
      ratedCount: 0,
      ratingSum: 0,
      imdbSum: 0,
      imdbCount: 0,
      minutes: s.runtimeMins || 0,
      firstWatchedDate: s.date || null,
      lastWatchedDate: s.date || null,
      bestEpisode: null,
      posterUrl: s.posterUrl,
      backdropUrl: s.backdropUrl,
      genres: s.genres || [],
      originalLanguage: s.originalLanguage || null,
      isAnime: Boolean(s.isAnime),
      isTamil: Boolean(s.isTamil),
      episodesList: [],
    });
  }

  const allShows = [...showRollupMap.values()]
    .map((s) => {
      const imdbSeries =
        (s.imdbId && allTimeSeriesById.get(s.imdbId)) ||
        allTimeSeriesByTitle.get(s.showTitle.toLowerCase()) ||
        null;
      const overallRating = imdbSeries?.yourRating || null;
      const imdbShowRating = imdbSeries?.imdbRating ?? null;
      const overallDelta =
        overallRating != null && imdbShowRating != null
          ? round(overallRating - imdbShowRating, 1)
          : null;
      const avgEpisodeRating = s.ratedCount > 0 ? round(s.ratingSum / s.ratedCount, 2) : null;
      const avgEpisodeImdb = s.imdbCount > 0 ? round(s.imdbSum / s.imdbCount, 2) : null;
      const finalImdbId = s.imdbId || imdbSeries?.imdbId || null;

      return {
        id: finalImdbId || s.id,
        showTitle: s.showTitle,
        imdbId: finalImdbId,
        imdbUrl: finalImdbId ? `https://www.imdb.com/title/${finalImdbId}` : null,
        tmdbId: s.tmdbId,
        year: s.year || imdbSeries?.year || null,
        overallRating,
        overallRatedDate: imdbSeries?.dateRated || null,
        imdbShowRating,
        overallDelta,
        episodeCount: s.episodeCount,
        ratedEpisodeCount: s.ratedCount,
        avgRating: avgEpisodeRating,
        avgEpisodeRating,
        avgImdb: avgEpisodeImdb,
        minutes: s.minutes,
        hours: round(s.minutes / 60, 1),
        firstWatchedDate: s.firstWatchedDate,
        lastWatchedDate: s.lastWatchedDate,
        bestEpisode: s.bestEpisode,
        posterUrl: s.posterUrl,
        backdropUrl: s.backdropUrl,
        genres: (s.genres.length ? s.genres : imdbSeries?.genres || []).slice(0, 4),
        originalLanguage: s.originalLanguage,
        isAnime: s.isAnime,
        isTamil: s.isTamil,
        episodes: s.episodesList.sort((a, b) => (b.date || '').localeCompare(a.date || '')),
      };
    })
    .sort((a, b) => {
      // Primary: overall IMDb series rating (rated shows first), then 2026 episode avg, then IMDb rating, then episodes watched
      const aOverall = a.overallRating ?? -1;
      const bOverall = b.overallRating ?? -1;
      if (bOverall !== aOverall) return bOverall - aOverall;
      const aEp = a.avgEpisodeRating ?? -1;
      const bEp = b.avgEpisodeRating ?? -1;
      if (bEp !== aEp) return bEp - aEp;
      const aImdb = a.imdbShowRating ?? a.avgImdb ?? -1;
      const bImdb = b.imdbShowRating ?? b.avgImdb ?? -1;
      if (bImdb !== aImdb) return bImdb - aImdb;
      return b.episodeCount - a.episodeCount;
    });

  const topShows = [...allShows]
    .filter((s) => s.episodeCount > 0)
    .sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0) || b.episodeCount - a.episodeCount);

  // Director stats (for movies)
  const dirMap = new Map();
  for (const m of movies) {
    for (const d of m.directors) {
      const entry = dirMap.get(d) || { name: d, count: 0, ratingSum: 0, ratedCount: 0, titles: [] };
      entry.count++;
      entry.titles.push(m.title);
      if (m.yourRating) {
        entry.ratedCount++;
        entry.ratingSum += m.yourRating;
      }
      dirMap.set(d, entry);
    }
  }
  const topDirectors = [...dirMap.values()]
    .map((d) => ({
      name: d.name,
      count: d.count,
      avgRating: d.ratedCount > 0 ? round(d.ratingSum / d.ratedCount, 2) : null,
      titles: d.titles.slice(0, 3),
    }))
    .sort((a, b) => b.count - a.count || (b.avgRating || 0) - (a.avgRating || 0))
    .slice(0, 8);

  const byScoreDesc = (a, b) =>
    (b.yourRating || 0) - (a.yourRating || 0) ||
    (b.imdbRating || 0) - (a.imdbRating || 0) ||
    (b.numVotes || 0) - (a.numVotes || 0);

  const byScoreAsc = (a, b) =>
    (a.yourRating || 99) - (b.yourRating || 99) ||
    (a.imdbRating || 99) - (b.imdbRating || 99);

  const topEpisodes = [...episodes].filter((e) => e.yourRating).sort(byScoreDesc).slice(0, 12);
  const topMovies = [...movies].filter((m) => m.yourRating).sort(byScoreDesc).slice(0, 12);
  const topSeries = [...series].filter((s) => s.yourRating).sort(byScoreDesc).slice(0, 8);

  const hiddenGems = [...ratedItems]
    .filter((i) => i.delta != null && i.delta > 0)
    .sort((a, b) => b.delta - a.delta || (b.yourRating || 0) - (a.yourRating || 0))
    .slice(0, 10);

  const hotTakes = [...ratedItems]
    .filter((i) => i.delta != null && i.delta < 0)
    .sort((a, b) => a.delta - b.delta || (a.yourRating || 0) - (b.yourRating || 0))
    .slice(0, 10);

  const lowestRated = [...ratedItems].sort(byScoreAsc).slice(0, 10);

  const output = {
    meta: {
      year: REVIEW_YEAR,
      generatedAt: new Date().toISOString(),
      traktUsername: traktUsed ? TRAKT_USERNAME : null,
      excludedGamesCount,
      animeCount,
      tamilCount,
      sources: {
        imdb: { enabled: true, rowsTotal: nonGameAllTime.length, rowsYear: yearImdbRows.length },
        trakt: {
          enabled: traktUsed,
          configured: Boolean(TRAKT_CLIENT_ID && TRAKT_USERNAME),
          error: traktError,
        },
        tmdb: {
          enabled: tmdbUsed,
          configured: Boolean(TMDB_API_KEY),
          postersResolved: postersFetched,
          error: tmdbError,
        },
      },
    },
    summary: {
      totalItems: items.length,
      ratedItems: ratedItems.length,
      moviesCount: movies.length,
      episodesCount: episodes.length,
      seriesCount: series.length,
      totalMinutes,
      totalHours: round(totalMinutes / 60, 1),
      avgYourRating,
      avgImdbRating,
      avgDelta,
      perfectTens: ratedItems.filter((i) => i.yourRating === 10).length,
      ninesPlus: ratedItems.filter((i) => i.yourRating >= 9).length,
      peakMonth,
      activeDays: activeDates.size,
      longestStreak: streak.longest,
      longestStreakRange: streak.start ? `${streak.start} to ${streak.end}` : null,
      allTimeCount: nonGameAllTime.length,
      allTimeAvg,
    },
    monthly,
    ratingDistribution,
    genres,
    dayOfWeek,
    heatmap,
    releaseYears,
    highlights: {
      topEpisodes,
      topMovies,
      topSeries,
      topShows: topShows.slice(0, 12),
      hiddenGems,
      hotTakes,
      lowestRated,
      topDirectors,
    },
    shows: allShows,
    traktInsights,
    items: items.sort((a, b) => (b.date || '').localeCompare(a.date || '') || byScoreDesc(a, b)),
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2));

  // Keep public/data/years.json in sync with all available year_*.json datasets (newest first)
  const dataDir = path.dirname(OUTPUT_PATH);
  const availableYears = fs
    .readdirSync(dataDir)
    .map((f) => {
      const m = f.match(/^year_(\d{4})\.json$/);
      return m ? Number(m[1]) : null;
    })
    .filter((y) => y != null)
    .sort((a, b) => b - a);
  const yearsManifest = {
    years: availableYears.length ? availableYears : [REVIEW_YEAR],
    defaultYear: availableYears[0] || REVIEW_YEAR,
  };
  fs.writeFileSync(path.join(dataDir, 'years.json'), JSON.stringify(yearsManifest, null, 2) + '\n');

  console.log(`\n✅ Wrote ${OUTPUT_PATH} (available years: ${yearsManifest.years.join(', ')})`);
  console.log(`   Items: ${output.summary.totalItems} (${movies.length} movies, ${episodes.length} episodes, ${series.length} series)`);
  console.log(`   Avg Rating: ${avgYourRating} (IMDb avg: ${avgImdbRating}, all-time avg: ${allTimeAvg})`);
  console.log(`   Hours: ${output.summary.totalHours}h | Active Days: ${activeDates.size} | Longest Streak: ${streak.longest}d`);
  console.log(`   Categories: ${animeCount} anime | ${tamilCount} tamil | ${excludedGamesCount} video games excluded`);
}

main().catch((err) => {
  console.error('❌ Build data failed:', err);
  process.exit(1);
});
