// Send a notification to every phone that turned notifications on.
// Usage: node tools/send-push.mjs "Title" "Message" [--to Meet]
// Needs: .secrets/vapid.json (private key, never commit) and `firebase login` on this Mac.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import webpush from 'web-push';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = 'gkk-meals-mt';
const args = process.argv.slice(2);
const toIdx = args.indexOf('--to');
const onlyTo = toIdx >= 0 ? args.splice(toIdx, 2)[1].toLowerCase() : null;
const [title = 'Ghar Ka Khana', body = 'Test notification 🎉 Tap to open the app.'] = args;

const vapid = JSON.parse(fs.readFileSync(path.join(root, '.secrets/vapid.json'), 'utf8'));
webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

// Refresh the Firebase CLI sign-in, then reuse its access token to read the saved phones.
const firebaseBin = path.join(os.homedir(), '.npm-global/bin/firebase');
execFileSync(firebaseBin, ['projects:list', '--json'], { stdio: 'ignore' });
const token = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.config/configstore/firebase-tools.json'), 'utf8')).tokens.access_token;

const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/kitchen/push`;
const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
if (res.status === 404) { console.log('No phones have turned on notifications yet.'); process.exit(0); }
if (!res.ok) { console.error('Could not read phones:', res.status, await res.text()); process.exit(1); }

const fromFs = v => {
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromFs(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFs);
  if ('nullValue' in v) return null;
  return v.stringValue ?? v.integerValue ?? v.doubleValue ?? v.booleanValue ?? v.timestampValue;
};
const phones = Object.entries((await res.json()).fields || {}).map(([id, v]) => ({ id, ...fromFs(v) }));
const targets = phones.filter(p => p.sub?.endpoint && (!onlyTo || (p.name || '').toLowerCase() === onlyTo));
if (!targets.length) { console.log('No matching phones.'); process.exit(0); }

const payload = JSON.stringify({ title, body, url: './#/plan' });
for (const p of targets) {
  const label = `${p.name || '?'} (${p.device || 'phone'})`;
  try {
    await webpush.sendNotification(p.sub, payload, { TTL: 3600, urgency: 'high' });
    console.log(`sent      ${label}`);
  } catch (err) {
    const gone = err.statusCode === 404 || err.statusCode === 410;
    console.log(`${gone ? 'expired' : 'failed '}   ${label}: ${err.statusCode || ''} ${err.body || err.message}`);
  }
}
