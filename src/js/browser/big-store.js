// Automatic copy of the open map. A small map goes to the browser's small storage box (instant to read back);
// every map also goes to the browser's large database (IndexedDB), which has room for maps of hundreds of thousands of topics.
// Rule that keeps the two honest: a small-box copy, when one exists, is always the latest.
export const LOCAL_MAX_CHARS = 2000000;
const DB_NAME = 'mind-mapper', STORE = 'kv', KEY = 'autosave';

function openDb(factory, onClosed) {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
    request.onsuccess = () => { request.result.onversionchange = () => { request.result.close(); onClosed(); }; resolve(request.result); }; // lets another tab or a reset delete the database
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('database blocked'));
  });
}

// Returns { get(), put(text) } or null when the browser has no database (or refuses it).
export function openBigStore(factory) {
  if (!factory) return null;
  let db = null;
  const ready = () => db ??= openDb(factory, () => { db = null; }).catch((error) => { db = null; throw error; });
  const run = (mode, make) => ready().then((handle) => new Promise((resolve, reject) => {
    const tx = handle.transaction(STORE, mode); const request = make(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error ?? new Error('aborted'));
  }));
  return { get: () => run('readonly', (store) => store.get(KEY)), put: (text, key = KEY) => run('readwrite', (store) => store.put(text, key)) };
}

// Writes text to both places. local: true when the small box took it now. done: resolves true when at least one place has it.
export function saveText(storage, idb, localKey, text) {
  let local = false, older = null;
  if (storage) {
    try { if (text.length <= LOCAL_MAX_CHARS) { storage.setItem(localKey, text); local = true; } } catch { local = false; }
    if (!local) { try { older = storage.getItem(localKey); storage.removeItem(localKey); } catch { /* nothing more to do */ } } // never leave an older small copy behind
  }
  const stored = idb ? idb.put(text).then(() => true, () => false) : Promise.resolve(false);
  return { local, done: stored.then((ok) => {
    // Neither place took it: the older small copy goes back, unless a newer one is there by now. An older map beats no map.
    if (!ok && !local && older !== null) { try { if (storage.getItem(localKey) === null) storage.setItem(localKey, older); } catch { /* nothing more to do */ } }
    return ok || local;
  }) };
}
