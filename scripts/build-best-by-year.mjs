import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function loadEnvFile() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!(k in process.env) || !process.env[k]) process.env[k] = v;
  }
}

loadEnvFile();

const TMDB_API_KEY = (process.env.TMDB_API_KEY || '').trim();
const INPUT_PATH = path.join(ROOT, 'data', 'best_by_year.json');
const CACHE_PATH = path.join(ROOT, 'data', 'best_by_year_cache.json');
const CSV_PATH = path.join(ROOT, 'data', 'imdb_ratings.csv');
const XBL_INDEX_PATH = path.join(ROOT, 'data', 'xbl_titles_index.json');
const OUTPUT_PATH = path.join(ROOT, 'public', 'data', 'best_by_year.json');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function norm(str = '') {
  return str
    .toLowerCase()
    .replace(/[™®©:–—\-_'’.,!?()×]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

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

function loadImdbIndex() {
  const byKey = new Map();
  if (!fs.existsSync(CSV_PATH)) return byKey;
  const rows = parseCSV(fs.readFileSync(CSV_PATH, 'utf8'));
  if (rows.length < 2) return byKey;
  const header = rows[0].map((h) => h.trim());
  const col = (n) => header.indexOf(n);

  for (const r of rows.slice(1)) {
    if (r.length < 10) continue;
    const rawType = (r[col('Title Type')] || '').trim();
    let bucket = null;
    if (rawType === 'Film' || rawType === 'Movie' || rawType === 'Fernsehfilm') bucket = 'movie';
    else if (rawType === 'Fernsehserie' || rawType === 'Miniserie' || rawType === 'TV Series' || rawType === 'TV Mini Series') bucket = 'tv';
    else if (rawType === 'Videospiel' || rawType === 'Video Game') bucket = 'game';
    if (!bucket) continue;

    const orig = (r[col('Original Title')] || r[col('Title')] || '').trim();
    const local = (r[col('Title')] || orig).trim();
    const year = Number(r[col('Year')]) || null;
    const entry = {
      imdbId: r[col('Const')].trim(),
      title: orig,
      year,
      yourRating: Number(r[col('Your Rating')]) || null,
      imdbRating: Number(r[col('IMDb Rating')]) || null,
      imdbUrl: (r[col('URL')] || '').trim(),
      isAnim: (r[col('Genres')] || '').includes('Animation'),
    };

    for (const t of [orig, local]) {
      const k = norm(t);
      if (!k) continue;
      if (year) byKey.set(`${bucket}:${k}:${year}`, entry);
      if (!byKey.has(`${bucket}:${k}`) || (bucket === 'tv' && entry.isAnim)) {
        // Keep a separate anime slot so One Piece (anime) vs One Piece (live-action) don't collide
        if (bucket === 'tv' && entry.isAnim) byKey.set(`anime:${k}`, entry);
        if (!byKey.has(`${bucket}:${k}`)) byKey.set(`${bucket}:${k}`, entry);
      }
    }
  }
  return byKey;
}

function loadXboxTitleIndex() {
  const map = new Map();
  if (!fs.existsSync(XBL_INDEX_PATH)) return map;
  try {
    const rows = JSON.parse(fs.readFileSync(XBL_INDEX_PATH, 'utf8'));
    for (const r of rows) {
      if (!r.name || !r.displayImage) continue;
      const k = norm(r.name);
      if (k && !map.has(k)) map.set(k, r.displayImage);
      const stripped = norm(
        r.name.replace(/\b(xbox|series|x\|s|edition|standard|deluxe|definitive|remastered|remake|game of the year|for windows|pc)\b/gi, '')
      );
      if (stripped && !map.has(stripped)) map.set(stripped, r.displayImage);
    }
  } catch {
    // ignore
  }
  return map;
}

function loadCache() {
  if (!fs.existsSync(CACHE_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveCache(cache) {
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
}

async function tmdbFetch(endpoint, attempt = 1) {
  const isV4 = TMDB_API_KEY.startsWith('eyJ');
  const sep = endpoint.includes('?') ? '&' : '?';
  const url = isV4
    ? `https://api.themoviedb.org/3${endpoint}`
    : `https://api.themoviedb.org/3${endpoint}${sep}api_key=${encodeURIComponent(TMDB_API_KEY)}`;
  const headers = isV4
    ? { Authorization: `Bearer ${TMDB_API_KEY}`, Accept: 'application/json' }
    : { Accept: 'application/json' };
  const res = await fetch(url, { headers });
  if (res.status === 429 && attempt <= 3) {
    await sleep(2000);
    return tmdbFetch(endpoint, attempt + 1);
  }
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  return res.json();
}

const MOST_WANTED_ALIASES = {
  'resident evil vii': 'Resident Evil 7: Biohazard',
  'halo': 'Halo 5: Guardians',
  'halo 5': 'Halo 5: Guardians',
  'edf 2025': 'Earth Defense Force 2025',
  'stalker 2': 'S.T.A.L.K.E.R. 2: Heart of Chornobyl',
  'saints row 4': 'Saints Row IV',
  'the division': "Tom Clancy's The Division",
  'fable': 'Fable (2026 video game)',
  'gears of war e day': 'Gears of War: E-Day',
  'tomb raider legacy of atlantis': 'Tomb Raider: Legacy of Atlantis',
};

function extractReleaseDateFromWiki(extract = '') {
  if (!extract) return null;
  if (/\bcancell?ed\b/i.test(extract)) return 'Cancelled';
  const fullDate = extract.match(
    /(?:released|scheduled|set to release|launching|coming)\s+(?:worldwide\s+)?(?:on\s+)?((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+\d{4})/i
  );
  if (fullDate) return fullDate[1];
  const monthYear = extract.match(
    /(?:released|scheduled|set to release|launching|coming)\s+(?:in\s+)?((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})/i
  );
  if (monthYear) return monthYear[1];
  const yearOnly = extract.match(
    /(?:is an?\s+(?:upcoming\s+)?)(\d{4})\s+(?:action|adventure|role-playing|first-person|third-person|survival|horror|racing|platform|shooter|stealth|fighting|strategy|video game)/i
  );
  if (yearOnly) return yearOnly[1];
  const releasedIn = extract.match(/released\s+(?:worldwide\s+)?in\s+(\d{4})/i);
  if (releasedIn) return releasedIn[1];
  const scheduledFor = extract.match(/(?:scheduled|planned|expected|slated)\s+(?:to release\s+)?(?:for|in)\s+(\d{4})/i);
  if (scheduledFor) return scheduledFor[1];
  return null;
}

async function resolveTmdbPoster(query, mediaType, searchYear, imdbId) {
  if (!TMDB_API_KEY) return null;
  try {
    if (imdbId) {
      const found = await tmdbFetch(`/find/${encodeURIComponent(imdbId)}?external_source=imdb_id`);
      const hit =
        mediaType === 'movie'
          ? found.movie_results?.[0] || found.tv_results?.[0]
          : found.tv_results?.[0] || found.movie_results?.[0];
      if (hit?.poster_path) {
        return `https://image.tmdb.org/t/p/w500${hit.poster_path}`;
      }
    }
    const primaryKind = mediaType === 'movie' ? 'movie' : 'tv';
    const fallbackKind = primaryKind === 'movie' ? 'tv' : 'movie';
    const yrParam = searchYear
      ? primaryKind === 'movie'
        ? `&year=${searchYear}`
        : `&first_air_date_year=${searchYear}`
      : '';
    let res = await tmdbFetch(`/search/${primaryKind}?query=${encodeURIComponent(query)}${yrParam}`);
    let hit = res.results?.find((r) => r.poster_path) || null;
    if (!hit && yrParam) {
      res = await tmdbFetch(`/search/${primaryKind}?query=${encodeURIComponent(query)}`);
      hit = res.results?.find((r) => r.poster_path) || null;
    }
    if (!hit) {
      res = await tmdbFetch(`/search/${fallbackKind}?query=${encodeURIComponent(query)}`);
      hit = res.results?.find((r) => r.poster_path) || null;
    }
    return hit?.poster_path ? `https://image.tmdb.org/t/p/w500${hit.poster_path}` : null;
  } catch (err) {
    console.warn(`  [BestByYear TMDB] "${query}": ${err.message}`);
    return null;
  }
}

function toHttps(url) {
  if (!url || typeof url !== 'string') return url;
  return url
    .replace(/^http:\/\/images-eds\.xboxlive\.com/i, 'https://images-eds-ssl.xboxlive.com')
    .replace(/^https:\/\/images-eds\.xboxlive\.com/i, 'https://images-eds-ssl.xboxlive.com')
    .replace(/^http:\/\//i, 'https://');
}

async function verifyImageUrl(url) {
  if (!url) return false;
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function resolveSteamGameInfo(query, needReleaseDate = false) {
  try {
    const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=english&cc=US`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    if (!items.length) return null;

    const qNorm = norm(query);
    const hit =
      items.find((i) => norm(i.name) === qNorm) ||
      items.find((i) => norm(i.name).includes(qNorm) || qNorm.includes(norm(i.name))) ||
      items[0];
    if (!hit?.id) return null;

    let posterUrl = null;
    const portraitUrl = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${hit.id}/library_600x900.jpg`;
    const head = await fetch(portraitUrl, { method: 'HEAD' }).catch(() => null);
    if (head && head.ok) {
      posterUrl = portraitUrl;
    }

    let releaseDate = null;
    // Fetch appdetails for exact release_date and/or verified header_image (never blindly rewrite hashed capsule URLs!)
    if (needReleaseDate || !posterUrl) {
      try {
        const detRes = await fetch(
          `https://store.steampowered.com/api/appdetails?appids=${hit.id}&l=english`,
          { headers: { Accept: 'application/json' } }
        );
        if (detRes.ok) {
          const detJson = await detRes.json();
          const appData = detJson?.[String(hit.id)]?.data;
          if (!posterUrl && appData?.header_image) {
            posterUrl = toHttps(appData.header_image);
          }
          const rd = appData?.release_date;
          if (rd?.date && rd.date.trim()) {
            releaseDate = rd.date.trim();
          } else if (rd?.coming_soon) {
            releaseDate = 'Coming Soon';
          }
        }
      } catch {
        // ignore
      }
    }

    if (!posterUrl && hit.tiny_image) {
      posterUrl = toHttps(hit.tiny_image);
    }

    return { posterUrl: toHttps(posterUrl), releaseDate };
  } catch {
    return null;
  }
}

async function resolveWikipediaGameInfo(query, needReleaseDate = false) {
  try {
    const candidates = [query];
    for (const q of [`${query} video game`, query]) {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
        q
      )}&limit=3&namespace=0&format=json`;
      const sRes = await fetch(searchUrl, { headers: { 'User-Agent': 'YearInReviewBot/1.0' } });
      if (!sRes.ok) continue;
      const sData = await sRes.json();
      const titles = Array.isArray(sData?.[1]) ? sData[1] : [];
      for (const t of titles) {
        if (!candidates.includes(t)) candidates.push(t);
      }
      if (candidates.length >= 4) break;
    }

    let posterUrl = null;
    let releaseDate = null;

    for (const t of candidates.slice(0, 5)) {
      const sumUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}`;
      const r = await fetch(sumUrl, { headers: { 'User-Agent': 'YearInReviewBot/1.0' } });
      if (!r.ok) continue;
      const d = await r.json();
      if (!posterUrl && d?.thumbnail?.source && !d.thumbnail.source.includes('.svg')) {
        posterUrl = d.thumbnail.source;
      }
      if (needReleaseDate && !releaseDate && d?.extract) {
        releaseDate = extractReleaseDateFromWiki(d.extract);
      }
      if (posterUrl && (!needReleaseDate || releaseDate)) break;
    }

    if (!posterUrl && !releaseDate) return null;
    return { posterUrl, releaseDate };
  } catch {
    return null;
  }
}

async function mapWithConcurrency(items, concurrency, fn) {
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const cur = idx++;
      await fn(items[cur], cur);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
}

async function main() {
  if (!fs.existsSync(INPUT_PATH)) {
    throw new Error(`Missing ${INPUT_PATH}`);
  }

  const raw = JSON.parse(fs.readFileSync(INPUT_PATH, 'utf8'));
  const imdbIndex = loadImdbIndex();
  const xboxIndex = loadXboxTitleIndex();
  const cache = loadCache();

  // Deduplicate unique artwork lookups across all 15 years (ranked categories + Most Wanted!)
  const uniqueTasks = new Map();
  for (const yr of raw.years) {
    for (const cat of yr.categories) {
      for (const item of cat.items) {
        const query = item.searchTitle || item.title;
        const key = `${cat.mediaType}:${norm(query)}:${item.searchYear || ''}`;
        if (!uniqueTasks.has(key)) {
          uniqueTasks.set(key, {
            key,
            query,
            displayTitle: item.title,
            mediaType: cat.mediaType,
            searchYear: item.searchYear || null,
            needReleaseDate: false,
          });
        }
      }
    }
    for (const rawTitle of yr.mostWanted || []) {
      const title = typeof rawTitle === 'string' ? rawTitle : rawTitle.title;
      const aliased = MOST_WANTED_ALIASES[norm(title)] || title;
      const key = `game:${norm(aliased)}:`;
      const existing = uniqueTasks.get(key);
      if (existing) {
        existing.needReleaseDate = true;
      } else {
        uniqueTasks.set(key, {
          key,
          query: aliased,
          displayTitle: title,
          mediaType: 'game',
          searchYear: null,
          needReleaseDate: true,
        });
      }
    }
  }

  const tasks = [...uniqueTasks.values()];
  console.log(`[BestByYear] Resolving cover art for ${tasks.length} unique titles (incl. Most Wanted) across ${raw.years.length} years...`);

  let resolvedCount = 0;
  let newFetches = 0;

  await mapWithConcurrency(tasks, 4, async (task) => {
    const qNorm = norm(task.query);
    const dNorm = norm(task.displayTitle);
    const imdbBucket = task.mediaType === 'anime' ? 'anime' : task.mediaType;
    const imdbHit =
      (task.searchYear && imdbIndex.get(`${imdbBucket}:${qNorm}:${task.searchYear}`)) ||
      imdbIndex.get(`${imdbBucket}:${qNorm}`) ||
      imdbIndex.get(`${imdbBucket}:${dNorm}`) ||
      (task.mediaType === 'anime' ? imdbIndex.get(`tv:${qNorm}`) || imdbIndex.get(`tv:${dNorm}`) : null) ||
      null;

    // Check cache — re-verify any Xbox/Microsoft URL (legacy Xbox 360 images-eds URLs or 500s) and broken Steam rewrites
    const cached = cache[task.key];
    let cachedValid = Boolean(cached && cached.posterUrl);
    if (cachedValid) {
      if (/steamstatic\.com\/store_item_assets\/steam\/apps\/\d+\/[a-f0-9]{20,}\/header\.jpg/i.test(cached.posterUrl)) {
        cachedValid = false;
      } else if (cached.artSource === 'xbox' || /xboxlive\.com|s-microsoft\.com/i.test(cached.posterUrl)) {
        const upgraded = toHttps(cached.posterUrl);
        if (await verifyImageUrl(upgraded)) {
          cached.posterUrl = upgraded;
        } else {
          cachedValid = false;
        }
      }
    }

    if (cachedValid && (!task.needReleaseDate || 'releaseDate' in cached)) {
      cached.posterUrl = toHttps(cached.posterUrl);
      resolvedCount++;
      return;
    }

    let posterUrl = cachedValid ? toHttps(cached.posterUrl) : null;
    let artSource = cachedValid ? cached.artSource : null;
    let releaseDate = cached?.releaseDate ?? null;

    if (task.mediaType === 'game') {
      // 1. Try Xbox Live title index (ONLY accept if HEAD returns 200!)
      if (!posterUrl) {
        const xblHit = xboxIndex.get(qNorm) || xboxIndex.get(dNorm) || null;
        if (xblHit) {
          const safeXbl = toHttps(xblHit);
          if (await verifyImageUrl(safeXbl)) {
            posterUrl = safeXbl;
            artSource = 'xbox';
          }
        }
      }

      // 2. Steam public box art + release_date
      if (!posterUrl || (task.needReleaseDate && !releaseDate)) {
        newFetches++;
        const steam = await resolveSteamGameInfo(task.query, task.needReleaseDate);
        if (steam) {
          if (!posterUrl && steam.posterUrl) {
            posterUrl = steam.posterUrl;
            artSource = 'steam';
          }
          if (task.needReleaseDate && !releaseDate && steam.releaseDate) {
            releaseDate = steam.releaseDate;
          }
        }
        await sleep(100);
      }

      // 3. Wikipedia fallback for art and/or release date (great for exclusives & cancelled games!)
      if (!posterUrl || (task.needReleaseDate && !releaseDate)) {
        const wiki = await resolveWikipediaGameInfo(task.query, task.needReleaseDate);
        if (wiki) {
          if (!posterUrl && wiki.posterUrl) {
            posterUrl = wiki.posterUrl;
            artSource = 'wikipedia';
          }
          if (task.needReleaseDate && !releaseDate && wiki.releaseDate) {
            releaseDate = wiki.releaseDate;
          }
        }
        await sleep(100);
      }
    } else if (TMDB_API_KEY) {
      newFetches++;
      posterUrl = await resolveTmdbPoster(task.query, task.mediaType, task.searchYear, imdbHit?.imdbId);
      if (posterUrl) artSource = 'tmdb';
      await sleep(80);
    }

    if (posterUrl || releaseDate) {
      cache[task.key] = { posterUrl: toHttps(posterUrl), artSource, ...(task.needReleaseDate ? { releaseDate } : {}) };
      if (posterUrl) resolvedCount++;
    }
  });

  saveCache(cache);
  console.log(`[BestByYear] Resolved ${resolvedCount}/${tasks.length} unique cover arts (${newFetches} new lookups).`);

  // Enrich all years with cover art + IMDb ratings + compute decade stats
  const appearanceMap = new Map();
  let totalPicks = 0;
  let goldCount = 0;

  const enrichedYears = raw.years
    .map((yr) => ({
      ...yr,
      categories: yr.categories.map((cat) => ({
        ...cat,
        items: cat.items.map((item) => {
          const query = item.searchTitle || item.title;
          const key = `${cat.mediaType}:${norm(query)}:${item.searchYear || ''}`;
          const art = cache[key] || {};
          const qNorm = norm(query);
          const dNorm = norm(item.title);
          const imdbBucket = cat.mediaType === 'anime' ? 'anime' : cat.mediaType;
          const imdbHit =
            (item.searchYear && imdbIndex.get(`${imdbBucket}:${qNorm}:${item.searchYear}`)) ||
            imdbIndex.get(`${imdbBucket}:${qNorm}`) ||
            imdbIndex.get(`${imdbBucket}:${dNorm}`) ||
            (cat.mediaType === 'anime' ? imdbIndex.get(`tv:${qNorm}`) || imdbIndex.get(`tv:${dNorm}`) : null) ||
            null;

          totalPicks++;
          if (item.rank === 1) goldCount++;

          // Track repeat winners (excluding Proudest Completion duplicate of Best Games in same year)
          if (cat.id !== 'proudest' && cat.id !== 'disappointment') {
            const repKey = `${cat.mediaType}:${norm(item.searchTitle || item.title)}`;
            const rep = appearanceMap.get(repKey) || {
              title: item.title,
              mediaType: cat.mediaType,
              posterUrl: art.posterUrl || null,
              count: 0,
              golds: 0,
              years: [],
              bestRank: 99,
            };
            rep.count++;
            if (item.rank === 1) rep.golds++;
            if (!rep.years.includes(yr.year)) rep.years.push(yr.year);
            if (item.rank < rep.bestRank) rep.bestRank = item.rank;
            if (!rep.posterUrl && art.posterUrl) rep.posterUrl = art.posterUrl;
            appearanceMap.set(repKey, rep);
          }

          return {
            ...item,
            posterUrl: art.posterUrl || null,
            artSource: art.artSource || null,
            yourRating: imdbHit?.yourRating || null,
            imdbRating: imdbHit?.imdbRating || null,
            imdbUrl: imdbHit?.imdbUrl || null,
          };
        }),
      })),
      mostWantedItems: (yr.mostWanted || []).map((rawTitle) => {
        const title = typeof rawTitle === 'string' ? rawTitle : rawTitle.title;
        const aliased = MOST_WANTED_ALIASES[norm(title)] || title;
        const key = `game:${norm(aliased)}:`;
        const art = cache[key] || {};
        const imdbHit = imdbIndex.get(`game:${norm(aliased)}`) || imdbIndex.get(`game:${norm(title)}`) || null;
        return {
          title,
          posterUrl: art.posterUrl || null,
          artSource: art.artSource || null,
          releaseDate: art.releaseDate || null,
          yourRating: imdbHit?.yourRating || null,
          imdbUrl: imdbHit?.imdbUrl || null,
        };
      }),
    }))
    .sort((a, b) => b.year - a.year);

  const repeatFavorites = [...appearanceMap.values()]
    .filter((r) => r.count >= 2)
    .sort((a, b) => b.count - a.count || b.golds - a.golds || a.bestRank - b.bestRank)
    .slice(0, 12);

  const output = {
    meta: {
      generatedAt: new Date().toISOString(),
      source: raw.source,
      yearsCount: enrichedYears.length,
      minYear: enrichedYears[enrichedYears.length - 1]?.year || null,
      maxYear: enrichedYears[0]?.year || null,
      totalPicks,
      goldCount,
      uniqueTitles: tasks.length,
      postersResolved: resolvedCount,
    },
    repeatFavorites,
    years: enrichedYears,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2));
  console.log(`✅ Wrote ${OUTPUT_PATH} (${enrichedYears.length} years, ${totalPicks} picks, ${repeatFavorites.length} repeat favorites)`);
}

main().catch((err) => {
  console.error('❌ BestByYear build failed:', err);
  process.exit(1);
});
