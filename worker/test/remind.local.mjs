// Runs the reminder logic from this Mac against the real database (sends to any phones that turned notifications on).
import fs from 'node:fs';
import { remind } from '../src/index.js';
const root = new URL('../../', import.meta.url);
const vapid = JSON.parse(fs.readFileSync(new URL('.secrets/vapid.json', root)));
const env = {
  PROJECT_ID: 'gkk-meals-mt',
  GCP_SA_KEY: fs.readFileSync(new URL('.secrets/sa.json', root), 'utf8'),
  VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_SUBJECT: vapid.subject,
};
console.log(await remind(env, process.argv[2] === 'morning' ? 'morning' : 'dinner', process.argv.includes('--force')));
