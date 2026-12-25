/**
 * Automatically refreshes a Trakt OAuth access token using TRAKT_REFRESH_TOKEN
 * and immediately rotates the saved TRAKT_REFRESH_TOKEN secret (in GitHub Actions
 * via `gh secret set`, or locally in `.env`).
 *
 * Required env vars for refresh:
 *   TRAKT_CLIENT_ID
 *   TRAKT_CLIENT_SECRET
 *   TRAKT_REFRESH_TOKEN
 *
 * Optional env vars:
 *   TRAKT_REDIRECT_URI  (defaults to urn:ietf:wg:oauth:2.0:oob, retries without if rejected)
 *   GH_SECRETS_TOKEN    (Fine-grained GitHub PAT with Actions Secrets Read & Write on this repo)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');

function loadEnvFile() {
  if (!fs.existsSync(ENV_PATH)) return;
  for (const raw of fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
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

const CLIENT_ID = (process.env.TRAKT_CLIENT_ID || '').trim();
const CLIENT_SECRET = (process.env.TRAKT_CLIENT_SECRET || '').trim();
const REFRESH_TOKEN = (process.env.TRAKT_REFRESH_TOKEN || '').trim();
const REDIRECT_URI = (process.env.TRAKT_REDIRECT_URI || 'urn:ietf:wg:oauth:2.0:oob').trim();
const GH_SECRETS_TOKEN = (process.env.GH_SECRETS_TOKEN || '').trim();
const IS_GITHUB_ACTIONS = process.env.GITHUB_ACTIONS === 'true';

function maskSecret(val) {
  if (IS_GITHUB_ACTIONS && val) {
    console.log(`::add-mask::${val}`);
  }
}

async function requestRefresh(includeRedirectUri) {
  const payload = {
    refresh_token: REFRESH_TOKEN,
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    grant_type: 'refresh_token',
  };
  if (includeRedirectUri && REDIRECT_URI) {
    payload.redirect_uri = REDIRECT_URI;
  }

  const res = await fetch('https://api.trakt.tv/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // ignore non-JSON body
  }
  return { ok: res.ok, status: res.status, json, text };
}

function updateLocalEnv(updates) {
  if (!fs.existsSync(ENV_PATH)) return false;
  let content = fs.readFileSync(ENV_PATH, 'utf8');
  for (const [key, val] of Object.entries(updates)) {
    const re = new RegExp(`^${key}=.*$`, 'm');
    if (re.test(content)) {
      content = content.replace(re, `${key}=${val}`);
    } else {
      content = content.replace(/\s*$/, '') + `\n${key}=${val}\n`;
    }
  }
  fs.writeFileSync(ENV_PATH, content, 'utf8');
  return true;
}

async function main() {
  if (!REFRESH_TOKEN || !CLIENT_ID || !CLIENT_SECRET) {
    console.log(
      '[Trakt OAuth] TRAKT_REFRESH_TOKEN / TRAKT_CLIENT_SECRET not configured — skipping token refresh.'
    );
    return;
  }

  if (IS_GITHUB_ACTIONS && !GH_SECRETS_TOKEN) {
    console.warn(
      '[Trakt OAuth] GH_SECRETS_TOKEN is not set yet — skipping refresh so we do not burn your single-use TRAKT_REFRESH_TOKEN. Add GH_SECRETS_TOKEN (fine-grained PAT with Secrets Read & Write) to enable full-year OAuth.'
    );
    return;
  }

  console.log('[Trakt OAuth] Refreshing access token...');
  let result = await requestRefresh(true);
  if (!result.ok && result.status === 400) {
    console.log('[Trakt OAuth] Retrying refresh without redirect_uri...');
    result = await requestRefresh(false);
  }

  if (!result.ok || !result.json?.access_token) {
    console.error(
      `[Trakt OAuth] Refresh failed (HTTP ${result.status}): ${result.json?.error_description || result.json?.error || result.text}`
    );
    console.error(
      '[Trakt OAuth] Re-run `node scripts/trakt-auth.mjs` locally and update TRAKT_REFRESH_TOKEN in GitHub Secrets.'
    );
    process.exit(1);
  }

  const newAccessToken = result.json.access_token;
  const newRefreshToken = result.json.refresh_token;
  const expiresHours = Math.round((Number(result.json.expires_in) || 86400) / 3600);

  maskSecret(newAccessToken);
  maskSecret(newRefreshToken);

  console.log(`[Trakt OAuth] Fresh access token obtained (valid ~${expiresHours}h).`);

  // 1. Immediately persist the rotated single-use refresh token BEFORE anything else runs
  if (IS_GITHUB_ACTIONS) {
    if (newRefreshToken) {
      if (GH_SECRETS_TOKEN) {
        try {
          const ghArgs = ['secret', 'set', 'TRAKT_REFRESH_TOKEN'];
          if (process.env.GITHUB_REPOSITORY) {
            ghArgs.push('--repo', process.env.GITHUB_REPOSITORY);
          }
          execFileSync('gh', ghArgs, {
            input: newRefreshToken,
            stdio: ['pipe', 'inherit', 'inherit'],
            env: { ...process.env, GH_TOKEN: GH_SECRETS_TOKEN },
          });
          console.log('[Trakt OAuth] Rotated TRAKT_REFRESH_TOKEN saved back to GitHub Actions secrets.');
        } catch (err) {
          console.error('[Trakt OAuth] Failed to rotate TRAKT_REFRESH_TOKEN in GitHub Secrets:', err.message);
          console.error(
            '[Trakt OAuth] Check that GH_SECRETS_TOKEN is a fine-grained PAT with Actions Secrets Read & Write permission.'
          );
          process.exit(1);
        }
      } else {
        console.warn(
          '[Trakt OAuth] WARNING: GH_SECRETS_TOKEN is not set! Trakt rotated your refresh token, so the next run will fail unless GH_SECRETS_TOKEN is configured.'
        );
      }
    }

    // 2. Export fresh access token to subsequent GitHub Actions steps
    if (process.env.GITHUB_ENV) {
      fs.appendFileSync(process.env.GITHUB_ENV, `TRAKT_ACCESS_TOKEN=${newAccessToken}\n`, 'utf8');
      console.log('[Trakt OAuth] Exported TRAKT_ACCESS_TOKEN to GITHUB_ENV.');
    }
  } else {
    // Local mode: update .env if present
    if (updateLocalEnv({ TRAKT_ACCESS_TOKEN: newAccessToken, TRAKT_REFRESH_TOKEN: newRefreshToken })) {
      console.log('[Trakt OAuth] Updated TRAKT_ACCESS_TOKEN and TRAKT_REFRESH_TOKEN in local .env.');
    } else {
      console.log('[Trakt OAuth] No local .env found to update.');
    }
  }
}

main().catch((err) => {
  console.error('[Trakt OAuth] Unexpected error:', err);
  process.exit(1);
});
