// Checks the Worker's Web Push encryption + VAPID signature against independent Node implementations.
import { createRequire } from 'node:module';
import nodeCrypto from 'node:crypto';
import { encryptPayload, vapidAuth, b64u } from '../src/index.js';

const require = createRequire(new URL('../../tools/', import.meta.url));
const ece = require('http_ece');
const webpush = require('web-push');

// A fake phone subscription
const phone = nodeCrypto.createECDH('prime256v1'); phone.generateKeys();
const auth = nodeCrypto.randomBytes(16);
const sub = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: b64u.enc(phone.getPublicKey()), auth: b64u.enc(auth) } };

const msg = JSON.stringify({ title: 'Parashar sent tomorrow\'s breakfast & lunch', body: 'पोहा, चाय · Dal Tadka' });
const body = await encryptPayload(sub, msg);
const plain = ece.decrypt(Buffer.from(body), { version: 'aes128gcm', privateKey: phone, authSecret: b64u.enc(auth) }).toString();
console.log('decrypt matches:', plain === msg);

const keys = webpush.generateVAPIDKeys();
const header = await vapidAuth(sub.endpoint, { VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey, VAPID_SUBJECT: 'https://example.com/' });
const [, jwt, k] = header.match(/^vapid t=([^,]+), k=(.+)$/);
const [h, p, s] = jwt.split('.');
const pub = b64u.dec(keys.publicKey);
const pubKey = nodeCrypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64u.enc(pub.slice(1, 33)), y: b64u.enc(pub.slice(33)) }, format: 'jwk' });
const ok = nodeCrypto.verify('sha256', Buffer.from(`${h}.${p}`), { key: pubKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(b64u.dec(s)));
const claims = JSON.parse(Buffer.from(b64u.dec(p)).toString());
console.log('vapid signature valid:', ok, '| aud:', claims.aud, '| k matches:', k === keys.publicKey);
if (plain !== msg || !ok) process.exit(1);
