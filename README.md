# LOST Thanu · 2026 Year in Review

A modern, multi-themed GitHub Pages website showcasing my **2026 Year in Review** across Movies, TV Shows, Anime, Tamil Cinema, and Xbox Live Achievements — plus a **2011–2025 Best By Year** Hall of Fame archive.

Live site: **https://lostthanu.github.io/YearInReview/**

---

## Sections & Features

### 1. Movies & TV (`2026`)
Combines **IMDb ratings** (`data/imdb_ratings.csv`, with German genres/types auto-translated to English), full-year **Trakt watch history** (via PKCE OAuth auto-refresh), and **TMDB** cover art & metadata.

- **Overview** — Hero highlights, KPI cards, **Your Hidden Gems**, **Boldest Hot Takes**, and **Lowest Rated of 2026** cover-art showcases, plus monthly preview & recent highlights.
- **Top Rated** — Highest-rated TV episodes, movies, series, and directors with watched-date pills on cover art.
- **TV Shows** — Every watched TV show ranked by overall IMDb rating, with grid/table toggle and a detail modal linking directly to watched episodes.
- **Anime** *(Sakura & Indigo theme)* — Dedicated anime stats, top/lowest rated, most watched series, and scatter plot.
- **Tamil** *(Marigold Gold & Temple Crimson theme)* — Dedicated Tamil cinema & shows breakdown, top directors, runtime stats, and ratings.
- **Analytics** — Monthly volume & rating trends, 2026 vs all-time rating distribution, 52-week activity heatmap, genre breakdown, and You vs IMDb scatter plot.
- **All Titles** — Searchable, filterable poster grid and table view with a rich detail modal.

### 2. Xbox (`2026`) *(Obsidian & Emerald theme)*
Powered by **OpenXBL (`xbl.io`)** and cross-referenced with IMDb video game ratings.

- Profile summary, 2026 Gamerscore & achievement totals, 52-week unlock heatmap, and longest active streak.
- **100% Completed** trophy case, **Best Gaming Days**, monthly / day-of-week / platform charts, and **Rarest Diamonds** vs **Highest Gamerscore** toggles.
- Interactive **Games Played** grid/list with a per-game achievement detail modal.

### 3. Best By Year (`2011–2025`) *(Hall of Fame Gold / Silver / Bronze theme)*
Annual favorites archive parsed from `data/best_by_year.json` with cover art fetched via TMDB, Xbox Live, Steam Store, and Wikipedia.

- **Gold (`#1`), Silver (`#2`), and Bronze (`#3`)** metallic cover-art podium frames, plus prominent **Also Ranked (`#4–#10`)** cover cards.
- Category filters including **Games**, **Proudest Completion**, **Movies**, **TV Shows**, **Anime**, and **Most Wanted** (with planned/actual release dates and cancellation tags).
- **All `#1` Gold Winners** 15-year timeline and **Multi-Year Legends** tracker.

---

## Automated Weekly Updates

GitHub Actions (`.github/workflows/deploy.yml`) rebuilds and deploys the site automatically:
- On every push to `main`
- Every **Monday at 06:00 UTC** (keeps Trakt watch history and Xbox achievements up to date, and automatically rotates the single-use `TRAKT_REFRESH_TOKEN` well before its 90-day expiry)
- On manual trigger via **Actions → Deploy Year in Review to GitHub Pages → Run workflow**

### Updating your data manually
- **IMDb ratings:** Export your ratings CSV from IMDb, replace `data/imdb_ratings.csv`, and push to `main`.
- **Best By Year:** Add a new year entry to `data/best_by_year.json` and push to `main`.
- **Trakt & Xbox:** Automatically refreshed every Monday (or immediately via `Run workflow`).

### Starting 2027 (Multi-Year Switcher)
The site automatically displays a **`2027 | 2026`** year switcher in the header as soon as multiple `year_YYYY.json` datasets exist in `public/data/`. When ready in early January 2027:
1. Download the final live `year_2026.json` and `xbox_2026.json` from your deployed site into `public/data/` so 2026 is frozen permanently.
2. In `.github/workflows/deploy.yml`, change `REVIEW_YEAR: '2026'` to `REVIEW_YEAR: '2027'`.
3. Commit and push — `build-data.mjs` will generate `year_2027.json` and automatically update `public/data/years.json` to `{"years": [2027, 2026], "defaultYear": 2027}`.

---

## GitHub Actions Secrets

Configure these under **Settings → Secrets and variables → Actions**:

| Secret | Purpose |
| --- | --- |
| `TRAKT_CLIENT_ID` | Trakt API v2 application Client ID |
| `TRAKT_USERNAME` | Trakt username slug (can also be a repository variable) |
| `TRAKT_REFRESH_TOKEN` | OAuth refresh token generated once via `node scripts/trakt-auth.mjs` (auto-rotated on each run) |
| `GH_SECRETS_TOKEN` | Fine-grained GitHub PAT scoped to this repo (`Actions Secrets: Read & Write`) to persist rotated `TRAKT_REFRESH_TOKEN` |
| `TMDB_API_KEY` | TMDB v3 API key or v4 Read Access Token for posters & metadata |
| `XBL_API_KEY` | OpenXBL (`xbl.io`) API key for Xbox Live achievements |

*(Note: `TRAKT_CLIENT_SECRET` is optional and only needed for legacy non-PKCE Trakt apps.)*

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure API keys for full live data
cp .env.example .env

# 3. Generate datasets (works even without API keys using CSV + local data)
npm run data

# 4. Start dev server
npm run dev

# 5. Production build
npm run build
```

Useful npm scripts:
- `npm run data` — Runs all three data builders (`data:media`, `data:xbox`, `data:best`)
- `node scripts/trakt-auth.mjs` — One-time interactive PKCE OAuth login to obtain `TRAKT_REFRESH_TOKEN`
- `node scripts/refresh-trakt-token.mjs` — Refreshes `TRAKT_ACCESS_TOKEN` and rotates `TRAKT_REFRESH_TOKEN`

---

## Project Structure

```text
├── .github/workflows/
│   └── deploy.yml                  # Build, token rotation, caching & GitHub Pages deploy
├── data/
│   ├── imdb_ratings.csv            # IMDb ratings export (source of truth for ratings)
│   └── best_by_year.json           # Curated 2011–2025 Best By Year archive
├── scripts/
│   ├── trakt-auth.mjs              # One-time Trakt PKCE OAuth helper
│   ├── refresh-trakt-token.mjs     # Auto-refreshes & rotates Trakt OAuth tokens in CI
│   ├── build-data.mjs              # IMDb + Trakt + TMDB → public/data/year_2026.json
│   ├── build-xbox.mjs              # OpenXBL + IMDb games → public/data/xbox_2026.json
│   └── build-best-by-year.mjs      # Cover art & release dates → public/data/best_by_year.json
├── public/data/                    # Generated JSON consumed by the React app
└── src/
    ├── App.jsx                     # Two-tier header, hash routing, themes & main layout
    ├── components/
    │   ├── ActivityHeatmap.jsx     # 52-week activity heatmap
    │   ├── AnalyticsSection.jsx    # Interactive Recharts visualizations
    │   ├── BestByYearView.jsx      # Gold/Silver/Bronze Hall of Fame & Most Wanted
    │   ├── CategoryView.jsx        # Anime & Tamil themed views
    │   ├── DetailModal.jsx         # Movie/episode detail modal
    │   ├── PosterCard.jsx          # Cover card with watched date & rating pills
    │   ├── TasteSpotlight.jsx      # Hidden Gems, Boldest Hot Takes & Lowest Rated
    │   ├── TitleExplorer.jsx       # Searchable/filterable grid & table
    │   ├── TvShowsView.jsx         # All watched TV shows ranked by IMDb rating
    │   └── XboxView.jsx            # Xbox achievements dashboard & game modal
    └── utils/format.js             # Formatting & fallback gradient helpers
```
