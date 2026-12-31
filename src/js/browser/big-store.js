// Automatic copy of the open map. A small map goes to the browser's small storage box (instant to read back);
// every map also goes to the browser's large database (IndexedDB), which has room for maps of hundreds of thousands of topics.
// Each copy carries a save number, so the newer one is known after a crash (the small box can reach the disk later
// than the database). The number is kept beside the copy, so the map text is the same as before.
export const LOCAL_MAX_CHARS = 2000000;
// The most the small box takes while the page is being left. Every app on this web address shares that box, so room stays free.
export const LEAVE_MAX_CHARS = 3500000;
const DB_NAME = 'mind-mapper', STORE = 'kv', KEY = 'autosave', NUMBER_KEY = 'autosave-number';
export const numberKey = (localKey) => localKey + ':number';
// Set while the database refuses saves: the small box is then known to hold the newest map.
export const SMALL_ONLY_KEY = 'mind-mapper:autosave:small-only';

let lastNumber = 0;
// The number of a stored copy, or 0 for none (saved by an older version, or written apart from its number).
export function saveNumber(tag, text) {
  const [number, length] = String(tag ?? '').split(':').map(Number);
  if (!number || length !== text?.length) return 0;
  lastNumber = Math.max(lastNumber, number);
  return number;
}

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
    const tx = handle.transaction(STORE, mode); const result = make(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(result()); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error ?? new Error('aborted'));
  }));
  return {
    read: () => run('readonly', (store) => { const text = store.get(KEY), tag = store.get(NUMBER_KEY); return () => ({ text: text.result, tag: tag.result }); }),
    put: (text, key = KEY, tag) => run('readwrite', (store) => { store.put(text, key); if (tag) store.put(tag, NUMBER_KEY); return () => {}; }),
  };
}

// Writes text to both places. local: true when the small box took it now. done: resolves true when at least one place has it.
// leaving: the page is going away, when a large database write does not finish. The small box then takes a text
// of up to LEAVE_MAX_CHARS; it is moved back out as soon as the database has it.
export function saveText(storage, idb, localKey, text, leaving = false) {
  let local = false, older = null, olderTag = null;
  lastNumber = Math.max(Date.now(), lastNumber + 1);
  const tag = `${lastNumber}:${text.length}`;
  if (storage) {
    try { if (text.length <= (leaving ? LEAVE_MAX_CHARS : LOCAL_MAX_CHARS)) { storage.setItem(localKey, text); local = true; storage.setItem(numberKey(localKey), tag); } } catch { /* without its number the copy still counts, as an older one */ }
    if (!local) { try { older = storage.getItem(localKey); olderTag = storage.getItem(numberKey(localKey)); storage.removeItem(localKey); } catch { /* nothing more to do */ } } // never leave an older small copy behind
  }
  const stored = idb ? idb.put(text, undefined, tag).then(() => true, () => false) : Promise.resolve(false);
  return { local, done: stored.then((ok) => {
    // Neither place took it: the older small copy goes back, unless a newer one is there by now. An older map beats no map.
    if (ok && local && text.length > LOCAL_MAX_CHARS) { try { if (storage.getItem(numberKey(localKey)) === tag) storage.removeItem(localKey); } catch { /* the next save clears it */ } }
    try { if (ok) storage?.removeItem(SMALL_ONLY_KEY); else storage?.setItem(SMALL_ONLY_KEY, '1'); } catch { /* only a hint */ }
    if (!ok && !local && older !== null) { try { if (storage.getItem(localKey) === null) { storage.setItem(localKey, older); if (olderTag) storage.setItem(numberKey(localKey), olderTag); } } catch { /* nothing more to do */ } }
    return ok || local;
  }) };
}
