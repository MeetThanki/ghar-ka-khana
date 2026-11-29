import { CATEGORIES, newDishId } from './data.js?v=202611292138';
import { notifyUrl } from './firebase-config.js?v=202611292138';
import { store, orderKey } from './store.js?v=202611292138';

/* ================= helpers ================= */
const view = document.getElementById('view');
const tabs = document.getElementById('tabs');
const sheetRoot = document.getElementById('sheet-root');
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (name, cls = '') => `<span class="ms ${cls}" aria-hidden="true">${name}</span>`;

const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
const MEAL_ICON = { breakfast: 'wb_twilight', lunch: 'wb_sunny', dinner: 'bedtime' };
const MEAL_SHORT = { breakfast: 'B', lunch: 'L', dinner: 'D' };
const slotMeals = slot => (slot === 'morning' ? ['breakfast', 'lunch'] : ['dinner']);

const HI_DAYS = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
const HI_MONTHS = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];

const dishById = id => store.dishes.find(d => d.id === id);
const hasRecipe = d => (d.steps || []).some(s => s.trim()) || !!(d.video || '').trim();
const catRank = c => { const i = CATEGORIES.indexOf(c); return i < 0 ? 99 : i; };
const sortDishes = list => [...list].sort((a, b) => catRank(a.cat) - catRank(b.cat) || a.en.localeCompare(b.en));
const matchQ = (d, q) => d.en.toLowerCase().includes(q) || (d.hi || '').includes(q) || (d.cat || '').toLowerCase().includes(q);
const hiName = d => (d.hi || '').trim() || d.en;

let toastTimer;
function toast(msg, iconName = 'check_circle') {
  const t = $('#toast');
  t.innerHTML = `${ic(iconName, 'fill')}<span>${esc(msg)}</span>`;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ================= add to home screen ================= */
const UA = navigator.userAgent;
const IS_IOS = /iphone|ipad|ipod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_ANDROID = /android/i.test(UA);
const IS_IOS_CHROME = IS_IOS && /CriOS/i.test(UA);
const INSTALL_SNOOZE_KEY = 'gkk-install-snooze';
let installPromptEvent = null;

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// 'prompt' = Android/Chrome one-tap install, 'ios' = show Share steps, 'android' = browser-menu steps, null = nothing to show
function installMode() {
  if (isStandalone()) return null;
  if (installPromptEvent) return 'prompt';
  if (IS_IOS) return 'ios';
  if (IS_ANDROID) return 'android';
  return null;
}
const installSnoozed = () => Date.now() < (+localStorage.getItem(INSTALL_SNOOZE_KEY) || 0);

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPromptEvent = e;
  if (['plan', 'settings'].includes(parseRoute().name)) render();
});
window.addEventListener('appinstalled', () => {
  installPromptEvent = null;
  toast('Added to your home screen');
  render();
});

function installCardHtml() {
  const mode = installMode();
  if (!mode || installSnoozed()) return '';
  return `
    <div class="install">
      <img class="install-ic" src="icons/icon-192.png" alt="" width="44" height="44">
      <div class="grow">
        <div class="row-title">Add to Home Screen</div>
        <div class="row-sub">Open Ghar Ka Khana like an app, in one tap.</div>
      </div>
      <button class="icon-btn" data-act="install-snooze" aria-label="Not now">${ic('close')}</button>
      <div class="install-actions">
        ${mode === 'prompt'
          ? `<button class="btn btn-primary" data-act="install">${ic('add_to_home_screen')}Install</button>`
          : `<button class="btn btn-primary" data-act="install-how">${ic(mode === 'ios' ? 'ios_share' : 'add_to_home_screen')}Show me how</button>`}
        <button class="btn btn-quiet" data-act="install-snooze">Not now</button>
      </div>
    </div>`;
}

function openInstallSheet() {
  const mode = installMode() || (IS_IOS ? 'ios' : 'android');
  const steps = mode === 'ios'
    ? [
      IS_IOS_CHROME
        ? `Tap the <b>Share</b> button ${ic('ios_share', 'inline')} at the top right, next to the address bar.`
        : `Tap the <b>Share</b> button ${ic('ios_share', 'inline')} in Safari's bottom bar.`,
      `Scroll down and tap <b>Add to Home Screen</b> ${ic('add_box', 'inline')}.`,
      'Tap <b>Add</b> at the top right. Ghar Ka Khana now opens from your home screen.',
    ]
    : [
      `Tap the <b>menu</b> ${ic('more_vert', 'inline')} at the top right of Chrome.`,
      `Tap <b>Add to Home screen</b> or <b>Install app</b> ${ic('add_to_home_screen', 'inline')}.`,
      'Tap <b>Install</b>. Ghar Ka Khana now opens from your home screen.',
    ];
  openSheet(`
    <div class="sheet-body">
      <div class="grab"></div>
      <h2>Add to Home Screen</h2>
      <p class="muted" style="margin:6px 0 4px">It opens full screen like an app.${IS_IOS ? ' On iPhone, sign in once more inside the app after adding it.' : ''}</p>
      <ol class="steps-ol install-steps">${steps.map(t => `<li><span>${t}</span></li>`).join('')}</ol>
      ${mode === 'ios' ? `<div class="hint">${ic('info')}<span>On iPhone this only works in Safari or Chrome. If you opened the link from WhatsApp, tap ${ic('more_horiz', 'inline')} and choose Open in Safari first.</span></div>` : ''}
      <div style="height:8px"></div>
    </div>
    <div class="sheet-foot"><button class="btn btn-primary" style="flex:1" data-act="close-sheet">Got it</button></div>`);
}

/* ================= notifications ================= */
const VAPID_PUBLIC_KEY = 'BI2nAn_XRdU7bq9obvol4SOqP74n3s6QMmaJMtZ-VmJp8CbDDvSprSE2q4oed7SuffBahAu6rdmaeq8e-trKXLs';
const PUSH_ON_KEY = 'gkk-push-on';

function deviceId() {
  let id = localStorage.getItem('gkk-device');
  if (!id) { id = `d${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`; localStorage.setItem('gkk-device', id); }
  return id;
}
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// on | off | denied | needs-home | needs-sync | unsupported
function notifState() {
  if (!pushSupported()) return IS_IOS && !isStandalone() ? 'needs-home' : 'unsupported';
  if (IS_IOS && !isStandalone()) return 'needs-home';
  if (store.mode !== 'cloud') return 'needs-sync';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && localStorage.getItem(PUSH_ON_KEY) === '1' ? 'on' : 'off';
}

function b64ToBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

async function enableNotifications() {
  // Must be the first await after the tap: iPhone only asks from a direct tap.
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast('Notifications not allowed', 'error'); render(); return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription())
      || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) });
    const me = currentMember();
    await store.savePush(deviceId(), {
      sub: JSON.parse(JSON.stringify(sub)),
      name: me?.en || '',
      email: store.user?.email || '',
      device: IS_IOS ? 'iPhone' : IS_ANDROID ? 'Android' : 'Computer',
      at: new Date().toISOString(),
    });
    localStorage.setItem(PUSH_ON_KEY, '1');
    toast('Notifications on');
  } catch (err) {
    console.error(err);
    toast('Could not turn on notifications', 'error');
  }
  render();
}

async function disableNotifications() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
    await store.savePush(deviceId(), null);
  } catch (err) { console.error(err); }
  localStorage.removeItem(PUSH_ON_KEY);
  toast('Notifications off');
  render();
}

function notifCardHtml() {
  const st = notifState();
  const sub = {
    on: 'On for this phone.',
    off: 'Get a notification on this phone.',
    denied: 'Blocked. Allow them in your phone Settings → Notifications → Ghar Ka Khana.',
    'needs-home': 'Add Ghar Ka Khana to your Home Screen first, then turn them on here.',
    'needs-sync': 'Needs the shared menu (Firebase) to be set up.',
    unsupported: "This browser can't show notifications.",
  }[st];
  const control = st === 'on' || st === 'off'
    ? `<button class="switch" role="switch" aria-checked="${st === 'on'}" data-act="notif-toggle" aria-label="Notifications"></button>`
    : st === 'needs-home' ? `<button class="link" data-act="install-how">How</button>` : '';
  return `
    <div class="label">Notifications</div>
    <div class="card">
      <div class="row switch-row">${ic('notifications')}
        <div class="grow"><div class="row-title">Notifications</div><div class="row-sub">${sub}</div></div>
        ${control}
      </div>
    </div>`;
}

/* ================= theme ================= */
const THEME_KEY = 'gkk-theme'; // system | light | dark (per phone)
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const themePref = () => localStorage.getItem(THEME_KEY) || 'system';

function applyTheme() {
  const pref = themePref();
  if (pref === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', pref);
  const dark = pref === 'dark' || (pref === 'system' && darkQuery.matches);
  document.getElementById('theme-color')?.setAttribute('content', dark ? '#121211' : '#FAFAF7');
}
darkQuery.addEventListener('change', applyTheme);

/* ================= draft (this phone's current plan) ================= */
const DRAFT_KEY = 'gkk-draft-v1';
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const freshDraft = () => ({ slot: 'dinner', day: 'today', people: 2, sel: { breakfast: [], lunch: [], dinner: [] }, note: '', recipe: {}, date: dayKey() });

function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (d && d.date === dayKey()) return { ...freshDraft(), ...d, sel: { ...freshDraft().sel, ...d.sel } };
    if (d) return { ...freshDraft(), people: d.people || 2 }; // new day: keep the people count only
  } catch { /* ignore */ }
  return freshDraft();
}
function saveDraft() { draft.date = dayKey(); localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); }

let draft = loadDraft();
const validSel = meal => (draft.sel[meal] || []).filter(dishById);
const recipeOn = d => (draft.recipe[d.id] ?? d.alwaysRecipe) === true;

function applyAutoPick() {
  if (!store.settings.autoPick) return;
  const h = new Date().getHours();
  if (h < 5) { draft.slot = 'morning'; draft.day = 'today'; }
  else if (h >= 15) { draft.slot = 'morning'; draft.day = 'tomorrow'; }
  else { draft.slot = 'dinner'; draft.day = 'today'; }
  saveDraft();
}

/* ================= who is using the app ================= */
function currentMember() {
  const fam = store.settings.family || [];
  if (store.user) {
    const email = (store.user.email || '').toLowerCase();
    return fam.find(f => (f.email || '').toLowerCase() === email) || { en: (store.user.displayName || '').split(' ')[0] };
  }
  const raw = localStorage.getItem('gkk-me');
  return raw !== null && fam[+raw] ? fam[+raw] : null;
}
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
function avatarHtml() {
  const m = currentMember();
  const letter = m?.en?.trim()?.[0]?.toUpperCase();
  return `<a class="avatar" href="#/settings" aria-label="Settings">${letter ? esc(letter) : ic('person')}</a>`;
}

/* ================= message (Hindi) ================= */
function targetDate() {
  const d = new Date();
  if (draft.day === 'tomorrow') d.setDate(d.getDate() + 1);
  return d;
}
const joinHi = names => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} या ${names[names.length - 1]}`);

function buildMessage() {
  const s = store.settings;
  const meals = slotMeals(draft.slot).filter(m => validSel(m).length);
  const title = { breakfast: 'सुबह का नाश्ता', lunch: 'दोपहर का खाना', dinner: 'रात का खाना' };
  const d = targetDate();
  const L = [];

  if ((s.cookNameHi || '').trim()) L.push(`नमस्ते ${s.cookNameHi.trim()},`, '');
  L.push(`🍽️ *${meals.map(m => title[m]).join(' और ')}*`);
  L.push(`📅 ${draft.day === 'today' ? 'आज' : 'कल'}, ${HI_DAYS[d.getDay()]} ${d.getDate()} ${HI_MONTHS[d.getMonth()]}`);
  L.push(`👥 ${draft.people} ${draft.people === 1 ? 'व्यक्ति' : 'लोग'}`);

  const list = meal => validSel(meal).map((id, i) => `${i + 1}. ${hiName(dishById(id))}`);
  if (meals.length > 1) {
    meals.forEach(m => {
      L.push('', m === 'breakfast' ? '🌅 *नाश्ता:*' : '🍛 *दोपहर का खाना:*', ...list(m));
    });
  } else if (meals.length === 1) {
    L.push('', '*क्या बनाना है:*', ...list(meals[0]));
  }

  const seen = new Set();
  meals.flatMap(validSel).map(dishById).forEach(dish => {
    if (seen.has(dish.id) || !hasRecipe(dish) || !recipeOn(dish)) return;
    seen.add(dish.id);
    L.push('', `📖 *${hiName(dish)} बनाने का तरीका:*`);
    (dish.steps || []).filter(x => x.trim()).forEach((st, i) => L.push(`${i + 1}. ${st.trim()}`));
    if ((dish.note || '').trim()) L.push(`💡 ${dish.note.trim()}`);
    if ((dish.video || '').trim()) L.push(`🎥 ${dish.video.trim()}`);
  });

  if (draft.note.trim()) L.push('', `📝 नोट: ${draft.note.trim()}`);

  if (s.groceryLine) {
    const names = (s.family || []).map(f => (f.hi || '').trim() || (f.en || '').trim()).filter(Boolean);
    if (names.length) L.push('', `🛒 अगर कोई सामान कम हो तो ${joinHi(names)} को फ़ोन कर दें, हम Swiggy या Blinkit से मंगवा लेंगे।`);
  }
  L.push('', 'धन्यवाद 🙏');
  return L.join('\n');
}

function waUrl(text) {
  let n = (store.settings.cookPhone || '').replace(/\D/g, '');
  if (n.length === 10) n = `91${n}`;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}
const previewHtml = text => esc(text).replace(/\*([^*\n]+)\*/g, '<b>$1</b>');

/* ================= sent orders ================= */
let cachedIdToken = null; // fetched when Review opens, so the Send tap can notify without waiting

function buildOrder() {
  const meals = slotMeals(draft.slot).filter(m => validSel(m).length);
  return {
    date: dayKey(targetDate()),
    day: draft.day,
    by: currentMember()?.en || (store.user?.displayName || '').split(' ')[0] || '',
    people: draft.people,
    note: draft.note.trim(),
    message: buildMessage(),
    groups: meals.map(meal => ({
      meal,
      items: validSel(meal).map(id => { const d = dishById(id); return { id: d.id, en: d.en, hi: hiName(d) }; }),
    })),
  };
}

// Tell the Worker so the other brother gets a notification. keepalive lets it finish while WhatsApp opens.
function notifyOthers(slot, order) {
  if (!notifyUrl || store.mode !== 'cloud' || !cachedIdToken) return;
  fetch(`${notifyUrl}/order-sent`, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cachedIdToken}` },
    body: JSON.stringify({ slot, order }),
  }).catch(() => {});
}

// Orders from the history plus the latest per meal (older versions only saved those).
function allOrders() {
  const out = {};
  ['morning', 'dinner'].forEach(slot => {
    const o = store.lastSent?.[slot];
    if (o?.date && o.groups) out[orderKey(slot, o.date)] = o;
  });
  return Object.assign(out, store.orders || {});
}
const slotOfKey = key => (String(key).endsWith('_dinner') ? 'dinner' : 'morning');
const SLOT_LABEL = { morning: 'Breakfast & Lunch', dinner: 'Dinner' };
const SLOT_ICON = { morning: 'wb_twilight', dinner: 'bedtime' };
const timeOf = iso => (iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
const shortDate = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

// One meal row for the Orders card / screen. interactive = offer "plan it" when not sent.
function orderRowHtml(slot, date, interactive) {
  const key = orderKey(slot, dayKey(date));
  const o = allOrders()[key];
  const head = `${ic(SLOT_ICON[slot])}<div class="grow"><div class="row-title">${SLOT_LABEL[slot].replace('&', '&amp;')}</div>`;
  if (o) {
    const items = (o.groups || []).map(g => g.items.map(i => i.en).join(', ')).filter(Boolean).join(' · ');
    return `<a class="row orow" href="#/order/${key}">${ic(SLOT_ICON[slot])}<div class="grow">
        <div class="otop"><span class="row-title">${SLOT_LABEL[slot].replace('&', '&amp;')}</span>
          <span class="ostatus sent">${ic('check_circle', 'fill')}${esc(o.by || 'Sent')}${o.at ? ` · ${esc(timeOf(o.at))}` : ''}</span></div>
        <div class="oitems">${esc(items)}</div></div>${ic('chevron_right')}</a>`;
  }
  if (date.getDay() === 0) return `<div class="row orow">${head}</div><span class="ostatus">Cook's day off</span></div>`;
  const now = new Date();
  const isToday = dayKey(date) === dayKey(now);
  const passed = isToday && ((slot === 'morning' && now.getHours() >= 12) || (slot === 'dinner' && now.getHours() >= 23));
  if (!interactive || passed) return `<div class="row orow">${head}</div><span class="ostatus">${passed ? 'No order' : 'Not sent'}</span></div>`;
  return `<button class="row orow" data-act="plan-for" data-slot="${slot}" data-day="${isToday ? 'today' : 'tomorrow'}">${head}</div>
      <span class="ostatus todo">Not sent yet</span>${ic('chevron_right')}</button>`;
}

function ordersCardHtml() {
  const today = new Date();
  const tomorrow = new Date(); tomorrow.setDate(today.getDate() + 1);
  const day = (label, d) => `
    <div class="oday">${label} · ${esc(shortDate(d))}</div>
    ${orderRowHtml('morning', d, true)}
    ${orderRowHtml('dinner', d, true)}`;
  return `
    <div class="label"><span class="l">Orders</span><a class="link" href="#/orders">See all${ic('chevron_right')}</a></div>
    <div class="card orders">${day('Today', today)}${day('Tomorrow', tomorrow)}</div>`;
}

function dayLabel(key) {
  const today = new Date();
  const tomorrow = new Date(); tomorrow.setDate(today.getDate() + 1);
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  if (key === dayKey(today)) return 'Today';
  if (key === dayKey(tomorrow)) return 'Tomorrow';
  if (key === dayKey(yesterday)) return 'Yesterday';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

/* ================= routing ================= */
const ui = { q: '', cat: {}, menuMeal: 'lunch', menuQ: '', routeKey: '' };
let form = null;
let formKey = '';

function parseRoute() {
  const h = location.hash.replace(/^#/, '') || '/plan';
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  return { name: parts[0] || 'plan', id: parts[1], params: new URLSearchParams(qs || '') };
}
const go = hash => { location.hash = hash; };

function render() {
  const r = parseRoute();
  const key = location.hash;
  const sameRoute = key === ui.routeKey;
  const scrollY = window.scrollY;
  ui.routeKey = key;
  if (!sameRoute) closeSheet();

  if (r.name === 'plan' && r.params.get('slot')) {
    draft.slot = r.params.get('slot') === 'dinner' ? 'dinner' : 'morning';
    draft.day = r.params.get('day') === 'tomorrow' ? 'tomorrow' : 'today';
    saveDraft();
    history.replaceState(null, '', '#/plan');
    ui.routeKey = location.hash;
  }

  let showTabs = true;
  view.className = '';

  if (store.mode === 'cloud' && !store.authKnown) {
    view.innerHTML = '<div class="spinner" aria-label="Loading"></div>';
    showTabs = false;
  } else if (store.mode === 'cloud' && (!store.user || store.error === 'not-allowed')) {
    viewSignIn();
    showTabs = false;
  } else if (!store.ready) {
    view.innerHTML = '<div class="spinner" aria-label="Loading"></div>';
    showTabs = false;
  } else {
    switch (r.name) {
      case 'review': viewReview(); showTabs = false; view.className = 'no-tabs'; break;
      case 'menu': viewMenu(); break;
      case 'order': viewOrder(r); view.className = 'no-bar'; break;
      case 'orders': viewOrders(); view.className = 'no-bar'; break;
      case 'dish': viewDishForm(r); showTabs = false; view.className = 'no-bar'; break;
      case 'settings': viewSettings(); view.className = 'no-bar'; break;
      default: viewPlan();
    }
  }

  tabs.classList.toggle('hidden', !showTabs);
  const tab = { review: 'plan', order: 'plan', orders: 'plan', dish: 'menu' }[r.name] || r.name;
  tabs.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  window.scrollTo(0, sameRoute ? scrollY : 0);
}

/* ================= sign in ================= */
function viewSignIn() {
  const denied = store.error === 'not-allowed';
  view.innerHTML = `
    <div class="signin">
      ${denied ? '' : installCardHtml()}
      <div class="hero">
        <div class="logo">${ic('soup_kitchen')}</div>
        <h1>Ghar Ka Khana</h1>
        <p>Plan meals for home, in seconds.</p>
        ${denied ? `<div class="hint" style="color:var(--danger)">${ic('error')}<span>${esc(store.user?.email || 'This account')} isn't on the family list. Sign in with the account added in Settings.</span></div>` : ''}
      </div>
      ${denied
        ? `<button class="btn btn-ghost btn-block" data-act="sign-out">Use a different account</button>`
        : `<button class="btn btn-ghost g-btn" data-act="sign-in">
            <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Continue with Google
          </button>`}
      <p class="small muted" style="text-align:center;margin-top:14px">Only family members can sign in.</p>
    </div>`;
}

/* ================= plan ================= */
function viewPlan() {
  const isMorning = draft.slot === 'morning';
  const tomorrow = draft.day === 'tomorrow';
  const title = isMorning
    ? (tomorrow ? "What's for tomorrow morning?" : "What's for this morning?")
    : (tomorrow ? "What's for dinner tomorrow?" : "What's for dinner tonight?");
  const me = currentMember();

  view.innerHTML = `
    ${installCardHtml()}
    <header class="top">
      <div><div class="eyebrow">${greeting()}${me?.en ? `, ${esc(me.en)}` : ''}</div><h1>${title}</h1></div>
      ${avatarHtml()}
    </header>

    ${ordersCardHtml()}

    <div class="label"><span class="l">Plan a meal</span></div>
    <div class="seg" role="tablist" aria-label="Meal">
      <button class="${isMorning ? 'on' : ''}" data-act="slot" data-v="morning" role="tab" aria-selected="${isMorning}">${ic('wb_twilight')}Breakfast &amp; Lunch</button>
      <button class="${!isMorning ? 'on' : ''}" data-act="slot" data-v="dinner" role="tab" aria-selected="${!isMorning}">${ic('bedtime')}Dinner</button>
    </div>

    ${sentNoteHtml()}

    <div class="card" style="margin-top:12px">
      <div class="row">
        ${ic('event')}<span class="grow row-title">When</span>
        <div class="pills">
          <button class="pill ${!tomorrow ? 'on' : ''}" data-act="day" data-v="today">Today</button>
          <button class="pill ${tomorrow ? 'on' : ''}" data-act="day" data-v="tomorrow">Tomorrow</button>
        </div>
      </div>
      <div class="row">
        ${ic('group')}<span class="grow row-title">People</span>
        <div class="stepper">
          <button data-act="people" data-v="-1" aria-label="Fewer people" ${draft.people <= 1 ? 'disabled' : ''}>${ic('remove')}</button>
          <span class="n" id="people-n">${draft.people}</span>
          <button data-act="people" data-v="1" aria-label="More people" ${draft.people >= 30 ? 'disabled' : ''}>${ic('add')}</button>
        </div>
      </div>
    </div>

    <div class="search" style="margin-top:24px">
      ${ic('search')}
      <input class="input" id="plan-q" type="search" placeholder="Search dishes" value="${esc(ui.q)}" autocomplete="off" enterkeyhint="search">
    </div>

    <div id="sections"></div>

    <div class="center"><a class="link" href="#/dish/new?meal=${slotMeals(draft.slot)[isMorning ? 1 : 0]}">${ic('add')}Add a new dish</a></div>

    <div class="label"><span class="l">Note for cook</span></div>
    <textarea class="input" id="note" rows="3" placeholder="Optional — e.g. less spicy, no onion">${esc(draft.note)}</textarea>

    <div class="bar"><div class="bar-in">
      <div class="grow"><div class="sum" id="sum"></div><div class="sub" id="sum-sub"></div></div>
      <button class="btn btn-primary" id="go-review" data-act="go-review">Review ${ic('arrow_forward')}</button>
    </div></div>`;

  renderSections();
  renderSummary();
}

function sentNoteHtml() {
  const key = orderKey(draft.slot, dayKey(targetDate()));
  const sent = allOrders()[key];
  if (!sent) return '';
  const time = timeOf(sent.at);
  return `<a class="sent-note" href="#/order/${key}">${ic('check_circle', 'fill')}<span class="grow">Sent to the cook${sent.by ? ` by ${esc(sent.by)}` : ''}${time ? ` at ${esc(time)}` : ''}</span>${ic('chevron_right')}</a>`;
}

function renderSections() {
  const box = $('#sections');
  if (!box) return;
  const q = ui.q.trim().toLowerCase();
  box.innerHTML = slotMeals(draft.slot).map(meal => {
    const all = sortDishes(store.dishes.filter(d => (d.meals || []).includes(meal)));
    const cats = CATEGORIES.filter(c => all.some(d => d.cat === c));
    const cf = cats.includes(ui.cat[meal]) ? ui.cat[meal] : 'All';
    const shown = q ? all.filter(d => matchQ(d, q)) : all.filter(d => cf === 'All' || d.cat === cf);
    const sel = validSel(meal);

    const tabsHtml = !q && cats.length > 1 ? `
      <div class="ctabs" role="tablist">
        ${['All', ...cats].map(c => `<button class="${c === cf ? 'on' : ''}" data-act="cat" data-meal="${meal}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>` : '';

    const rows = shown.map(d => {
      const on = sel.includes(d.id);
      return `
        <div class="row dish ${on ? 'on' : ''}" data-act="toggle" data-meal="${meal}" data-id="${esc(d.id)}" role="checkbox" aria-checked="${on}" tabindex="0">
          <div class="name"><span class="dot ${d.veg === false ? 'nv' : ''}"></span><span class="t">${esc(d.en)}</span>
            ${hasRecipe(d) ? `<button class="recipe-btn" data-act="open-dish" data-id="${esc(d.id)}" aria-label="How to cook ${esc(d.en)}">${ic('menu_book')}</button>` : ''}
          </div>
          <span class="check">${ic('check')}</span>
        </div>`;
    }).join('');

    const empty = `<div class="empty">${ic(q ? 'search_off' : 'restaurant')}<div class="t">${q ? 'No matching dishes' : 'No dishes yet'}</div>
      <p>${q ? 'Try another name, or add it to the menu.' : `Add ${MEAL_LABEL[meal].toLowerCase()} dishes to the menu.`}</p>
      <a class="btn btn-ghost" href="#/dish/new?meal=${meal}">${ic('add')}Add a dish</a></div>`;

    return `
      <section>
        <div class="label">
          <span class="l">${ic(MEAL_ICON[meal])}${MEAL_LABEL[meal]}</span>
          ${sel.length ? `<span class="r"><span class="badge">${sel.length} selected</span> <button class="link" style="margin-left:6px" data-act="clear" data-meal="${meal}">Clear</button></span>` : ''}
        </div>
        ${tabsHtml}
        <div class="card">${rows || empty}</div>
      </section>`;
  }).join('');
}

function renderSummary() {
  const sum = $('#sum');
  if (!sum) return;
  const p = `${draft.people} ${draft.people === 1 ? 'person' : 'people'}`;
  let total = 0;
  if (draft.slot === 'morning') {
    const b = validSel('breakfast').length;
    const l = validSel('lunch').length;
    total = b + l;
    sum.textContent = `${total} ${total === 1 ? 'dish' : 'dishes'} · ${p}`;
  } else {
    total = validSel('dinner').length;
    sum.textContent = `${total} ${total === 1 ? 'dish' : 'dishes'} · ${p}`;
  }
  const detail = draft.slot === 'morning' ? `${validSel('breakfast').length} breakfast, ${validSel('lunch').length} lunch` : 'Next: check the Hindi message';
  $('#sum-sub').textContent = total ? detail : 'Pick at least one dish';
  $('#go-review').disabled = !total;
}

/* ================= review ================= */
function viewReview() {
  const meals = slotMeals(draft.slot).filter(m => validSel(m).length);
  if (!meals.length) { go('#/plan'); return; }
  const s = store.settings;
  const d = targetDate();
  const when = `${draft.day === 'today' ? 'Today' : 'Tomorrow'}, ${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}`;
  const msg = buildMessage();
  const time = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  store.idToken().then(t => { cachedIdToken = t; }).catch(() => {});

  const groups = meals.map(meal => `
    <div class="row group-h">${ic(MEAL_ICON[meal])}<span class="k">${MEAL_LABEL[meal]}</span><a class="link" href="#/plan">Edit</a></div>
    <div class="rows">
      ${validSel(meal).map((id, i) => {
        const dish = dishById(id);
        return `
          <div class="rline"><span class="n">${i + 1}</span><span class="dot ${dish.veg === false ? 'nv' : ''}"></span><span class="grow">${esc(dish.en)}</span><span class="hiname">${esc(hiName(dish))}</span></div>
          ${hasRecipe(dish) ? `<div class="rrecipe">${ic('menu_book')}<span class="grow">Send recipe to cook</span><button class="switch" role="switch" aria-checked="${recipeOn(dish)}" aria-label="Send ${esc(dish.en)} recipe" data-act="recipe" data-id="${esc(dish.id)}"></button></div>` : ''}`;
      }).join('')}
    </div>`).join('');

  view.innerHTML = `
    <div class="nav">
      <div class="side"><a class="nav-btn" href="#/plan" aria-label="Back">${ic('chevron_left')}</a></div>
      <h2>Review</h2>
      <div class="side end"></div>
    </div>

    <div class="card">
      <div class="row kv">${ic('restaurant')}<span class="k">Meal</span><span class="v">${draft.slot === 'morning' ? 'Breakfast &amp; Lunch' : 'Dinner'}</span></div>
      <div class="row kv">${ic('event')}<span class="k">When</span><span class="v">${esc(when)}</span></div>
      <div class="row kv">${ic('group')}<span class="k">People</span><span class="v">${draft.people}</span></div>
      ${groups}
      ${draft.note.trim() ? `<div class="row kv">${ic('edit_note')}<span class="k">Note</span><span class="v hi">${esc(draft.note.trim())}</span></div>` : ''}
    </div>

    <div class="label"><span class="l">Message preview</span><span class="r">In Hindi</span></div>
    <div class="chat">
      <div class="chat-h">${ic('chat', 'fill')}<span>${esc(s.cookName || 'Cook')}</span></div>
      <div class="bubble">${previewHtml(msg)}<span class="time">${esc(time)}</span></div>
    </div>
    ${!(s.cookPhone || '').trim() ? `<div class="hint">${ic('info')}<span>Add the cook's WhatsApp number in <a href="#/settings">Settings</a> to open her chat directly. For now WhatsApp will ask you to pick a chat.</span></div>` : ''}

    <div class="bar bottom"><div class="bar-in">
      <a class="btn btn-wa btn-block" id="send" href="${esc(waUrl(msg))}" target="_blank" rel="noopener" data-act="sent">
        ${ic('send', 'fill')}${s.cookName ? `Send to ${esc(s.cookName)} on WhatsApp` : 'Send on WhatsApp'}
      </a>
      <button class="btn btn-block" style="height:44px;font-weight:500;color:var(--text2)" data-act="copy">${ic('content_copy')}Copy message</button>
    </div></div>`;
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}

/* ================= order sent (opened from a notification) ================= */
function viewOrder(r) {
  // id is an order key (o20261130_dinner), or just morning/dinner = the latest one (old notification links)
  const id = r.id || 'morning';
  const legacy = id === 'morning' || id === 'dinner';
  const slot = legacy ? id : slotOfKey(id);
  const o = legacy ? store.lastSent?.[slot] : allOrders()[id];
  const key = legacy ? (o?.date ? orderKey(slot, o.date) : '') : id;
  const nav = `
    <div class="nav">
      <div class="side"><a class="nav-btn" href="${history.length > 1 ? 'javascript:history.back()' : '#/plan'}" aria-label="Back">${ic('chevron_left')}</a></div>
      <h2>Order sent</h2>
      <div class="side end"></div>
    </div>`;
  if (!o || !o.groups) {
    view.innerHTML = `${nav}<div class="card"><div class="empty">${ic('receipt_long')}<div class="t">No order yet</div>
      <p>When one of you sends the ${slot === 'morning' ? 'breakfast &amp; lunch' : 'dinner'} order, it shows here.</p>
      <a class="btn btn-primary" href="#/plan">Plan a meal</a></div></div>`;
    return;
  }
  const when = dayLabel(o.date);
  const upcoming = when === 'Today' || when === 'Tomorrow';
  const time = o.at ? new Date(o.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '';
  const sentDay = o.at ? dayLabel(dayKey(new Date(o.at))) : '';
  view.innerHTML = `
    ${nav}
    <div class="order-hero">
      <span class="avatar lg">${esc((o.by || '?')[0].toUpperCase())}</span>
      <div class="grow">
        <div class="row-title">${esc(o.by || 'Someone')} sent ${slot === 'morning' ? 'breakfast &amp; lunch' : 'dinner'}</div>
        <div class="row-sub">${esc(sentDay)}${time ? `, ${esc(time)}` : ''}</div>
      </div>
    </div>

    <div class="card">
      <div class="row kv">${ic('event')}<span class="k">For</span><span class="v">${esc(when)}</span></div>
      <div class="row kv">${ic('group')}<span class="k">People</span><span class="v">${esc(o.people)}</span></div>
      ${o.groups.map(g => `
        <div class="row group-h">${ic(MEAL_ICON[g.meal] || 'restaurant')}<span class="k">${MEAL_LABEL[g.meal] || ''}</span></div>
        <div class="rows">
          ${g.items.map((it, i) => `<div class="rline"><span class="n">${i + 1}</span><span class="dot"></span><span class="grow">${esc(it.en)}</span><span class="hiname">${esc(it.hi)}</span></div>`).join('')}
        </div>`).join('')}
      ${o.note ? `<div class="row kv">${ic('edit_note')}<span class="k">Note</span><span class="v hi">${esc(o.note)}</span></div>` : ''}
    </div>

    <div class="label"><span class="l">Message sent to the cook</span><span class="r">In Hindi</span></div>
    <div class="chat"><div class="bubble">${previewHtml(o.message || '')}${time ? `<span class="time">${esc(time)}</span>` : ''}</div></div>

    <button class="btn btn-ghost btn-block" style="margin-top:20px" data-act="reorder" data-key="${key}">${ic(upcoming ? 'edit' : 'replay')}${upcoming ? 'Change this order' : 'Order this again'}</button>
    <p class="small muted" style="text-align:center;margin-top:10px">Loads it into Plan so you can edit and send${upcoming ? ' again' : ''}.</p>`;
}

/* ================= all orders, by day ================= */
function viewOrders() {
  const orders = allOrders();
  const today = new Date();
  const tomorrow = new Date(); tomorrow.setDate(today.getDate() + 1);
  const keys = new Set([dayKey(tomorrow), dayKey(today)]);
  Object.values(orders).forEach(o => o?.date && keys.add(o.date));
  const toDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const days = [...keys].map(toDate).sort((a, b) => b - a);
  const upcoming = d => dayKey(d) === dayKey(today) || dayKey(d) === dayKey(tomorrow);

  view.innerHTML = `
    <div class="nav">
      <div class="side"><a class="nav-btn" href="#/plan" aria-label="Back">${ic('chevron_left')}</a></div>
      <h2>Orders</h2>
      <div class="side end"></div>
    </div>
    ${days.map(d => {
      const label = dayLabel(dayKey(d));
      const rows = ['morning', 'dinner']
        .filter(slot => upcoming(d) || orders[orderKey(slot, dayKey(d))])
        .map(slot => orderRowHtml(slot, d, upcoming(d))).join('');
      return `
        <div class="label"><span class="l">${esc(['Today', 'Tomorrow', 'Yesterday'].includes(label) ? `${label} · ${shortDate(d)}` : label)}</span></div>
        <div class="card orders">${rows}</div>`;
    }).join('')}
    <p class="small muted" style="text-align:center;margin-top:20px">Orders from the last 30 days.</p>`;
}

/* ================= menu ================= */
function viewMenu() {
  const s = store.settings;
  const meal = ui.menuMeal;
  const q = ui.menuQ.trim().toLowerCase();
  const others = (s.family || []).filter(f => f !== currentMember() && f.en).map(f => f.en);
  const status = store.mode === 'cloud'
    ? `${ic('cloud_done', 'ok')}<span>Shared${others.length ? ` with ${esc(others.join(', '))}` : ''} · Synced</span>`
    : `${ic('smartphone')}<span>Saved on this phone</span>`;

  view.innerHTML = `
    <header class="top">
      <div><h1>Menu</h1><div class="subtitle">${status}</div></div>
      ${avatarHtml()}
    </header>
    <div class="seg" style="margin-top:20px">
      ${['breakfast', 'lunch', 'dinner'].map(m => `<button class="${m === meal ? 'on' : ''}" data-act="menu-meal" data-v="${m}">${MEAL_LABEL[m]}</button>`).join('')}
    </div>
    <div class="search" style="margin-top:12px">
      ${ic('search')}
      <input class="input" id="menu-q" type="search" placeholder="Search dishes" value="${esc(ui.menuQ)}" autocomplete="off" enterkeyhint="search">
    </div>
    <div id="menu-list"></div>
    <button class="fab" data-act="new-dish" aria-label="Add a dish">${ic('add')}</button>`;
  renderMenuList();
}

function renderMenuList() {
  const box = $('#menu-list');
  if (!box) return;
  const meal = ui.menuMeal;
  const q = ui.menuQ.trim().toLowerCase();
  const list = sortDishes(store.dishes.filter(d => (d.meals || []).includes(meal) && (!q || matchQ(d, q))));
  if (!list.length) {
    box.innerHTML = `<div class="card" style="margin-top:24px"><div class="empty">${ic(q ? 'search_off' : 'restaurant')}
      <div class="t">${q ? 'No matching dishes' : 'No dishes yet'}</div>
      <p>${q ? 'Try another name.' : `Add your family's ${MEAL_LABEL[meal].toLowerCase()} favourites.`}</p>
      <button class="btn btn-ghost" data-act="new-dish">${ic('add')}Add a dish</button></div></div>`;
    return;
  }
  const cats = [...new Set(list.map(d => d.cat))];
  box.innerHTML = cats.map(c => {
    const items = list.filter(d => d.cat === c);
    return `
      <div class="label"><span class="l">${esc(c)}</span><span class="r">${items.length} ${items.length === 1 ? 'dish' : 'dishes'}</span></div>
      <div class="card">
        ${items.map(d => `
          <div class="row mrow" data-act="open-dish" data-id="${esc(d.id)}" role="button" tabindex="0">
            <span class="dot ${d.veg === false ? 'nv' : ''}"></span>
            <div class="grow">
              <div class="en">${esc(d.en)}${hasRecipe(d) ? ic('menu_book') : ''}</div>
              ${d.hi ? `<div class="hiname">${esc(d.hi)}</div>` : ''}
            </div>
            <span class="meals">${(d.meals || []).map(m => MEAL_SHORT[m]).join(' · ')}</span>
            ${ic('chevron_right')}
          </div>`).join('')}
      </div>`;
  }).join('');
}

/* ================= dish sheet ================= */
function openSheet(html) {
  sheetRoot.innerHTML = `<div class="scrim" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  document.body.style.overflow = 'hidden';
}
function closeSheet() {
  if (!sheetRoot.innerHTML) return;
  sheetRoot.innerHTML = '';
  document.body.style.overflow = '';
}

function sheetTargetMeal(d) {
  return slotMeals(draft.slot).find(m => (d.meals || []).includes(m));
}

function openDishSheet(id) {
  const d = dishById(id);
  if (!d) return;
  const steps = (d.steps || []).filter(s => s.trim());
  const video = (d.video || '').trim();
  let host = '';
  try { host = new URL(video).hostname.replace(/^www\./, ''); } catch { host = video; }
  const target = sheetTargetMeal(d);
  const inMeal = target && validSel(target).includes(d.id);

  openSheet(`
    <div class="sheet-body">
      <div class="grab"></div>
      <h2>${esc(d.en)}</h2>
      ${d.hi ? `<div class="hiname">${esc(d.hi)}</div>` : ''}
      <div class="tags">
        <span class="tag"><span class="dot ${d.veg === false ? 'nv' : ''}"></span>${d.veg === false ? 'Non-veg' : 'Veg'}</span>
        <span class="tag">${esc(d.cat)}</span>
        ${(d.meals || []).map(m => `<span class="tag">${MEAL_LABEL[m]}</span>`).join('')}
      </div>

      ${steps.length ? `<div class="label">How to cook</div><ol class="steps-ol">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      ${video ? `<div class="label">Video</div>
        <a class="video" href="${esc(video)}" target="_blank" rel="noopener">
          <span class="thumb">${ic('play_arrow')}</span>
          <span class="grow"><div class="vt">How to make ${esc(d.en)}</div><div class="vu">${esc(host)}</div></span>
          ${ic('open_in_new')}
        </a>` : ''}
      ${(d.note || '').trim() ? `<div class="label">Note</div><div class="quote">${esc(d.note)}</div>` : ''}
      ${!steps.length && !video && !(d.note || '').trim() ? `<div class="hint" style="margin:20px 0 8px">${ic('menu_book')}<span>No recipe yet. Add steps or a video link so the cook can follow them.</span></div>` : ''}
      <div style="height:12px"></div>
    </div>
    <div class="sheet-foot">
      <a class="btn btn-ghost" href="#/dish/${encodeURIComponent(d.id)}">${ic('edit')}Edit</a>
      ${target
        ? `<button class="btn ${inMeal ? 'btn-ghost' : 'btn-primary'}" style="flex:1" data-act="sheet-toggle" data-id="${esc(d.id)}" data-meal="${target}">
            ${ic(inMeal ? 'remove_circle' : 'add_circle')}${inMeal ? `Remove from ${MEAL_LABEL[target].toLowerCase()}` : `Add to ${MEAL_LABEL[target].toLowerCase()}`}</button>`
        : `<button class="btn btn-ghost" style="flex:1" data-act="close-sheet">Close</button>`}
    </div>`);
}

/* ================= add / edit dish ================= */
function viewDishForm(r) {
  const isNew = r.id === 'new';
  const key = location.hash;
  if (formKey !== key || !form) {
    const existing = isNew ? null : dishById(decodeURIComponent(r.id || ''));
    if (!isNew && !existing) { go('#/menu'); return; }
    const meal = r.params.get('meal');
    form = existing
      ? JSON.parse(JSON.stringify(existing))
      : { id: '', en: '', hi: '', cat: 'Sabzi', veg: true, meals: meal ? [meal] : ['lunch', 'dinner'], steps: [], video: '', note: '', alwaysRecipe: false };
    if (meal === 'breakfast' && !existing) form.cat = 'Tiffin';
    if (!form.steps.length) form.steps = [''];
    formKey = key;
  }
  const f = form;
  const cats = [...new Set([...CATEGORIES, ...store.dishes.map(d => d.cat), f.cat].filter(Boolean))];

  view.innerHTML = `
    <div class="nav">
      <div class="side"><button class="nav-btn" data-act="form-cancel">Cancel</button></div>
      <h2>${isNew ? 'New dish' : 'Edit dish'}</h2>
      <div class="side end"><button class="nav-btn accent" data-act="form-save">Save</button></div>
    </div>

    <div class="label">Basics</div>
    <div class="form">
      <div class="f"><label for="f-en">Dish name (English)</label>
        <input class="input" id="f-en" data-f="en" value="${esc(f.en)}" placeholder="e.g. Sev Tamatar" autocomplete="off"></div>
      <div class="f"><label for="f-hi">Name in Hindi (for cook)</label>
        <input class="input hi" id="f-hi" data-f="hi" value="${esc(f.hi)}" placeholder="e.g. सेव टमाटर" autocomplete="off">
        <div class="help">Used in the WhatsApp message. If empty, the English name is sent.</div></div>
      <div class="f"><label for="f-cat">Category</label>
        <select class="input" id="f-cat" data-f="cat">${cats.map(c => `<option ${c === f.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div class="f"><span class="flabel">Type</span>
        <div class="seg">
          <button class="${f.veg !== false ? 'on' : ''}" data-act="form-veg" data-v="1"><span class="dot"></span>Veg</button>
          <button class="${f.veg === false ? 'on' : ''}" data-act="form-veg" data-v="0"><span class="dot nv"></span>Non-veg</button>
        </div></div>
    </div>

    <div class="label"><span class="l">Served for</span><span class="r">Pick all that apply</span></div>
    <div class="pills">
      ${['breakfast', 'lunch', 'dinner'].map(m => `<button class="pill ${f.meals.includes(m) ? 'on' : ''}" data-act="form-meal" data-v="${m}">${f.meals.includes(m) ? ic('check') : ''}${MEAL_LABEL[m]}</button>`).join('')}
    </div>

    <div class="label"><span class="l">How to cook</span><span class="r">Optional</span></div>
    <div class="form">
      <div id="steps"></div>
      <div class="center" style="margin-top:6px"><button class="link" data-act="step-add">${ic('add')}Add step</button></div>
      <div class="help" style="margin-top:2px">Tip: type steps in Hindi so the cook can read them easily.</div>
      <div class="f" style="margin-top:16px"><label for="f-video">Video link</label>
        <input class="input" id="f-video" data-f="video" type="url" inputmode="url" value="${esc(f.video)}" placeholder="YouTube or Instagram link" autocomplete="off"></div>
      <div class="f"><label for="f-note">Note for cook</label>
        <input class="input" id="f-note" data-f="note" value="${esc(f.note)}" placeholder="e.g. पतली ग्रेवी, कम तेल" autocomplete="off"></div>
    </div>

    <div class="card" style="margin-top:12px">
      <div class="row switch-row">
        <div class="grow"><div class="row-title">Always send recipe</div><div class="row-sub">Adds the steps to the message every time</div></div>
        <button class="switch" role="switch" aria-checked="${!!f.alwaysRecipe}" data-act="form-always" aria-label="Always send recipe"></button>
      </div>
    </div>

    <button class="btn btn-primary btn-block" style="margin-top:24px" data-act="form-save">${ic('check')}Save dish</button>
    ${!isNew ? `<button class="btn btn-danger btn-block" style="margin-top:10px" data-act="form-delete">${ic('delete')}Delete dish</button>` : ''}`;
  renderSteps();
}

function renderSteps() {
  const box = $('#steps');
  if (!box) return;
  const n = form.steps.length;
  box.innerHTML = form.steps.map((s, i) => `
    <div class="step-row">
      <span class="num">${i + 1}</span>
      <textarea class="input step-ta" rows="1" data-step="${i}" placeholder="${i === 0 ? 'e.g. तेल में जीरा डालें' : 'Next step'}">${esc(s)}</textarea>
      <button class="icon-btn" data-act="step-up" data-i="${i}" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>${ic('arrow_upward')}</button>
      <button class="icon-btn" data-act="step-del" data-i="${i}" aria-label="Remove step" ${n === 1 && !s ? 'disabled' : ''}>${ic('delete')}</button>
    </div>`).join('');
  box.querySelectorAll('.step-ta').forEach(autosize);
  document.fonts?.ready.then(() => box.querySelectorAll('.step-ta').forEach(autosize));
}
function autosize(ta) { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; }

async function saveForm() {
  const f = form;
  f.en = f.en.trim();
  f.hi = f.hi.trim();
  if (!f.en) { toast('Add the dish name', 'error'); $('#f-en')?.focus(); return; }
  if (!f.meals.length) { toast('Pick breakfast, lunch or dinner', 'error'); return; }
  const dupe = store.dishes.find(d => d.id !== f.id && d.en.toLowerCase() === f.en.toLowerCase());
  if (dupe) { toast(`${dupe.en} is already on the menu`, 'error'); return; }
  const dish = { ...f, steps: f.steps.map(s => s.trim()).filter(Boolean), video: f.video.trim(), note: f.note.trim() };
  if (!dish.id) dish.id = newDishId(dish.en);
  const wasNew = !f.id;
  store.upsertDish(dish);
  form = null; formKey = '';
  toast(wasNew ? 'Dish added' : 'Dish saved');
  if (history.length > 1) history.back(); else go('#/menu');
}

/* ================= settings ================= */
let settingsTimer;
function saveSettingsSoon(now = false) {
  clearTimeout(settingsTimer);
  settingsTimer = setTimeout(() => store.saveSettings(), now ? 0 : 600);
}

function viewSettings() {
  const s = store.settings;
  const local = store.mode === 'local';
  const meRaw = localStorage.getItem('gkk-me');
  view.innerHTML = `
    <header class="top"><div><h1>Settings</h1></div></header>

    <div class="label">Cook</div>
    <div class="form">
      <div class="f"><label for="s-cook">Name</label>
        <input class="input" id="s-cook" data-s="cookName" value="${esc(s.cookName)}" placeholder="e.g. Sunita" autocomplete="off">
        <div class="help">Shown on the send button.</div></div>
      <div class="f"><label for="s-cookhi">Name in Hindi (optional)</label>
        <input class="input hi" id="s-cookhi" data-s="cookNameHi" value="${esc(s.cookNameHi)}" placeholder="e.g. सुनीता जी" autocomplete="off">
        <div class="help">If filled, the message starts with “नमस्ते …,”.</div></div>
      <div class="f"><label for="s-phone">WhatsApp number</label>
        <div class="prefix"><span>+91</span><input class="input" id="s-phone" data-s="cookPhone" type="tel" inputmode="tel" value="${esc(s.cookPhone)}" placeholder="98765 43210" autocomplete="off"></div></div>
    </div>

    <div class="label"><span class="l">Family</span><button class="link" data-act="fam-add">${ic('add')}Add</button></div>
    <div class="card">
      ${(s.family || []).map((m, i) => `
        <div class="member">
          <div class="switch-row">
            <span class="avatar ${i ? 'grey' : ''}">${esc((m.en || '?')[0].toUpperCase())}</span>
            <div class="grow"><div class="row-title">${esc(m.en || 'New member')}${m.hi ? ` <span class="hi muted">/ ${esc(m.hi)}</span>` : ''}</div>
              ${local && meRaw === String(i) ? '<div class="row-sub">This phone</div>' : ''}</div>
            ${(s.family || []).length > 1 ? `<button class="icon-btn" data-act="fam-del" data-i="${i}" aria-label="Remove ${esc(m.en)}">${ic('close')}</button>` : ''}
          </div>
          <div class="grid">
            <input class="input" data-fam="${i}" data-k="en" value="${esc(m.en)}" placeholder="Name" aria-label="Name" autocomplete="off">
            <input class="input hi" data-fam="${i}" data-k="hi" value="${esc(m.hi)}" placeholder="हिंदी नाम" aria-label="Name in Hindi" autocomplete="off">
            ${!local ? `<input class="input full" data-fam="${i}" data-k="email" type="email" value="${esc(m.email)}" placeholder="Google email (for sign-in)" aria-label="Google email" autocomplete="off">` : ''}
          </div>
        </div>`).join('')}
    </div>
    <div class="help">These names are used in the “missing ingredients” line of the message.</div>

    ${local ? `
      <div class="label">This phone belongs to</div>
      <div class="pills">${(s.family || []).map((m, i) => `<button class="pill ${meRaw === String(i) ? 'on' : ''}" data-act="me" data-i="${i}">${esc(m.en || '—')}</button>`).join('')}</div>` : ''}

    <div class="label">Appearance</div>
    <div class="seg" role="radiogroup" aria-label="Appearance">
      ${[['system', 'contrast', 'System'], ['light', 'light_mode', 'Light'], ['dark', 'dark_mode', 'Dark']].map(([v, icon, label]) => `
        <button class="${themePref() === v ? 'on' : ''}" data-act="theme" data-v="${v}" role="radio" aria-checked="${themePref() === v}">${ic(icon)}${label}</button>`).join('')}
    </div>
    <div class="help">System follows your phone's light or dark setting.</div>

    <div class="label">Message</div>
    <div class="card">
      <div class="row switch-row">
        <div class="grow"><div class="row-title">Missing ingredients line</div><div class="row-sub">“…call ${esc(joinEn((s.family || []).map(f => f.en).filter(Boolean)))}, we'll order from Swiggy or Blinkit.”</div></div>
        <button class="switch" role="switch" aria-checked="${!!s.groceryLine}" data-act="set-toggle" data-k="groceryLine" aria-label="Missing ingredients line"></button>
      </div>
      <div class="row switch-row">
        <div class="grow"><div class="row-title">Pick the meal automatically</div><div class="row-sub">After 3 pm: Breakfast &amp; Lunch for tomorrow. Before 3 pm: Dinner for today.</div></div>
        <button class="switch" role="switch" aria-checked="${!!s.autoPick}" data-act="set-toggle" data-k="autoPick" aria-label="Pick the meal automatically"></button>
      </div>
    </div>

    ${notifCardHtml()}

    <div class="label">Menu &amp; data</div>
    <div class="card">
      <div class="row">${ic(local ? 'smartphone' : 'cloud_done')}
        <div class="grow"><div class="row-title">${local ? 'Saved on this phone' : 'Shared menu'}</div>
          <div class="row-sub">${local ? 'Turn on sharing with Firebase (see README).' : `Signed in as ${esc(store.user?.email || '')}`}</div></div></div>
      ${!isStandalone() ? `<button class="row" style="width:100%;text-align:left" data-act="${installPromptEvent ? 'install' : 'install-how'}">${ic('add_to_home_screen')}<span class="grow row-title">Add to Home Screen</span>${ic('chevron_right')}</button>` : ''}
      <button class="row" style="width:100%;text-align:left" data-act="reset-menu">${ic('restart_alt')}<span class="grow row-title">Reset menu to starter list</span></button>
    </div>

    ${!local ? `<button class="btn btn-danger btn-block" style="margin-top:28px" data-act="sign-out">${ic('logout')}Sign out</button>` : ''}
    <p class="small muted" style="text-align:center;margin-top:24px">Ghar Ka Khana</p>`;
}
const joinEn = names => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`);

/* ================= events ================= */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const { v, id, meal } = el.dataset;

  switch (act) {
    // plan
    case 'slot': draft.slot = v; saveDraft(); render(); break;
    case 'day': draft.day = v; saveDraft(); render(); break;
    case 'people':
      draft.people = Math.min(30, Math.max(1, draft.people + Number(v)));
      saveDraft();
      $('#people-n').textContent = draft.people;
      el.parentElement.querySelectorAll('button').forEach(b => { b.disabled = (b.dataset.v === '-1' && draft.people <= 1) || (b.dataset.v === '1' && draft.people >= 30); });
      renderSummary();
      break;
    case 'cat': ui.cat[meal] = v; renderSections(); break;
    case 'toggle': {
      const list = draft.sel[meal];
      const i = list.indexOf(id);
      if (i >= 0) list.splice(i, 1); else list.push(id);
      saveDraft();
      el.classList.toggle('on', i < 0);
      el.setAttribute('aria-checked', String(i < 0));
      renderSections();
      renderSummary();
      break;
    }
    case 'clear': draft.sel[meal] = []; saveDraft(); renderSections(); renderSummary(); break;
    case 'go-review': go('#/review'); break;

    // review
    case 'recipe': {
      const dish = dishById(id);
      draft.recipe[id] = !recipeOn(dish);
      saveDraft();
      render();
      break;
    }
    case 'sent': {
      const order = buildOrder();
      notifyOthers(draft.slot, order);
      store.recordSent(draft.slot, order);
      toast('Opening WhatsApp…');
      break;
    }
    case 'plan-for':
      draft.slot = el.dataset.slot;
      draft.day = el.dataset.day;
      saveDraft();
      if (parseRoute().name !== 'plan') go('#/plan');
      render();
      document.querySelector('.seg')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    case 'reorder': {
      const o = allOrders()[el.dataset.key];
      if (!o) break;
      draft.slot = slotOfKey(el.dataset.key);
      const lbl = dayLabel(o.date);
      if (lbl === 'Today' || lbl === 'Tomorrow') draft.day = lbl.toLowerCase();
      slotMeals(draft.slot).forEach(m => { draft.sel[m] = []; });
      (o.groups || []).forEach(g => { draft.sel[g.meal] = g.items.map(i => i.id).filter(dishById); });
      draft.people = o.people || draft.people;
      draft.note = o.note || '';
      saveDraft();
      go('#/plan');
      toast('Loaded into Plan');
      break;
    }
    case 'copy': if (await copyText(buildMessage())) toast('Message copied'); break;

    // sheet
    case 'open-dish': e.stopPropagation(); openDishSheet(id); break;
    case 'close-sheet': closeSheet(); break;
    case 'sheet-toggle': {
      const list = draft.sel[meal];
      const i = list.indexOf(id);
      if (i >= 0) list.splice(i, 1); else list.push(id);
      saveDraft();
      closeSheet();
      if (parseRoute().name === 'plan') { renderSections(); renderSummary(); }
      toast(i >= 0 ? `Removed from ${MEAL_LABEL[meal].toLowerCase()}` : `Added to ${MEAL_LABEL[meal].toLowerCase()}`);
      break;
    }

    // menu
    case 'menu-meal': ui.menuMeal = v; render(); break;
    case 'new-dish': go(`#/dish/new?meal=${ui.menuMeal}`); break;

    // dish form
    case 'form-veg': form.veg = v === '1'; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); break;
    case 'form-meal': {
      const i = form.meals.indexOf(v);
      if (i >= 0) form.meals.splice(i, 1); else form.meals.push(v);
      el.classList.toggle('on', i < 0);
      el.innerHTML = `${i < 0 ? ic('check') : ''}${MEAL_LABEL[v]}`;
      break;
    }
    case 'form-always': form.alwaysRecipe = !form.alwaysRecipe; el.setAttribute('aria-checked', String(form.alwaysRecipe)); break;
    case 'step-add':
      form.steps.push('');
      renderSteps();
      $(`[data-step="${form.steps.length - 1}"]`)?.focus();
      break;
    case 'step-del': form.steps.splice(+el.dataset.i, 1); if (!form.steps.length) form.steps = ['']; renderSteps(); break;
    case 'step-up': {
      const i = +el.dataset.i;
      [form.steps[i - 1], form.steps[i]] = [form.steps[i], form.steps[i - 1]];
      renderSteps();
      break;
    }
    case 'form-save': saveForm(); break;
    case 'form-cancel': form = null; formKey = ''; if (history.length > 1) history.back(); else go('#/menu'); break;
    case 'form-delete':
      if (!confirm(`Delete ${form.en || 'this dish'} from the menu?`)) return;
      Object.keys(draft.sel).forEach(m => { draft.sel[m] = draft.sel[m].filter(x => x !== form.id); });
      saveDraft();
      store.deleteDish(form.id);
      form = null; formKey = '';
      toast('Dish deleted');
      go('#/menu');
      break;

    // add to home screen
    case 'install':
      if (!installPromptEvent) { openInstallSheet(); break; }
      installPromptEvent.prompt();
      installPromptEvent.userChoice.finally(() => { installPromptEvent = null; render(); });
      break;
    case 'install-how': openInstallSheet(); break;
    case 'install-snooze':
      localStorage.setItem(INSTALL_SNOOZE_KEY, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
      document.querySelector('.install')?.remove();
      break;

    // theme
    case 'theme':
      if (v === 'system') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, v);
      applyTheme();
      el.parentElement.querySelectorAll('button').forEach(b => {
        b.classList.toggle('on', b === el);
        b.setAttribute('aria-checked', String(b === el));
      });
      break;

    // notifications
    case 'notif-toggle':
      if (notifState() === 'on') disableNotifications(); else enableNotifications();
      break;

    // settings
    case 'set-toggle': {
      const k = el.dataset.k;
      store.settings[k] = !store.settings[k];
      el.setAttribute('aria-checked', String(store.settings[k]));
      saveSettingsSoon(true);
      break;
    }
    case 'fam-add': store.settings.family.push({ en: '', hi: '', email: '' }); saveSettingsSoon(true); render(); break;
    case 'fam-del': {
      const i = +el.dataset.i;
      const m = store.settings.family[i];
      if (!confirm(`Remove ${m.en || 'this member'}?`)) return;
      store.settings.family.splice(i, 1);
      localStorage.removeItem('gkk-me');
      saveSettingsSoon(true);
      render();
      break;
    }
    case 'me': localStorage.setItem('gkk-me', el.dataset.i); render(); break;
    case 'reset-menu':
      if (!confirm('Replace the whole menu with the starter list? Dishes you added will be removed.')) return;
      store.resetMenu();
      toast('Menu reset');
      break;
    case 'sign-in':
      try { await store.signIn(); } catch (err) { toast('Sign-in failed. Try again.', 'error'); console.error(err); }
      break;
    case 'sign-out': await store.signOut(); store.error = null; go('#/plan'); render(); break;
    default: break;
  }
});

document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.dish, .mrow')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Escape') closeSheet();
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'plan-q') { ui.q = t.value; renderSections(); return; }
  if (t.id === 'menu-q') { ui.menuQ = t.value; renderMenuList(); return; }
  if (t.id === 'note') { draft.note = t.value; saveDraft(); return; }
  if (t.dataset.f && form) { form[t.dataset.f] = t.value; return; }
  if (t.dataset.step !== undefined && form) { form.steps[+t.dataset.step] = t.value.replace(/\n/g, ' '); autosize(t); return; }
  if (t.dataset.s) { store.settings[t.dataset.s] = t.value; saveSettingsSoon(); return; }
  if (t.dataset.fam !== undefined) { store.settings.family[+t.dataset.fam][t.dataset.k] = t.value.trim(); saveSettingsSoon(); }
});
// select fires 'change' on some browsers
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.f && form) form[t.dataset.f] = t.value;
  if (t.dataset.fam !== undefined) render(); // refresh names in headers
});

window.addEventListener('hashchange', render);

/* ================= boot ================= */
let autoPicked = false;
store.onChange(reason => {
  if (store.ready && !autoPicked) { autoPicked = true; applyAutoPick(); }
  const name = parseRoute().name;
  // Don't rebuild a page while someone is typing on it.
  if (reason === 'data' && (name === 'dish' || name === 'settings') && document.activeElement?.matches('input, textarea, select')) return;
  if (reason === 'data' && name === 'dish') return;
  render();
});

applyTheme();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(err => console.error('SW', err));

store.init().then(() => {
  if (store.ready && !autoPicked) { autoPicked = true; applyAutoPick(); }
  render();
});
