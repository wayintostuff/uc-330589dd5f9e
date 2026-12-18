// Export / import codes: versioned UTF-8 JSON, base64-encoded.
// Base64 is NOT encryption: anyone with the code can read it.
import { validateProgress, validateSettings, validateDuas, validateItinerary, ITINERARY_SCHEMA } from './store.js';

export const EXPORT_SCHEMA = 'umrah-companion-export';
export const EXPORT_VERSION = 1;
export const CODE_PREFIX = 'UMRAH1:';
export const CATEGORIES = ['duas', 'itinerary', 'settings', 'progress'];
export const DEFAULT_EXPORT = ['duas', 'itinerary'];
const MAX_CODE = 2_000_000;

export function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function base64ToUtf8(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

// data: { duas, itinerary, settings, progress } — only selected categories included.
export function encodeExport(data, categories, now = new Date().toISOString()) {
  const payload = { schema: EXPORT_SCHEMA, v: EXPORT_VERSION, exportedAt: now, categories: {} };
  for (const c of categories) {
    if (!CATEGORIES.includes(c)) throw new Error(`unknown category ${c}`);
    if (c === 'itinerary' && !data.itinerary) continue;
    payload.categories[c] = data[c];
  }
  return CODE_PREFIX + utf8ToBase64(JSON.stringify(payload));
}

// Decode and validate. Returns { categories: {name: cleanData}, exportedAt, kind }.
// Accepts: an export code (with or without prefix), raw export JSON,
// or a raw umrah-itinerary-v1 JSON (treated as an itinerary-only import).
// Throws Error with a user-readable message on any problem.
export function decodeImport(input, schemaLists = null) {
  if (typeof input !== 'string') throw new Error('Nothing to import.');
  let text = input.trim();
  if (!text) throw new Error('Nothing to import.');
  if (text.length > MAX_CODE) throw new Error('The code is too large.');

  let obj;
  if (text.startsWith('{')) {
    try { obj = JSON.parse(text); } catch { throw new Error('This is not valid JSON.'); }
  } else {
    if (text.startsWith(CODE_PREFIX)) text = text.slice(CODE_PREFIX.length);
    text = text.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text) || text.length % 4 !== 0) throw new Error('This is not a valid export code (bad characters or length).');
    let json;
    try { json = base64ToUtf8(text); } catch { throw new Error('This code could not be decoded as UTF-8 text.'); }
    try { obj = JSON.parse(json); } catch { throw new Error('This code does not contain valid data.'); }
  }

  if (obj && obj.schema === ITINERARY_SCHEMA) {
    return { kind: 'itinerary-file', exportedAt: null, categories: { itinerary: wrap(() => validateItinerary(obj), 'itinerary') } };
  }
  if (!obj || obj.schema !== EXPORT_SCHEMA) throw new Error('This is not an Umrah companion export.');
  if (obj.v !== EXPORT_VERSION) throw new Error(`Unsupported export version ${obj.v}.`);
  if (!obj.categories || typeof obj.categories !== 'object' || Array.isArray(obj.categories)) throw new Error('The export has no categories.');

  const out = {};
  for (const [c, v] of Object.entries(obj.categories)) {
    if (!CATEGORIES.includes(c)) throw new Error(`Unknown category "${c}".`);
    out[c] = wrap(() => ({
      duas: () => validateDuas(v, schemaLists),
      itinerary: () => validateItinerary(v),
      settings: () => validateSettings(v),
      progress: () => validateProgress(v),
    })[c](), c);
  }
  if (!Object.keys(out).length) throw new Error('The export is empty.');
  return { kind: 'export', exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : null, categories: out };
}

function wrap(fn, c) {
  try { return fn(); } catch (e) { throw new Error(`Invalid ${c} data: ${e.message}`); }
}

// Human summary for the preview screen.
export function summarise(category, data) {
  if (category === 'duas') {
    const lists = Object.entries(data.lists).filter(([, e]) => e.length);
    const n = lists.reduce((a, [, e]) => a + e.length, 0);
    const notes = Object.values(data.notes).reduce((a, x) => a + x.filter(Boolean).length, 0);
    const q = Array.isArray(data.quran) ? data.quran.length : 0;
    return `${n} entr${n === 1 ? 'y' : 'ies'} in ${lists.length} list(s)${notes ? `, ${notes} note(s)` : ''}${q ? `, ${q} saved Quranic dua(s)` : ''}`;
  }
  if (category === 'itinerary') return `${data.bookings.length} booking(s), ${data.days.length} day(s)`;
  if (category === 'settings') return `${data.gender === 'f' ? 'Female' : 'Male'}, Arabic size ${Math.round(data.arabicScale * 100)}%, theme ${data.theme}, ${data.lang === 'ar' ? 'العربية' : 'English'}`;
  if (category === 'progress') {
    const u = data.umrah;
    return `Umrah ${u.status.replace('_', ' ')}, tawaf ${u.tawaf.completed}/7, sa'i ${u.sai.completed}/7, extra tawaf ${data.voluntary.completed}/7`;
  }
  return '';
}
