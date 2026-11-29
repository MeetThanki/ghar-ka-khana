// Simulates "Meet sent tonight's dinner": saves a dummy order as lastSent.dinner and notifies Parashar only.
// Usage: node tools/test-order.mjs          (send)
//        node tools/test-order.mjs --clear  (remove the dummy order again)
import fs from 'node:fs';
import { tokenFromServiceAccount, sendToPhones, PROJECT } from './push-lib.mjs';

const root = new URL('../', import.meta.url);
const sa = JSON.parse(fs.readFileSync(new URL('.secrets/sa.json', root), 'utf8'));
const vapid = JSON.parse(fs.readFileSync(new URL('.secrets/vapid.json', root), 'utf8'));
const token = await tokenFromServiceAccount(sa);

const toFs = v => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'number') return { integerValue: String(v) };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFs) } };
  if (typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toFs(x)])) } };
  return { stringValue: String(v) };
};
const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/kitchen/main?updateMask.fieldPaths=lastSent.dinner`;
const patch = async value => {
  const fields = value ? { lastSent: { mapValue: { fields: { dinner: toFs(value) } } } } : {};
  const res = await fetch(url, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
};

if (process.argv.includes('--clear')) { await patch(null); console.log('Dummy dinner order removed.'); process.exit(0); }

const d = new Date();
const HI_DAYS = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
const HI_MONTHS = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
const items = [
  { id: 'dal-tadka', en: 'Dal Tadka', hi: 'दाल तड़का' },
  { id: 'jeera-rice', en: 'Jeera Rice', hi: 'जीरा राइस' },
  { id: 'roti', en: 'Roti', hi: 'रोटी' },
  { id: 'aloo-gobi', en: 'Aloo Gobi', hi: 'आलू गोभी' },
];
const note = 'कम तीखा (TEST order)';
const message = [
  '🍽️ *रात का खाना*',
  `📅 आज, ${HI_DAYS[d.getDay()]} ${d.getDate()} ${HI_MONTHS[d.getMonth()]}`,
  '👥 4 लोग',
  '', '*क्या बनाना है:*', ...items.map((it, i) => `${i + 1}. ${it.hi}`),
  '', `📝 नोट: ${note}`,
  '', '🛒 अगर कोई सामान कम हो तो मीत या पराशर को फ़ोन कर दें, हम Swiggy या Blinkit से मंगवा लेंगे।',
  '', 'धन्यवाद 🙏',
].join('\n');

await patch({
  date: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`,
  day: 'today', by: 'Meet', people: 4, note, message,
  groups: [{ meal: 'dinner', items }],
  email: 'test', at: d.toISOString(),
});
console.log('Dummy dinner order saved (by Meet, tonight).');

await sendToPhones(token, vapid, {
  title: "Meet sent tonight's dinner",
  body: `${items.map(i => i.en).join(', ')} · 4 people`,
  url: './#/order/dinner',
  tag: 'order-dinner',
}, p => (p.name || '').toLowerCase() === 'parashar');
