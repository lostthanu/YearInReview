# 2026 Year in Review — Movies & TV

A modern **dark cinematic (Violet & Orange)** GitHub Pages website showcasing your 2026 movies and TV shows year in review. It combines:

- **IMDb ratings** from `data/imdb_ratings.csv` (automatically translating German genres/types to English and excluding video games)
- **Trakt watch history** via `TRAKT_CLIENT_ID` and `TRAKT_USERNAME` (optional, enriches watch times, rewatches, episode codes, and exact watched dates)
- **TMDB cover art** via `TMDB_API_KEY` (optional, fetches posters, backdrops, and episode stills with local caching in `data/tmdb_cache.json`)

Live site URL (once GitHub Pages is enabled): `https://lostthanu.github.io/YearInReview/`

---

## Features

- **Highest-Rated Showcase** — Top TV episodes, top movies, top shows by average episode rating, top movie directors, and lowest-rated titles.
- **Interactive Analytics**:
  - Monthly activity chart (stacked TV episodes, movies, and series) with average rating trend overlay
  - Rating distribution comparing 2026 against your all-time IMDb history
  - 52-week **2026 Activity Heatmap** (violet → orange intensity) with active days and longest streak
  - Top genres chart (toggleable between volume and average rating)
  - **You vs IMDb Community** scatter plot to spot hidden gems and boldest hot takes
  - Format breakdown donut, day-of-week pattern, and release-era chart
- **Searchable Title Explorer** — Filter by format, genre, minimum rating, search text, and switch between poster grid and table view.
- **Detail Modal** — Click any poster, dot, or row to inspect full metadata, rating diff vs IMDb, runtime, directors, and a direct IMDb link.

---

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Add your API keys (optional but recommended)**

   Copy `.env.example` to `.env` (`.env` is gitignored so secrets are never committed):

   ```bash
   cp .env.example .env
   ```

   Fill in:
   - `TRAKT_CLIENT_ID`: Create an app at https://trakt.tv/oauth/applications (public profile history works with just Client ID)
   - `TRAKT_USERNAME`: Your public Trakt username slug
   - `TMDB_API_KEY`: Your TMDB v3 API key or v4 Read Access Token from https://www.themoviedb.org/settings/api

3. **Generate data & start dev server**

   ```bash
   npm run data
   npm run dev
   ```

   > Note: `npm run data` works even without API keys — it builds `public/data/year_2026.json` directly from `data/imdb_ratings.csv` and uses stylized violet-orange poster placeholders until `TMDB_API_KEY` is provided.

4. **Build for production**

   ```bash
   npm run build
   ```

---

## Deploying to GitHub Pages

1. Push this repository to GitHub (`main` branch).
2. In your GitHub repo, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. Go to **Settings → Secrets and variables → Actions** and verify:
   - Secrets: `TRAKT_CLIENT_ID`, `TMDB_API_KEY` (and optionally `TRAKT_USERNAME`)
   - Variable (optional alternative for username): `TRAKT_USERNAME`
4. Re-run the **Deploy Year in Review to GitHub Pages** workflow (or push a commit). Your site will be live at `https://lostthanu.github.io/YearInReview/`.

> If you commit `data/tmdb_cache.json` or `public/data/year_2026.json`, future builds stay fast and only fetch new titles from TMDB. Neither file contains any API keys.

---

## Project Structure

```text
├── data/
│   └── imdb_ratings.csv        # Your IMDb ratings export
├── scripts/
│   └── build-data.mjs          # Zero-dependency Node script (IMDb + Trakt + TMDB → JSON)
├── public/data/
│   └── year_2026.json          # Generated dataset consumed by the static site
├── src/
│   ├── App.jsx                 # Main layout, hero, KPIs, tabs & leaderboards
│   ├── components/
│   │   ├── ActivityHeatmap.jsx # 52-week violet-to-orange heatmap
│   │   ├── AnalyticsSection.jsx# Interactive Recharts visualizations
│   │   ├── DetailModal.jsx     # Item details overlay
│   │   ├── PosterCard.jsx      # TMDB poster card with gradient fallback
│   │   └── TitleExplorer.jsx   # Searchable/filterable grid & table
│   └── utils/format.js         # Formatting & fallback gradient helpers
└── .github/workflows/
    └── deploy.yml              # GitHub Pages CI/CD pipeline
```
