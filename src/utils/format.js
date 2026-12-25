export function formatRuntime(mins) {
  if (!mins || mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatDelta(delta) {
  if (delta == null || !Number.isFinite(delta)) return '—';
  if (delta === 0) return '0.0';
  return delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatShortDate(dateStr) {
  if (!dateStr) return null;
  const iso = dateStr.slice(0, 10);
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function typeLabel(type) {
  switch (type) {
    case 'episode':
      return 'TV Episode';
    case 'movie':
      return 'Movie';
    case 'show':
      return 'TV Series';
    case 'miniseries':
      return 'Miniseries';
    case 'tv_movie':
      return 'TV Movie';
    default:
      return 'Title';
  }
}

// Deterministic vivid violet/orange gradient fallback when TMDB poster art is not yet fetched
const POSTER_GRADIENTS = [
  'linear-gradient(145deg, #4c1d95 0%, #7c3aed 46%, #ea580c 100%)',
  'linear-gradient(145deg, #312e81 0%, #6d28d9 48%, #f97316 100%)',
  'linear-gradient(145deg, #581c87 0%, #9333ea 52%, #fb923c 100%)',
  'linear-gradient(145deg, #1e1b4b 0%, #7e22ce 45%, #c2410c 100%)',
  'linear-gradient(145deg, #3b0764 0%, #8b5cf6 55%, #f59e0b 100%)',
  'linear-gradient(145deg, #431407 0%, #ea580c 48%, #7c3aed 100%)',
];

export function posterGradient(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return POSTER_GRADIENTS[Math.abs(hash) % POSTER_GRADIENTS.length];
}
