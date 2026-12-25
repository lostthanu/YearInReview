/**
 * One-time helper to authorize your Trakt account via Trakt's official Device OAuth flow
 * and obtain a TRAKT_REFRESH_TOKEN for automatic GitHub Actions updates.
 *
 * Usage:
 *   node scripts/trakt-auth.mjs
 *
 * Paste the printed TRAKT_REFRESH_TOKEN into GitHub -> Settings -> Secrets -> Actions.
 * The GitHub Actions workflow will automatically exchange & rotate it on every run.
 */
import fs from 'node:fs';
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

loadEnv();

async function main() {
  const rl = readline.createInterface({ input, output });
  let clientId = (process.env.TRAKT_CLIENT_ID || '').trim();
  let clientSecret = (process.env.TRAKT_CLIENT_SECRET || '').trim();

  if (!clientId) clientId = (await rl.question('Enter TRAKT_CLIENT_ID: ')).trim();
  if (!clientSecret) clientSecret = (await rl.question('Enter TRAKT_CLIENT_SECRET: ')).trim();
  rl.close();

  if (!clientId || !clientSecret) {
    console.error('Both TRAKT_CLIENT_ID and TRAKT_CLIENT_SECRET are required.');
    process.exit(1);
  }

  const codeRes = await fetch('https://api.trakt.tv/oauth/device/code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: clientId }),
  });
  if (!codeRes.ok) {
    console.error(`Failed to get device code: HTTP ${codeRes.status}`);
    process.exit(1);
  }
  const device = await codeRes.json();

  console.log('\n================================================');
  console.log(`1. Open:  ${device.verification_url}`);
  console.log(`2. Enter: ${device.user_code}`);
  console.log('================================================\n');
  console.log('Waiting for authorization...');

  const intervalMs = Math.max(5, Number(device.interval || 5)) * 1000;
  const deadline = Date.now() + Number(device.expires_in || 600) * 1000;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, intervalMs));
    const tokenRes = await fetch('https://api.trakt.tv/oauth/device/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: device.device_code,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });

    if (tokenRes.status === 200) {
      const tok = await tokenRes.json();
      console.log('\n✅ Authorized!\n');
      console.log('Add this as your GitHub Actions secret named TRAKT_REFRESH_TOKEN:');
      console.log('-----------------------------------------------------------------');
      console.log(tok.refresh_token);
      console.log('-----------------------------------------------------------------');
      console.log('\n(Also make sure TRAKT_CLIENT_SECRET and GH_SECRETS_TOKEN are added in GitHub Secrets');
      console.log(' so GitHub Actions automatically refreshes & rotates the token on every run.)\n');
      return;
    }
    if (tokenRes.status === 400) {
      process.stdout.write('.');
      continue;
    }
    if (tokenRes.status === 409) {
      console.error('\nCode was already used. Re-run the script.');
      process.exit(1);
    }
    if (tokenRes.status === 410) {
      console.error('\nCode expired. Re-run the script.');
      process.exit(1);
    }
    if (tokenRes.status === 418) {
      console.error('\nAuthorization denied by user.');
      process.exit(1);
    }
    console.error(`\nUnexpected status ${tokenRes.status}`);
    process.exit(1);
  }

  console.error('\nTimed out waiting for authorization.');
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
