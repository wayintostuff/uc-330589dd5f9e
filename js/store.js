// Namespaced, versioned localStorage persistence with validation.
// Four separate records: progress, duas, itinerary, settings.
import { newCounter, isValidCounter } from './counter.js';

export const PREFIX = 'umrah-companion';
export const DATA_VERSION = 1;
export const NAMESPACES = ['progress', 'duas', 'itinerary', 'settings'];

export function keyFor(ns) { return `${PREFIX}.v${DATA_VERSION}.${ns}`; }

// ---------- defaults ----------
export function defaultProgress() {
  return {
    umrah: {
      status: 'not_started',   // 'not_started' | 'active' | 'complete'
      stepsDone: {},           // stepId -> ISO time the user marked it done
      currentStep: null,       // stepId the user is on (explicitly chosen)
      tawaf: newCounter('tawaf'),
      sai: newCounter('sai'),
      completedAt: null,
    },
    voluntary: newCounter('voluntary'),
    view: { route: 'home' },
  };
}
export function defaultSettings() {
  return { gender: 'm', arabicScale: 1.25, theme: 'system', keepAwake: false, lang: 'en' };
}
export function defaultDuas() { return { lists: {}, notes: {} }; }

// ---------- validators (return a clean copy or throw) ----------
const isStr = (v) => typeof v === 'string';
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const MAX_TEXT = 2000;

function fail(msg) { const e = new Error(msg); e.validation = true; throw e; }

export function validateProgress(p) {
  if (!isObj(p) || !isObj(p.umrah) || !isObj(p.view)) fail('progress: bad shape');
  const u = p.umrah;
  if (!['not_started', 'active', 'complete'].includes(u.status)) fail('progress: bad umrah status');
  if (!isObj(u.stepsDone)) fail('progress: stepsDone');
  for (const [k, v] of Object.entries(u.stepsDone)) if (!isStr(k) || !isStr(v)) fail('progress: stepsDone entry');
  if (u.currentStep !== null && !isStr(u.currentStep)) fail('progress: currentStep');
  if (!isValidCounter(u.tawaf) || u.tawaf.kind !== 'tawaf') fail('progress: invalid tawaf counter');
  if (!isValidCounter(u.sai) || u.sai.kind !== 'sai') fail('progress: invalid sai counter');
  if (!isValidCounter(p.voluntary) || p.voluntary.kind !== 'voluntary') fail('progress: invalid voluntary counter');
  if (!isStr(p.view.route) || p.view.route.length > 200) fail('progress: view.route');
  return structuredClone(p);
}

export function validateSettings(s) {
  if (!isObj(s)) fail('settings: bad shape');
  if (!['m', 'f'].includes(s.gender)) fail('settings: gender');
  if (typeof s.arabicScale !== 'number' || !(s.arabicScale >= 0.8 && s.arabicScale <= 2.5)) fail('settings: arabicScale');
  if (!['system', 'light', 'dark'].includes(s.theme)) fail('settings: theme');
  if (typeof s.keepAwake !== 'boolean') fail('settings: keepAwake');
  // lang was added later: settings saved before it existed are read as English.
  if (s.lang !== undefined && !['en', 'ar'].includes(s.lang)) fail('settings: lang');
  return { gender: s.gender, arabicScale: s.arabicScale, theme: s.theme, keepAwake: s.keepAwake, lang: s.lang || 'en' };
}

export function validateDuas(d, schemaLists) {
  if (!isObj(d) || !isObj(d.lists) || !isObj(d.notes)) fail('duas: bad shape');
  const known = schemaLists ? new Map(schemaLists.map((l) => [l.id, l.fields])) : null;
  const lists = {};
  for (const [id, entries] of Object.entries(d.lists)) {
    if (!/^[a-z0-9_]{1,40}$/.test(id)) fail(`duas: list id ${id}`);
    if (known && !known.has(id)) fail(`duas: unknown list ${id}`);
    if (!Array.isArray(entries) || entries.length > 500) fail(`duas: list ${id} entries`);
    lists[id] = entries.map((e) => {
      if (!isObj(e) || !isStr(e.id) || e.id.length > 64 || !isObj(e.values)) fail(`duas: entry in ${id}`);
      const values = {};
      for (const [f, v] of Object.entries(e.values)) {
        if (!isStr(v) || v.length > MAX_TEXT) fail(`duas: value in ${id}`);
        if (known && !known.get(id).includes(f)) fail(`duas: unknown field ${f} in ${id}`);
        values[f] = v;
      }
      return { id: e.id, values };
    });
  }
  const notes = {};
  for (const [k, arr] of Object.entries(d.notes)) {
    if (!/^[a-z0-9_-]{1,60}$/.test(k) || !Array.isArray(arr) || arr.length > 20) fail('duas: notes');
    notes[k] = arr.map((v) => { if (!isStr(v) || v.length > MAX_TEXT) fail('duas: note value'); return v; });
  }
  const out = { lists, notes };
  if (d.quran !== undefined) {
    if (!Array.isArray(d.quran) || d.quran.length > 100) fail('duas: quran');
    const seen = new Set();
    out.quran = d.quran.filter((id) => {
      if (typeof id !== 'string' || !/^D\d{1,3}$/.test(id)) fail('duas: quran id');
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }
  return out;
}

export const ITINERARY_SCHEMA = 'umrah-itinerary-v1';
export function validateItinerary(it) {
  if (!isObj(it) || it.schema !== ITINERARY_SCHEMA) fail(`itinerary: schema must be ${ITINERARY_SCHEMA}`);
  const out = { schema: ITINERARY_SCHEMA };
  for (const k of ['title_en', 'title_ar', 'source', 'note', 'meeting_points_note']) {
    if (it[k] !== undefined) { if (!isStr(it[k]) || it[k].length > MAX_TEXT) fail(`itinerary: ${k}`); out[k] = it[k]; }
  }
  if (!Array.isArray(it.bookings) || it.bookings.length > 100) fail('itinerary: bookings must be an array');
  out.bookings = it.bookings.map((b) => {
    if (!isObj(b) || !isStr(b.label) || !isStr(b.value) || b.label.length > 200 || b.value.length > MAX_TEXT) fail('itinerary: booking entry');
    return { label: b.label, value: b.value };
  });
  if (!Array.isArray(it.days) || it.days.length > 60) fail('itinerary: days must be an array');
  out.days = it.days.map((d) => {
    if (!isObj(d) || !isStr(d.day) || (d.city !== undefined && !isStr(d.city)) || !Array.isArray(d.items)) fail('itinerary: day entry');
    return {
      day: d.day, city: d.city || '',
      items: d.items.map((x) => {
        if (!Array.isArray(x) || x.length !== 2 || !isStr(x[0]) || !isStr(x[1]) || x[0].length > 100 || x[1].length > MAX_TEXT) fail('itinerary: day item');
        return [x[0], x[1]];
      }),
    };
  });
  return out;
}

// ---------- store ----------
// storage: a Storage-like object (localStorage in the app, a Map shim in tests).
export class Store {
  constructor(storage, { schemaLists = null, onSaveError = () => {}, onSaveOk = () => {} } = {}) {
    this.storage = storage;
    this.schemaLists = schemaLists;
    this.onSaveError = onSaveError;
    this.onSaveOk = onSaveOk;
    this.problems = [];      // load-time problems (corrupt or incompatible records)
    this.saveFailed = false;
  }

  validator(ns) {
    return {
      progress: validateProgress,
      settings: validateSettings,
      duas: (d) => validateDuas(d, this.schemaLists),
      itinerary: validateItinerary,
    }[ns];
  }

  defaults(ns) {
    return { progress: defaultProgress(), settings: defaultSettings(), duas: defaultDuas(), itinerary: null }[ns];
  }

  // Load one namespace. Invalid data is kept aside (never silently deleted)
  // and defaults are returned.
  load(ns) {
    let raw;
    try { raw = this.storage.getItem(keyFor(ns)); } catch (e) {
      this.problems.push({ ns, problem: 'storage unavailable' });
      return this.defaults(ns);
    }
    if (raw === null || raw === undefined) return this.defaults(ns);
    try {
      const env = JSON.parse(raw);
      if (!isObj(env) || env.schema !== `${PREFIX}/${ns}`) fail('wrong envelope');
      if (env.v !== DATA_VERSION) fail(`unsupported version ${env.v}`);
      if (ns === 'itinerary' && env.data === null) return null;
      return this.validator(ns)(env.data);
    } catch (e) {
      const backupKey = `${keyFor(ns)}.corrupt`;
      try { this.storage.setItem(backupKey, raw); } catch (_) { /* ignore */ }
      this.problems.push({ ns, problem: e.message, backupKey });
      return this.defaults(ns);
    }
  }

  // Save immediately. Verifies by reading back. Returns true only on success.
  save(ns, data) {
    let clean;
    try { clean = data === null && ns === 'itinerary' ? null : this.validator(ns)(data); } catch (e) {
      this.saveFailed = true;
      this.onSaveError(ns, e);
      return false;
    }
    const raw = JSON.stringify({ schema: `${PREFIX}/${ns}`, v: DATA_VERSION, savedAt: new Date().toISOString(), data: clean });
    try {
      this.storage.setItem(keyFor(ns), raw);
      if (this.storage.getItem(keyFor(ns)) !== raw) throw new Error('read-back mismatch');
    } catch (e) {
      this.saveFailed = true;
      this.onSaveError(ns, e);
      return false;
    }
    this.saveFailed = false;
    this.onSaveOk(ns);
    return true;
  }

  remove(ns) {
    try { this.storage.removeItem(keyFor(ns)); return true; } catch (e) { this.onSaveError(ns, e); return false; }
  }

  // Delete everything this app stores (and only this app's keys).
  removeAll() {
    const keys = [];
    try {
      for (let i = 0; i < this.storage.length; i++) {
        const k = this.storage.key(i);
        if (k && k.startsWith(`${PREFIX}.`)) keys.push(k);
      }
      keys.forEach((k) => this.storage.removeItem(k));
      return true;
    } catch (e) { this.onSaveError('all', e); return false; }
  }
}
