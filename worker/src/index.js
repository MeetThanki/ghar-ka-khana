// Ghar Ka Khana notifier (Cloudflare Worker)
//  - POST /order-sent : one brother sent an order to the cook -> notify the other brother's phones
//  - cron 9 pm IST    : "plan tomorrow's breakfast & lunch" (skipped when tomorrow is Sunday or already ordered)
//  - cron 2 pm IST    : "what's for dinner tonight?"        (skipped on Sunday or when already ordered)
// Secrets (wrangler secret put): GCP_SA_KEY, VAPID_PRIVATE_KEY, ALLOWED_EMAILS, REMIND_KEY

const enc = new TextEncoder();
const dec = new TextDecoder();
const MORNING_CRON = '30 15 * * *';

/* ---------- bytes ---------- */
export const b64u = {
  enc(buf) {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    const s = str.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
    return Uint8Array.from(bin, c => c.charCodeAt(0));
  },
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

/* ---------- Web Push (RFC 8291 aes128gcm + RFC 8292 VAPID) ---------- */
async function hkdf(salt, ikm, info, length) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

export async function encryptPayload(subscription, plaintext) {
  const uaPublic = b64u.dec(subscription.keys.p256dh);
  const authSecret = b64u.dec(subscription.keys.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));

  const ikm = await hkdf(authSecret, ecdhSecret, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const record = concat(enc.encode(plaintext), new Uint8Array([2])); // 0x02 = last record
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, record));
  return concat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPublic.length]), asPublic, cipher);
}

export async function vapidAuth(endpoint, env) {
  const pub = b64u.dec(env.VAPID_PUBLIC_KEY);
  const key = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256', d: env.VAPID_PRIVATE_KEY, x: b64u.enc(pub.slice(1, 33)), y: b64u.enc(pub.slice(33, 65)), ext: true,
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u.enc(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u.enc(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: env.VAPID_SUBJECT,
  })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u.enc(sig)}, k=${env.VAPID_PUBLIC_KEY}`;
}

async function sendPush(subscription, message, env) {
  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(3 * 3600),
      Urgency: 'high',
      Authorization: await vapidAuth(subscription.endpoint, env),
    },
    body: await encryptPayload(subscription, JSON.stringify(message)),
  });
  return res.status;
}

/* ---------- Google auth ---------- */
async function gcpToken(env) {
  const sa = JSON.parse(env.GCP_SA_KEY);
  const der = b64u.dec(sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '').replace(/\+/g, '-').replace(/\//g, '_'));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const head = b64u.enc(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claims = b64u.enc(enc.encode(JSON.stringify({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  })));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(`${head}.${claims}`));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${b64u.enc(sig)}` }),
  });
  const json = await res.json();
  if (!json.access_token) throw new Error(`google token: ${JSON.stringify(json)}`);
  return json.access_token;
}

// Firebase ID token from the app: proves which brother is calling.
async function verifyIdToken(idToken, env) {
  const [h, p, s] = (idToken || '').split('.');
  let header;
  let payload;
  try {
    header = JSON.parse(dec.decode(b64u.dec(h)));
    payload = JSON.parse(dec.decode(b64u.dec(p)));
  } catch { throw new Error('not allowed'); }
  if (!s) throw new Error('not allowed');
  const jwks = await (await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com', { cf: { cacheTtl: 3600 } })).json();
  const jwk = jwks.keys.find(k => k.kid === header.kid);
  if (!jwk || header.alg !== 'RS256') throw new Error('not allowed');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u.dec(s), enc.encode(`${h}.${p}`));
  const now = Math.floor(Date.now() / 1000);
  const allowed = (env.ALLOWED_EMAILS || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
  if (!ok || payload.aud !== env.PROJECT_ID || payload.iss !== `https://securetoken.google.com/${env.PROJECT_ID}`
    || payload.exp < now || payload.iat > now + 300 || !payload.email_verified
    || !allowed.includes(String(payload.email).toLowerCase())) throw new Error('not allowed');
  return payload;
}

/* ---------- Firestore REST ---------- */
const fsBase = env => `https://firestore.googleapis.com/v1/projects/${env.PROJECT_ID}/databases/(default)/documents`;
const fromFs = v => {
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromFs(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFs);
  if ('nullValue' in v) return null;
  if ('integerValue' in v) return Number(v.integerValue);
  return v.stringValue ?? v.doubleValue ?? v.booleanValue ?? v.timestampValue;
};
const toFs = v => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFs) } };
  if (typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toFs(x)])) } };
  return { stringValue: String(v) };
};
async function getDoc(env, token, path) {
  const res = await fetch(`${fsBase(env)}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`firestore get ${path}: ${res.status} ${await res.text()}`);
  return fromFs({ mapValue: { fields: (await res.json()).fields || {} } });
}
async function setField(env, token, path, field, value) {
  const url = `${fsBase(env)}/${path}?updateMask.fieldPaths=${encodeURIComponent(field)}`;
  const parts = field.split('.');
  let fields = value === undefined ? {} : { [parts.at(-1)]: toFs(value) };
  for (let i = parts.length - 2; i >= 0; i -= 1) fields = { [parts[i]]: { mapValue: { fields } } };
  const res = await fetch(url, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
  if (!res.ok) throw new Error(`firestore set ${path}.${field}: ${res.status} ${await res.text()}`);
}

/* ---------- helpers ---------- */
const istParts = d => Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short',
}).formatToParts(d).map(x => [x.type, x.value]));
const istKey = d => { const p = istParts(d); return `${+p.year}-${+p.month}-${+p.day}`; };
const istWeekday = d => istParts(d).weekday; // 'Sun' ...

async function notifyPhones(env, token, message, exclude = () => false, dryRun = false) {
  const saved = (await getDoc(env, token, 'kitchen/push')) || {};
  let sent = 0;
  for (const [id, p] of Object.entries(saved)) {
    if (!p?.sub?.endpoint || exclude(p)) continue;
    if (dryRun) { sent += 1; continue; }
    try {
      const status = await sendPush(p.sub, message, env);
      if (status === 404 || status === 410) await setField(env, token, 'kitchen/push', id, undefined); // phone unsubscribed
      else if (status < 300) sent += 1;
      console.log(`push ${p.name || id}: ${status}`);
    } catch (err) {
      console.log(`push ${p.name || id} failed: ${err.message}`);
    }
  }
  return sent;
}

const json = (data, status, origin) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin || '*', Vary: 'Origin' },
});
const clip = (v, n) => String(v ?? '').slice(0, n);

/* ---------- order sent ---------- */
async function orderSent(request, env, origin) {
  const user = await verifyIdToken((request.headers.get('Authorization') || '').replace(/^Bearer /, ''), env);
  const { slot, order } = await request.json();
  if (!['morning', 'dinner'].includes(slot) || !order) return json({ error: 'bad request' }, 400, origin);

  const clean = {
    date: clip(order.date, 12),
    day: order.day === 'tomorrow' ? 'tomorrow' : 'today',
    by: clip(order.by, 40),
    people: Math.max(1, Math.min(50, Number(order.people) || 1)),
    note: clip(order.note, 500),
    message: clip(order.message, 6000),
    groups: (Array.isArray(order.groups) ? order.groups : []).slice(0, 3).map(g => ({
      meal: ['breakfast', 'lunch', 'dinner'].includes(g.meal) ? g.meal : 'lunch',
      items: (Array.isArray(g.items) ? g.items : []).slice(0, 40).map(i => ({ id: clip(i.id, 80), en: clip(i.en, 80), hi: clip(i.hi, 80) })),
    })),
    email: user.email,
    at: new Date().toISOString(),
  };

  const token = await gcpToken(env);
  await setField(env, token, 'kitchen/main', `lastSent.${slot}`, clean); // also saved here in case the phone went to WhatsApp first
  const [y, m, d] = clean.date.split('-').map(Number);
  const key = `o${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}_${slot}`;
  if (y && m && d) await setField(env, token, 'kitchen/orders', key, clean); // day-by-day history

  const who = clean.by || 'Someone';
  const what = slot === 'morning'
    ? `${clean.day === 'tomorrow' ? "tomorrow's" : "today's"} breakfast & lunch`
    : (clean.day === 'tomorrow' ? "tomorrow's dinner" : "tonight's dinner");
  const body = clean.groups.map(g => g.items.map(i => i.en).join(', ')).filter(Boolean).join(' · ');
  const sent = await notifyPhones(env, token, {
    title: `${who} sent ${what}`,
    body: `${body}${clean.people ? ` · ${clean.people} people` : ''}`,
    url: y && m && d ? `./#/order/${key}` : `./#/order/${slot}`,
    tag: `order-${slot}`,
  }, p => String(p.email || '').toLowerCase() === String(user.email).toLowerCase());
  return json({ ok: true, sent }, 200, origin);
}

/* ---------- reminders ---------- */
export async function remind(env, which, force = false, dryRun = false) {
  const now = new Date();
  const mealDate = which === 'morning' ? new Date(now.getTime() + 24 * 3600 * 1000) : now;
  if (!force && istWeekday(mealDate) === 'Sun') return `skip: cook is off on Sunday`;
  const token = await gcpToken(env);
  const main = await getDoc(env, token, 'kitchen/main');
  const sent = main?.lastSent?.[which];
  if (!force && sent?.date === istKey(mealDate)) return `skip: already sent by ${sent.by || '?'}`;
  const message = which === 'morning'
    ? { title: "Plan tomorrow's breakfast & lunch", body: 'Pick the dishes and send the order to the cook.', url: './#/plan?slot=morning&day=tomorrow', tag: 'remind-morning' }
    : { title: "What's for dinner tonight?", body: 'Pick dinner and send it to the cook.', url: './#/plan?slot=dinner&day=today', tag: 'remind-dinner' };
  const n = await notifyPhones(env, token, message, () => false, dryRun);
  return `${dryRun ? 'dry run: would send' : 'sent'} ${which} reminder to ${n} phone(s)`;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim());
    const corsOrigin = allowed.includes(origin) ? origin : allowed[0];
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': corsOrigin,
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type',
          'Access-Control-Max-Age': '86400',
          Vary: 'Origin',
        },
      });
    }
    try {
      if (url.pathname === '/order-sent' && request.method === 'POST') return await orderSent(request, env, corsOrigin);
      // Manual trigger for testing: /remind?which=dinner&key=REMIND_KEY[&force=1][&dry=1]
      if (url.pathname === '/remind' && env.REMIND_KEY && url.searchParams.get('key') === env.REMIND_KEY) {
        const which = url.searchParams.get('which') === 'morning' ? 'morning' : 'dinner';
        return json({ result: await remind(env, which, url.searchParams.get('force') === '1', url.searchParams.get('dry') === '1') }, 200, corsOrigin);
      }
      return json({ ok: true, service: 'ghar-ka-khana notifier' }, url.pathname === '/' ? 200 : 404, corsOrigin);
    } catch (err) {
      console.log('error', err.message);
      return json({ error: err.message === 'not allowed' ? 'not allowed' : 'failed' }, err.message === 'not allowed' ? 403 : 500, corsOrigin);
    }
  },

  async scheduled(event, env, ctx) {
    const which = event.cron === MORNING_CRON ? 'morning' : 'dinner';
    ctx.waitUntil(remind(env, which).then(r => console.log(r)));
  },
};
