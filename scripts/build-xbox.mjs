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

const REVIEW_YEAR = Number(process.env.REVIEW_YEAR || 2026);
const XBL_API_KEY = (process.env.XBL_API_KEY || '').trim();
const CACHE_PATH = path.join(ROOT, 'data', 'xbl_cache.json');
const CSV_PATH = path.join(ROOT, 'data', 'imdb_ratings.csv');
const OUTPUT_PATH = path.join(ROOT, 'public', 'data', `xbox_${REVIEW_YEAR}.json`);

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function round(num, digits = 2) {
  if (!Number.isFinite(num)) return 0;
  const f = 10 ** digits;
  return Math.round(num * f) / f;
}

function normalizeName(str = '') {
  return str
    .toLowerCase()
    .replace(/[™®©:–—\-_'’.,!?()]/g, ' ')
    .replace(/\b(xbox|series|x\|s|edition|standard|deluxe|definitive|remastered|remake|game of the year)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseImdbGameRatings() {
  if (!fs.existsSync(CSV_PATH)) return new Map();
  const str = fs.readFileSync(CSV_PATH, 'utf8');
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
  if (!rows.length) return new Map();
  const header = rows[0].map((h) => h.trim());
  const col = (name) => header.indexOf(name);
  const map = new Map();
  for (const r of rows.slice(1)) {
    if (r.length < 10) continue;
    const rawType = (r[col('Title Type')] || '').trim();
    if (rawType !== 'Videospiel' && rawType !== 'Video Game') continue;
    const orig = (r[col('Original Title')] || r[col('Title')] || '').trim();
    const entry = {
      imdbId: r[col('Const')],
      title: orig,
      yourRating: Number(r[col('Your Rating')]) || null,
      imdbRating: Number(r[col('IMDb Rating')]) || null,
      dateRated: (r[col('Date Rated')] || '').trim(),
      imdbUrl: (r[col('URL')] || '').trim(),
    };
    const norm = normalizeName(orig);
    if (norm) map.set(norm, entry);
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

async function xblFetch(endpoint, attempt = 1) {
  const url = endpoint.startsWith('http') ? endpoint : `https://xbl.io/api/v2${endpoint}`;
  const res = await fetch(url, {
    headers: {
      'X-Authorization': XBL_API_KEY,
      Accept: 'application/json',
      'Accept-Language': 'en-US',
    },
  });
  if ((res.status === 429 || res.status >= 500) && attempt <= 3) {
    const retryAfter = Number(res.headers.get('retry-after') || 3);
    console.warn(`  [Xbox] HTTP ${res.status} on ${endpoint}, retrying in ${retryAfter}s (attempt ${attempt}/3)...`);
    await sleep(Math.max(2000, retryAfter * 1000));
    return xblFetch(endpoint, attempt + 1);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`xbl.io HTTP ${res.status} on ${endpoint}: ${body.slice(0, 180)}`);
  }
  return res.json();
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

function extractSetting(settings, id) {
  if (!Array.isArray(settings)) return null;
  return settings.find((s) => s.id === id)?.value ?? null;
}

function parseAchievement(raw, titleInfo) {
  // Handle both Xbox One / Series / PC (v2) and Xbox 360 (v1) shapes from OpenXBL
  const isAchieved =
    raw.progressState === 'Achieved' ||
    raw.unlocked === true ||
    raw.progression?.achievementState === 'Achieved';

  const timeUnlocked =
    raw.progression?.timeUnlocked ||
    raw.timeUnlocked ||
    null;

  // Xbox Live returns "0001-01-01T00:00:00.0000000Z" for locked achievements
  const validUnlock =
    isAchieved &&
    typeof timeUnlocked === 'string' &&
    !timeUnlocked.startsWith('0001-') &&
    timeUnlocked.length >= 10;

  let gamerscore = 0;
  if (Array.isArray(raw.rewards)) {
    const gs = raw.rewards.find((r) => (r.type || '').toLowerCase() === 'gamerscore');
    gamerscore = Number(gs?.value) || 0;
  } else if (raw.gamerscore != null) {
    gamerscore = Number(raw.gamerscore) || 0;
  }

  const rarityPct =
    raw.rarity?.currentPercentage != null ? Number(raw.rarity.currentPercentage) : null;
  const rarityCategory = raw.rarity?.currentCategory || null;
  const isRare =
    (rarityCategory && rarityCategory.toLowerCase() === 'rare') ||
    (rarityPct != null && rarityPct <= 10);

  let iconUrl = null;
  if (Array.isArray(raw.mediaAssets) && raw.mediaAssets.length > 0) {
    iconUrl = raw.mediaAssets.find((m) => m.type === 'Icon')?.url || raw.mediaAssets[0]?.url || null;
  } else if (raw.imageUnlocked) {
    iconUrl = raw.imageUnlocked;
  }

  return {
    id: String(raw.id ?? `${titleInfo.titleId}:${raw.name}`),
    titleId: titleInfo.titleId,
    gameName: titleInfo.name,
    gameImage: titleInfo.displayImage,
    name: raw.name || 'Achievement',
    description: raw.description || raw.lockedDescription || '',
    gamerscore,
    unlocked: validUnlock,
    timeUnlocked: validUnlock ? timeUnlocked : null,
    date: validUnlock ? timeUnlocked.slice(0, 10) : null,
    month: validUnlock ? Number(timeUnlocked.slice(5, 7)) || 1 : null,
    rarityPct: rarityPct != null && Number.isFinite(rarityPct) ? round(rarityPct, 2) : null,
    rarityCategory,
    isRare,
    isSecret: Boolean(raw.isSecret),
    iconUrl,
  };
}

async function fetchAllTitles(xuid) {
  const endpointsToTry = [
    '/player/titleHistory',
    ...(xuid ? [`/player/titleHistory/${encodeURIComponent(xuid)}`] : []),
    '/achievements',
    ...(xuid ? [`/achievements/player/${encodeURIComponent(xuid)}`] : []),
  ];

  const errors = [];
  for (const baseEndpoint of endpointsToTry) {
    try {
      const allTitles = [];
      const seen = new Set();
      let continuationToken = null;
      let page = 0;
      let topLevelKeys = [];

      while (page < 15) {
        page++;
        const qs = continuationToken
          ? `?continuationToken=${encodeURIComponent(continuationToken)}`
          : '';
        const raw = await xblFetch(`${baseEndpoint}${qs}`);
        const data = raw?.content && typeof raw.content === 'object' ? raw.content : raw;
        if (page === 1 && data && typeof data === 'object') {
          topLevelKeys = Object.keys(data);
        }
        const batch = Array.isArray(data?.titles)
          ? data.titles
          : Array.isArray(data)
          ? data
          : [];
        let added = 0;
        for (const t of batch) {
          const id = String(t.titleId || t.id || '');
          if (!id || seen.has(id)) continue;
          seen.add(id);
          allTitles.push(t);
          added++;
        }
        continuationToken = data?.pagingInfo?.continuationToken || null;
        console.log(`  [Xbox] ${baseEndpoint} page ${page}: received=${batch.length}, total=${allTitles.length}`);
        if (!continuationToken || added === 0) break;
        await sleep(200);
      }

      if (allTitles.length > 0) {
        return { titles: allTitles, source: baseEndpoint, topLevelKeys, errors };
      }
      errors.push(`${baseEndpoint}: 0 titles (keys=${topLevelKeys.join(',')})`);
    } catch (err) {
      errors.push(`${baseEndpoint}: ${err.message}`);
      console.warn(`  [Xbox] ${baseEndpoint} failed: ${err.message}`);
    }
  }

  return { titles: [], source: null, topLevelKeys: [], errors };
}

async function fetchTitleAchievements(titleId, xuid) {
  const endpoints = [
    `/achievements/title/${encodeURIComponent(titleId)}`,
    ...(xuid ? [`/achievements/player/${encodeURIComponent(xuid)}/${encodeURIComponent(titleId)}`] : []),
  ];

  let lastErr = null;
  for (const base of endpoints) {
    try {
      const all = [];
      const seen = new Set();
      let continuationToken = null;
      let page = 0;

      while (page < 8) {
        page++;
        const qs = continuationToken
          ? `?continuationToken=${encodeURIComponent(continuationToken)}`
          : '';
        const raw = await xblFetch(`${base}${qs}`);
        const data = raw?.content && typeof raw.content === 'object' ? raw.content : raw;
        const batch = Array.isArray(data?.achievements)
          ? data.achievements
          : Array.isArray(data)
          ? data
          : [];
        let added = 0;
        for (const a of batch) {
          const key = String(a.id ?? a.name);
          if (seen.has(key)) continue;
          seen.add(key);
          all.push(a);
          added++;
        }
        continuationToken = data?.pagingInfo?.continuationToken || null;
        if (!continuationToken || added === 0) break;
        await sleep(200);
      }
      return all;
    } catch (err) {
      lastErr = err;
    }
  }
  if (lastErr) throw lastErr;
  return [];
}

function writeEmptyPayload(reason = null) {
  const payload = {
    meta: {
      year: REVIEW_YEAR,
      generatedAt: new Date().toISOString(),
      enabled: false,
      configured: Boolean(XBL_API_KEY),
      error: reason,
    },
    profile: null,
    summary: null,
    monthly: [],
    dayOfWeek: [],
    hourOfDayUtc: [],
    heatmap: [],
    platforms: [],
    bestDays: [],
    completedGames: [],
    rarestAchievements: [],
    topGamerscoreAchievements: [],
    recentAchievements: [],
    games: [],
  };
  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2));
}

async function main() {
  if (!XBL_API_KEY) {
    console.log('[Xbox] XBL_API_KEY not set — writing placeholder xbox_2026.json.');
    writeEmptyPayload(null);
    return;
  }

  try {
    console.log(`[Xbox] Fetching Xbox Live profile & ${REVIEW_YEAR} achievements via xbl.io...`);

    // 1. Fetch profile
    let profile = { xuid: null, gamertag: null, gamerpic: null, totalGamerscore: null };
    let accountDebug = { keys: [], error: null };
    try {
      const rawAcc = await xblFetch('/account');
      const acc = rawAcc?.content && typeof rawAcc.content === 'object' ? rawAcc.content : rawAcc;
      accountDebug.keys = acc && typeof acc === 'object' ? Object.keys(acc) : [];
      const pu = acc?.profileUsers?.[0] || acc?.people?.[0] || null;
      if (pu) {
        profile = {
          xuid: pu.id || pu.xuid || null,
          gamertag:
            extractSetting(pu.settings, 'ModernGamertag') ||
            extractSetting(pu.settings, 'Gamertag') ||
            pu.gamertag ||
            null,
          gamerpic:
            extractSetting(pu.settings, 'GameDisplayPicRaw') ||
            extractSetting(pu.settings, 'GameDisplayPic') ||
            pu.displayPicRaw ||
            null,
          totalGamerscore:
            Number(extractSetting(pu.settings, 'Gamerscore') || pu.gamerScore) || null,
        };
      }
      console.log(`  [Xbox] Signed in as ${profile.gamertag || 'unknown'} (${profile.totalGamerscore ?? '?'} G total)`);
    } catch (err) {
      accountDebug.error = err.message;
      console.warn(`  [Xbox] Profile fetch warning: ${err.message}`);
    }

    // 2. Fetch title history
    const {
      titles: rawTitles,
      source: titlesSource,
      topLevelKeys: titlesTopKeys,
      errors: titlesErrors,
    } = await fetchAllTitles(profile.xuid);

    // Save lightweight index of all Xbox titles & cover images for Best By Year game art matching
    if (rawTitles.length > 0) {
      const indexPath = path.join(ROOT, 'data', 'xbl_titles_index.json');
      const indexRows = rawTitles
        .filter((t) => t.name && t.displayImage)
        .map((t) => ({
          titleId: String(t.titleId || ''),
          name: String(t.name).trim(),
          displayImage: t.displayImage,
        }));
      fs.mkdirSync(path.dirname(indexPath), { recursive: true });
      fs.writeFileSync(indexPath, JSON.stringify(indexRows, null, 2));
      console.log(`  [Xbox] Saved ${indexRows.length} titles to xbl_titles_index.json.`);
    }
    const imdbGames = parseImdbGameRatings();
    const cache = loadCache();
    let apiCallsForTitles = 0;

    // Identify titles active in REVIEW_YEAR (check both titleHistory.lastTimePlayed AND lastUnlock)
    const yearPrefix = `${REVIEW_YEAR}-`;
    const yearStart = `${REVIEW_YEAR}-01-01`;
    const getLastActivity = (t) =>
      t.titleHistory?.lastTimePlayed ||
      t.lastTimePlayed ||
      t.lastUnlock ||
      t.achievement?.progression?.timeUnlocked ||
      '';

    const activeTitles = rawTitles.filter((t) => {
      const lastAct = getLastActivity(t);
      const isGame = !t.type || t.type === 'Game';
      return isGame && lastAct >= yearStart;
    });

    const sampleTitle = rawTitles[0]
      ? {
          keys: Object.keys(rawTitles[0]),
          name: rawTitles[0].name || null,
          type: rawTitles[0].type || null,
          lastActivity: getLastActivity(rawTitles[0]) || null,
          hasAchievementObj: Boolean(rawTitles[0].achievement),
          achievementKeys: rawTitles[0].achievement ? Object.keys(rawTitles[0].achievement) : [],
        }
      : null;

    console.log(`  [Xbox] Found ${activeTitles.length} games played since ${yearStart} (out of ${rawTitles.length} total titles via ${titlesSource || 'none'}).`);

    // Sort active titles by last activity descending and cap API fetches safely to respect xbl.io's 150 req/hr limit
    activeTitles.sort((a, b) => getLastActivity(b).localeCompare(getLastActivity(a)));

    const games = [];
    const allYearAchievements = [];

    for (const t of activeTitles) {
      const titleId = String(t.titleId);
      const name = (t.name || 'Unknown Game').trim();
      const achMeta = t.achievement || {};
      const currentGamerscore = Number(achMeta.currentGamerscore) || 0;
      const totalGamerscore = Number(achMeta.totalGamerscore) || 0;
      const currentAchievements = Number(achMeta.currentAchievements) || 0;
      const totalAchievements = Number(achMeta.totalAchievements) || 0;
      const progressPercentage =
        achMeta.progressPercentage != null
          ? Number(achMeta.progressPercentage)
          : totalGamerscore > 0
          ? Math.round((currentGamerscore / totalGamerscore) * 100)
          : 0;
      const lastTimePlayed = getLastActivity(t) || null;
      const devices = Array.isArray(t.devices) ? t.devices : [];
      const displayImage = t.displayImage
        ? t.displayImage
            .replace(/^https?:\/\/images-eds\.xboxlive\.com/i, 'https://images-eds-ssl.xboxlive.com')
            .replace(/^http:\/\//i, 'https://')
        : null;

      const titleInfo = { titleId, name, displayImage };

      // Check cache using fingerprint of titleId + currentAchievements + currentGamerscore
      const fingerprint = `${currentAchievements}:${currentGamerscore}:${totalAchievements}`;
      const cached = cache[titleId];
      let rawAchs = [];

      if (currentAchievements > 0) {
        if (cached && cached.fingerprint === fingerprint && Array.isArray(cached.achievements)) {
          rawAchs = cached.achievements;
        } else if (apiCallsForTitles < 90) {
          try {
            apiCallsForTitles++;
            const fetched = await fetchTitleAchievements(titleId, profile.xuid);
            rawAchs = fetched.map((raw) => parseAchievement(raw, titleInfo));
            cache[titleId] = {
              fingerprint,
              updatedAt: new Date().toISOString(),
              achievements: rawAchs,
            };
            console.log(`  [Xbox] (${apiCallsForTitles}) ${name}: ${rawAchs.filter((a) => a.unlocked).length} unlocked`);
            await sleep(220);
          } catch (err) {
            console.warn(`  [Xbox] Failed achievements for "${name}" (${titleId}): ${err.message}`);
            if (cached?.achievements) rawAchs = cached.achievements;
          }
        }
      }

      // Normalize cached achievements to ensure gameName/gameImage stay fresh
      const parsedAchs = rawAchs.map((a) => ({
        ...a,
        gameName: name,
        gameImage: displayImage,
      }));

      const yearAchs = parsedAchs
        .filter((a) => a.unlocked && a.date && a.date.startsWith(yearPrefix))
        .sort((a, b) => (b.timeUnlocked || '').localeCompare(a.timeUnlocked || ''));

      const yearGamerscore = yearAchs.reduce((s, a) => s + (a.gamerscore || 0), 0);
      const yearRareCount = yearAchs.filter((a) => a.isRare).length;

      // Only include games actually played in REVIEW_YEAR (or with REVIEW_YEAR unlocks)
      const playedInYear = (lastTimePlayed || '').startsWith(yearPrefix) || yearAchs.length > 0;
      if (!playedInYear) continue;

      const effectiveTotalAchievements = totalAchievements || parsedAchs.length || currentAchievements;

      const isCompleted =
        totalGamerscore > 0 &&
        (progressPercentage >= 100 ||
          currentGamerscore >= totalGamerscore ||
          (effectiveTotalAchievements > 0 && currentAchievements >= effectiveTotalAchievements));

      const completedInYear = isCompleted && yearAchs.length > 0;
      const completionDate = completedInYear ? yearAchs[0]?.date || null : null;

      // Match optional IMDb game rating
      const imdbMatch = imdbGames.get(normalizeName(name)) || null;

      allYearAchievements.push(...yearAchs);

      games.push({
        titleId,
        name,
        displayImage,
        devices,
        lastTimePlayed,
        lastPlayedDate: lastTimePlayed ? lastTimePlayed.slice(0, 10) : null,
        currentGamerscore,
        totalGamerscore,
        currentAchievements,
        totalAchievements: effectiveTotalAchievements,
        progressPercentage: Math.min(100, Math.round(progressPercentage)),
        isCompleted,
        completedInYear,
        completionDate,
        yearAchievementsCount: yearAchs.length,
        yearGamerscore,
        yearRareCount,
        firstUnlockDate: yearAchs.length ? yearAchs[yearAchs.length - 1].date : null,
        lastUnlockDate: yearAchs.length ? yearAchs[0].date : null,
        imdbRating: imdbMatch
          ? {
              yourRating: imdbMatch.yourRating,
              imdbRating: imdbMatch.imdbRating,
              imdbUrl: imdbMatch.imdbUrl,
            }
          : null,
        yearAchievements: yearAchs,
      });
    }

    saveCache(cache);

    // 3. Aggregate 2026 Xbox statistics
    allYearAchievements.sort((a, b) => (b.timeUnlocked || '').localeCompare(a.timeUnlocked || ''));

    const totalYearGamerscore = allYearAchievements.reduce((s, a) => s + (a.gamerscore || 0), 0);
    const totalYearAchievements = allYearAchievements.length;
    const rareCount = allYearAchievements.filter((a) => a.isRare).length;
    const secretCount = allYearAchievements.filter((a) => a.isSecret).length;

    const completedGames = games
      .filter((g) => g.completedInYear)
      .sort((a, b) => (b.completionDate || '').localeCompare(a.completionDate || '') || b.totalGamerscore - a.totalGamerscore);

    const gamesWithUnlocks = games.filter((g) => g.yearAchievementsCount > 0);
    const avgCompletionPct =
      gamesWithUnlocks.length > 0
        ? Math.round(gamesWithUnlocks.reduce((s, g) => s + g.progressPercentage, 0) / gamesWithUnlocks.length)
        : 0;

    // Monthly breakdown
    const monthly = MONTH_LABELS.map((label, idx) => {
      const m = idx + 1;
      const mAchs = allYearAchievements.filter((a) => a.month === m);
      const mGames = new Set(mAchs.map((a) => a.titleId));
      return {
        month: m,
        label,
        achievements: mAchs.length,
        gamerscore: mAchs.reduce((s, a) => s + (a.gamerscore || 0), 0),
        rare: mAchs.filter((a) => a.isRare).length,
        games: mGames.size,
      };
    });
    const peakMonth = monthly.reduce((best, m) => (m.gamerscore > best.gamerscore ? m : best), monthly[0]);

    // Day-of-week, Hour-of-day, Heatmap, Best Days, Streak
    const dowBuckets = DOW_LABELS.map((label) => ({ label, achievements: 0, gamerscore: 0 }));
    const hourBuckets = Array.from({ length: 24 }, (_, h) => ({
      hour: `${String(h).padStart(2, '0')}:00`,
      achievements: 0,
      gamerscore: 0,
    }));
    const dayMap = new Map();
    const activeDates = new Set();

    for (const a of allYearAchievements) {
      if (!a.date) continue;
      activeDates.add(a.date);
      const dt = new Date(`${a.date}T12:00:00Z`);
      const jsDay = dt.getUTCDay();
      const dowIdx = jsDay === 0 ? 6 : jsDay - 1;
      dowBuckets[dowIdx].achievements++;
      dowBuckets[dowIdx].gamerscore += a.gamerscore || 0;

      if (a.timeUnlocked) {
        const h = new Date(a.timeUnlocked).getUTCHours();
        if (Number.isFinite(h) && hourBuckets[h]) {
          hourBuckets[h].achievements++;
          hourBuckets[h].gamerscore += a.gamerscore || 0;
        }
      }

      const dEntry = dayMap.get(a.date) || {
        date: a.date,
        achievements: 0,
        gamerscore: 0,
        rare: 0,
        gamesSet: new Set(),
      };
      dEntry.achievements++;
      dEntry.gamerscore += a.gamerscore || 0;
      if (a.isRare) dEntry.rare++;
      dEntry.gamesSet.add(a.gameName);
      dayMap.set(a.date, dEntry);
    }

    const heatmap = [...dayMap.values()]
      .map((d) => ({
        date: d.date,
        count: d.achievements,
        gamerscore: d.gamerscore,
        rare: d.rare,
        games: [...d.gamesSet].slice(0, 4),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const bestDays = [...heatmap]
      .sort((a, b) => b.gamerscore - a.gamerscore || b.count - a.count)
      .slice(0, 8);

    const streak = computeLongestStreak(activeDates);

    // Platform distribution
    const platMap = new Map();
    const DEVICE_LABELS = {
      XboxSeries: 'Xbox Series X|S',
      XboxOne: 'Xbox One',
      PC: 'PC / Windows',
      Win32: 'PC / Windows',
      Xbox360: 'Xbox 360',
      Mobile: 'Mobile',
    };
    for (const g of games) {
      const normalized = new Set(
        (g.devices.length ? g.devices : ['Xbox']).map((d) => DEVICE_LABELS[d] || d)
      );
      for (const p of normalized) {
        platMap.set(p, (platMap.get(p) || 0) + 1);
      }
    }
    const platforms = [...platMap.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // Rarest achievements (lowest rarity percentage > 0)
    const rarestAchievements = [...allYearAchievements]
      .filter((a) => a.rarityPct != null && a.rarityPct > 0)
      .sort((a, b) => a.rarityPct - b.rarityPct || b.gamerscore - a.gamerscore)
      .slice(0, 12);

    // Highest gamerscore single achievements
    const topGamerscoreAchievements = [...allYearAchievements]
      .filter((a) => a.gamerscore > 0)
      .sort((a, b) => b.gamerscore - a.gamerscore || (a.rarityPct ?? 100) - (b.rarityPct ?? 100))
      .slice(0, 10);

    // Sort games by 2026 Gamerscore desc, then 2026 achievements desc, then last played desc
    games.sort(
      (a, b) =>
        b.yearGamerscore - a.yearGamerscore ||
        b.yearAchievementsCount - a.yearAchievementsCount ||
        (b.lastTimePlayed || '').localeCompare(a.lastTimePlayed || '')
    );

    const payload = {
      meta: {
        year: REVIEW_YEAR,
        generatedAt: new Date().toISOString(),
        enabled: true,
        configured: true,
        error: null,
        apiCallsUsed: apiCallsForTitles + 2,
        debug: {
          account: accountDebug,
          titlesSource,
          titlesTopKeys,
          rawTitlesCount: rawTitles.length,
          activeTitlesCount: activeTitles.length,
          sampleTitle,
          titlesErrors,
        },
      },
      profile,
      summary: {
        gamesPlayed: games.length,
        gamesWithUnlocks: gamesWithUnlocks.length,
        completedGamesCount: completedGames.length,
        totalGamerscore: totalYearGamerscore,
        totalAchievements: totalYearAchievements,
        rareAchievements: rareCount,
        secretAchievements: secretCount,
        avgCompletionPct,
        activeDays: activeDates.size,
        longestStreak: streak.longest,
        longestStreakRange: streak.start ? `${streak.start} to ${streak.end}` : null,
        peakMonth,
        bestDay: bestDays[0] || null,
        rarestPct: rarestAchievements[0]?.rarityPct ?? null,
      },
      monthly,
      dayOfWeek: dowBuckets,
      hourOfDayUtc: hourBuckets,
      heatmap,
      platforms,
      bestDays,
      completedGames,
      rarestAchievements,
      topGamerscoreAchievements,
      recentAchievements: allYearAchievements.slice(0, 20),
      games,
    };

    fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2));

    console.log(`\n✅ Wrote ${OUTPUT_PATH}`);
    console.log(
      `   Games played: ${games.length} (${completedGames.length} completed 100%) | +${totalYearGamerscore} G across ${totalYearAchievements} achievements (${rareCount} rare)`
    );
    console.log(`   Active days: ${activeDates.size} | Best streak: ${streak.longest}d`);
  } catch (err) {
    console.error(`[Xbox] Fetch failed: ${err.message}`);
    writeEmptyPayload(err.message);
  }
}

main();
