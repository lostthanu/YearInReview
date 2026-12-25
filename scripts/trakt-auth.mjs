/**
 * One-time helper to authorize your Trakt account using OAuth 2.0 + PKCE
 * (no client_secret required) and print TRAKT_REFRESH_TOKEN for GitHub Actions.
 *
 * Usage:
 *   node scripts/trakt-auth.mjs
 *
 * Works with any Redirect URI configured on your Trakt app:
 * - http://localhost:<port>/... or http://127.0.0.1:<port>/... (auto-catches callback!)
 * - urn:ietf:wg:oauth:2.0:oob or any https://... URL (paste the code or redirected URL)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadEnv() {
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

function base64url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function extractCode(userInput) {
  const trimmed = userInput.trim();
  if (trimmed.includes('code=')) {
    try {
      const parsed = new URL(trimmed);
      const c = parsed.searchParams.get('code');
      if (c) return c.trim();
    } catch {
      const m = trimmed.match(/[?&]code=([^&\s]+)/);
      if (m) return decodeURIComponent(m[1]).trim();
    }
  }
  return trimmed;
}

function waitForLocalCallback(redirectUri) {
  let parsed;
  try {
    parsed = new URL(redirectUri);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(parsed.hostname)) {
    return null;
  }
  const port = Number(parsed.port || 80);
  const expectedPath = parsed.pathname || '/';

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url, `http://${parsed.host}`);
        if (reqUrl.pathname !== expectedPath) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const code = reqUrl.searchParams.get('code');
        const err = reqUrl.searchParams.get('error');
        if (err) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end(`<h2>Trakt authorization failed: ${err}</h2>`);
          server.close();
          reject(new Error(`Trakt authorization error: ${err}`));
          return;
        }
        if (code) {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end('<h2>Trakt authorized! You can close this tab and return to your terminal.</h2>');
          server.close();
          resolve(code);
          return;
        }
        res.writeHead(400);
        res.end('Missing code parameter.');
      } catch (e) {
        server.close();
        reject(e);
      }
    });
    server.on('error', (err) => reject(err));
    server.listen(port, parsed.hostname);
  });
}

loadEnv();

async function main() {
  const rl = readline.createInterface({ input, output });
  let clientId = (process.env.TRAKT_CLIENT_ID || '').trim();
  let redirectUri = (process.env.TRAKT_REDIRECT_URI || '').trim();

  if (!clientId) {
    clientId = (await rl.question('Enter TRAKT_CLIENT_ID: ')).trim();
  }
  if (!redirectUri) {
    const ans = (
      await rl.question(
        'Enter Redirect URI from your Trakt app (press Enter for urn:ietf:wg:oauth:2.0:oob): '
      )
    ).trim();
    redirectUri = ans || 'urn:ietf:wg:oauth:2.0:oob';
  }

  if (!clientId) {
    rl.close();
    console.error('TRAKT_CLIENT_ID is required.');
    process.exit(1);
  }

  const codeVerifier = base64url(crypto.randomBytes(64));
  const codeChallenge = base64url(crypto.createHash('sha256').update(codeVerifier).digest());

  const authUrl = new URL('https://auth.trakt.tv/oauth/authorize');
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  let callbackPromise = null;
  try {
    callbackPromise = waitForLocalCallback(redirectUri);
  } catch {
    callbackPromise = null;
  }

  console.log('\n====================================================================');
  console.log('1. Open this URL in your browser and click YES to authorize:');
  console.log(`\n${authUrl.toString()}\n`);
  console.log('====================================================================\n');

  let code = '';
  if (callbackPromise) {
    console.log(`Listening on ${redirectUri} for Trakt callback...`);
    rl.close();
    code = await callbackPromise;
  } else {
    const pasted = await rl.question(
      '2. Paste the authorization code (or the full redirected URL containing ?code=...): '
    );
    rl.close();
    code = extractCode(pasted);
  }

  if (!code) {
    console.error('No authorization code received.');
    process.exit(1);
  }

  const tokenRes = await fetch('https://auth.trakt.tv/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code,
      client_id: clientId,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
      code_verifier: codeVerifier,
    }),
  });

  const text = await tokenRes.text();
  let tok = null;
  try {
    tok = JSON.parse(text);
  } catch {
    // non-JSON
  }

  if (!tokenRes.ok || !tok?.refresh_token) {
    console.error(
      `\n❌ Token exchange failed (HTTP ${tokenRes.status}): ${tok?.error_description || tok?.error || text}`
    );
    process.exit(1);
  }

  console.log('\n✅ Authorized with PKCE (no client secret needed)!\n');
  console.log('Add this as your GitHub Actions secret named TRAKT_REFRESH_TOKEN:');
  console.log('-----------------------------------------------------------------');
  console.log(tok.refresh_token);
  console.log('-----------------------------------------------------------------');
  if (redirectUri !== 'urn:ietf:wg:oauth:2.0:oob') {
    console.log(`\nAlso add a GitHub Actions variable (or secret) named TRAKT_REDIRECT_URI:`);
    console.log(redirectUri);
  }
  console.log('\nMake sure GH_SECRETS_TOKEN is added in GitHub Secrets so Actions rotates');
  console.log('TRAKT_REFRESH_TOKEN automatically on every run!\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
