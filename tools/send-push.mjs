// Send a notification by hand from this Mac.
// Usage: node tools/send-push.mjs "Title" "Message" [--to Meet]
// Needs: .secrets/vapid.json (private key, never commit) and `firebase login` on this Mac.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { sendToPhones } from './push-lib.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const toIdx = args.indexOf('--to');
const onlyTo = toIdx >= 0 ? args.splice(toIdx, 2)[1].toLowerCase() : null;
const [title = 'Ghar Ka Khana', body = 'Test notification 🎉 Tap to open the app.'] = args;

const vapid = JSON.parse(fs.readFileSync(path.join(root, '.secrets/vapid.json'), 'utf8'));

// Refresh the Firebase CLI sign-in, then reuse its access token.
execFileSync(path.join(os.homedir(), '.npm-global/bin/firebase'), ['projects:list', '--json'], { stdio: 'ignore' });
const token = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.config/configstore/firebase-tools.json'), 'utf8')).tokens.access_token;

await sendToPhones(token, vapid, { title, body, url: './#/plan' }, p => !onlyTo || (p.name || '').toLowerCase() === onlyTo);
