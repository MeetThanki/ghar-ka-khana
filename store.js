// Menu + settings store. Local (this phone) by default; shared through Firebase when firebase-config.js is filled in.
import { SEED_DISHES, DEFAULT_SETTINGS } from './data.js?v=202611292128';
import { firebaseConfig } from './firebase-config.js?v=202611292128';

const LS_KEY = 'gkk-data-v1';
const clone = v => JSON.parse(JSON.stringify(v));
const listeners = new Set();

function normalize(data) {
  return {
    dishes: Array.isArray(data?.dishes) ? data.dishes : clone(SEED_DISHES),
    settings: { ...clone(DEFAULT_SETTINGS), ...(data?.settings || {}) },
    lastSent: data?.lastSent || {},
  };
}

export const store = {
  mode: firebaseConfig ? 'cloud' : 'local',
  dishes: [],
  settings: clone(DEFAULT_SETTINGS),
  lastSent: {}, // { morning|dinner: { date: 'Y-M-D' (the meal's day), by, at } }
  user: null,
  authKnown: false,
  ready: false,
  error: null,
  cloud: null,

  onChange(fn) { listeners.add(fn); },
  emit(reason) { listeners.forEach(fn => fn(reason)); },

  async init() {
    if (this.mode === 'local') {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(LS_KEY)); } catch { /* ignore */ }
      Object.assign(this, normalize(saved));
      this.ready = true;
      this.authKnown = true;
      return;
    }
    try {
      const { startCloud } = await import('./cloud.js?v=202611292128');
      this.cloud = startCloud(firebaseConfig, {
        onAuth: user => {
          this.user = user;
          this.authKnown = true;
          this.error = null;
          if (!user) this.ready = false;
          this.emit('auth');
        },
        onData: data => {
          if (!data) {
            // First sign-in ever: create the shared menu from the starter list.
            Object.assign(this, normalize(null));
            this.persist('dishes', 'settings');
          } else {
            Object.assign(this, normalize(data));
          }
          this.ready = true;
          this.emit('data');
        },
        onError: err => {
          this.error = err.code === 'permission-denied' ? 'not-allowed' : (err.message || String(err));
          this.emit('error');
        },
      });
    } catch (e) {
      this.error = 'Could not load sync. Check your internet connection.';
      this.authKnown = true;
      this.emit('error');
    }
  },

  persist(...keys) {
    if (this.mode === 'local') {
      localStorage.setItem(LS_KEY, JSON.stringify({ dishes: this.dishes, settings: this.settings, lastSent: this.lastSent }));
      return Promise.resolve();
    }
    const patch = {};
    keys.forEach(k => { patch[k] = clone(this[k]); });
    return this.cloud.write(patch).catch(err => {
      this.error = err.code === 'permission-denied' ? 'not-allowed' : err.message;
      this.emit('error');
    });
  },

  upsertDish(d) {
    const i = this.dishes.findIndex(x => x.id === d.id);
    if (i >= 0) this.dishes[i] = d; else this.dishes.push(d);
    this.emit('local');
    return this.persist('dishes');
  },

  deleteDish(id) {
    this.dishes = this.dishes.filter(d => d.id !== id);
    this.emit('local');
    return this.persist('dishes');
  },

  saveSettings() { return this.persist('settings'); },

  // Remember the order that went to the cook, so reminders can be skipped and the other brother can see it.
  // order: { date, day, by, people, note, message, groups: [{ meal, items: [{ id, en, hi }] }] }
  recordSent(slot, order) {
    this.lastSent = { ...this.lastSent, [slot]: { ...order, email: this.user?.email || '', at: new Date().toISOString() } };
    this.emit('local');
    return this.persist('lastSent');
  },

  idToken() { return this.cloud ? this.cloud.idToken() : Promise.resolve(null); },

  resetMenu() {
    this.dishes = clone(SEED_DISHES);
    this.emit('local');
    return this.persist('dishes');
  },

  savePush(deviceId, data) { return this.cloud.savePush(deviceId, data); },

  signIn() { return this.cloud.signIn(); },
  signOut() { return this.cloud.signOut(); },
};
