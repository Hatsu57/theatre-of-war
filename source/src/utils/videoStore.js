// Battle films the user adds from their own computer, kept in this browser's IndexedDB so they
// survive reloads without being uploaded anywhere. Keyed by battle id.
const DB = 'theatre-of-war';
const STORE = 'films';

function open() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); resolve(out?.result ?? out); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

/** { blob, name, type, size, added } or null. */
export async function getFilm(id) {
  try { return (await tx('readonly', (s) => s.get(id))) || null; } catch { return null; }
}

export async function putFilm(id, file) {
  const rec = { blob: file, name: file.name, type: file.type, size: file.size, added: Date.now() };
  await tx('readwrite', (s) => s.put(rec, id));
  window.dispatchEvent(new CustomEvent('films-changed', { detail: id }));
  return rec;
}

export async function deleteFilm(id) {
  await tx('readwrite', (s) => s.delete(id));
  window.dispatchEvent(new CustomEvent('films-changed', { detail: id }));
}

export async function listFilms() {
  try { return await tx('readonly', (s) => s.getAllKeys()); } catch { return []; }
}
