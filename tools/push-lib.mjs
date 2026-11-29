// Shared helpers: read Firestore over REST and send Web Push notifications.
import crypto from 'node:crypto';
import webpush from 'web-push';

export const PROJECT = 'gkk-meals-mt';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

const fromFs = v => {
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromFs(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFs);
  if ('nullValue' in v) return null;
  return v.stringValue ?? v.integerValue ?? v.doubleValue ?? v.booleanValue ?? v.timestampValue;
};

export async function getDoc(token, docPath) {
  const res = await fetch(`${BASE}/${docPath}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore ${docPath}: ${res.status} ${await res.text()}`);
  return fromFs({ mapValue: { fields: (await res.json()).fields || {} } });
}

// Access token from a Google service account key (used by the GitHub job).
export async function tokenFromServiceAccount(sa) {
  const now = Math.floor(Date.now() / 1000);
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const sig = crypto.sign('RSA-SHA256', Buffer.from(unsigned), sa.private_key).toString('base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  });
  const json = await res.json();
  if (!json.access_token) throw new Error(`Could not get access token: ${JSON.stringify(json)}`);
  return json.access_token;
}

export async function sendToPhones(token, vapid, message, filter = () => true) {
  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  const saved = (await getDoc(token, 'kitchen/push')) || {};
  const phones = Object.entries(saved).map(([id, v]) => ({ id, ...v })).filter(p => p?.sub?.endpoint).filter(filter);
  if (!phones.length) { console.log('No phones have notifications turned on.'); return 0; }
  let sent = 0;
  for (const p of phones) {
    const label = `${p.name || '?'} (${p.device || 'phone'})`;
    try {
      await webpush.sendNotification(p.sub, JSON.stringify(message), { TTL: 3 * 3600, urgency: 'high' });
      console.log(`sent     ${label}`);
      sent += 1;
    } catch (err) {
      const gone = err.statusCode === 404 || err.statusCode === 410;
      console.log(`${gone ? 'expired' : 'failed '}  ${label}: ${err.statusCode || ''} ${err.body || err.message}`);
    }
  }
  return sent;
}
