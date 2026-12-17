// "My maps": pictures of maps kept on this phone only (IndexedDB).
// They are never uploaded, never part of the website and not in export codes.
// Stored record: { id, place: 'makkah'|'madinah'|'other', title, bytes, type, w, h, addedAt }
// The picture is stored as raw bytes (ArrayBuffer), not a Blob: Safari cannot
// store Blobs in IndexedDB in some modes. Records returned here carry .blob.

const DB_NAME = 'umrah-companion-maps';
const STORE = 'maps';
export const PLACES = ['makkah', 'madinah', 'other'];
const MAX_SIDE = 2400;   // long edge after resizing: enough to zoom into gate numbers
const QUALITY = 0.85;

function open() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) { reject(new Error('this browser cannot store pictures')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('could not open picture storage'));
  });
}

async function run(mode, fn) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const st = tx.objectStore(STORE);
      let out;
      const r = fn(st);
      if (r) r.onsuccess = () => { out = r.result; };
      tx.oncomplete = () => resolve(out);
      tx.onerror = () => reject(tx.error || new Error('picture storage error'));
      tx.onabort = () => reject(tx.error || new Error('picture storage full or unavailable'));
    });
  } finally { db.close(); }
}

function withBlob(m) {
  if (!m || !(m.bytes instanceof ArrayBuffer) || !PLACES.includes(m.place)) return null;
  return { ...m, blob: new Blob([m.bytes], { type: m.type || 'image/jpeg' }) };
}

export async function listMaps() {
  const all = (await run('readonly', (st) => st.getAll())) || [];
  return all.map(withBlob).filter(Boolean).sort((a, b) => a.addedAt.localeCompare(b.addedAt));
}

export async function getMap(id) { return withBlob(await run('readonly', (st) => st.get(id))); }
async function getRaw(id) { return run('readonly', (st) => st.get(id)); }

// Shrinks a camera photo so several maps fit on the phone, keeping it sharp
// enough to read gate numbers when zoomed in.
export async function prepareImage(file) {
  if (!file || !/^image\//.test(file.type || 'image/')) throw new Error('not a picture');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('the picture could not be read'));
      i.src = url;
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    if (!blob) throw new Error('the picture could not be converted');
    return { blob, w, h };
  } finally { URL.revokeObjectURL(url); }
}

export async function addMap({ place, title = '', blob, w, h }) {
  if (!PLACES.includes(place)) throw new Error('unknown place');
  const bytes = await blob.arrayBuffer();
  const rec = { id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, place, title: String(title).slice(0, 200), bytes, type: blob.type || 'image/jpeg', w, h, addedAt: new Date().toISOString() };
  await run('readwrite', (st) => st.put(rec));
  // Read back: only report success if the picture is really stored.
  const back = await getRaw(rec.id);
  if (!back || !(back.bytes instanceof ArrayBuffer) || back.bytes.byteLength !== bytes.byteLength) throw new Error('the picture was not saved');
  return withBlob(rec);
}

export async function updateMap(id, changes) {
  const rec = await getRaw(id);
  if (!rec) throw new Error('picture not found');
  if (changes.title !== undefined) rec.title = String(changes.title).slice(0, 200);
  if (changes.place !== undefined && PLACES.includes(changes.place)) rec.place = changes.place;
  await run('readwrite', (st) => st.put(rec));
  return withBlob(rec);
}

export function deleteMap(id) { return run('readwrite', (st) => st.delete(id)); }

export function deleteAllMaps() {
  return new Promise((resolve) => {
    if (!('indexedDB' in globalThis)) { resolve(); return; }
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}
