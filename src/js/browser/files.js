import { saveText, saveNumber, numberKey, SMALL_ONLY_KEY, LOCAL_MAX_CHARS } from './big-store.js';
import { parseAnyMap, parseAnyMapAsync, serializeAutosaveAsync, serializeV2 } from '../model/index.js';

export const AUTOSAVE_KEY = 'mind-mapper:autosave:v2';
export const AUTOSAVE_KEY_V1 = 'mind-mapper:autosave:v1';
// A saved copy that cannot be read is put here before anything writes over it.
export const UNREADABLE_KEY = 'mind-mapper:autosave:unreadable';
// 12 MiB admits a 100,000-topic map with cross links (about 9 MiB) while still bounding imports (from Codex, PR 24).
export const MAX_FILE_BYTES = 12 * 1024 * 1024;

// Safe download name from the map title: letters, digits, dash, underscore; never empty.
export function fileNameFor(title) {
  const base = String(title ?? '').normalize('NFKD').replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60);
  return `${base || 'mind-map'}.mindmap.json`;
}

// Turns file text into a document, or a plain-words error.
export function loadFromText(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, message: 'That file is empty.' };
  const result = parseAnyMap(text);
  if (!result.ok) return { ok: false, message: `That file is not a valid Mind Mapper map (${result.errors[0]?.message ?? 'unreadable'}).` };
  return { ok: true, document: result.document, model: result.model, sidecar: result.sidecar, converted: result.converted };
}

// Same as loadFromText; maps of 100 KB or more are checked in separate tasks.
export function loadFromTextAsync(text, yieldTask) {
  return (async () => {
  if (typeof text !== 'string' || text.length < 100000) return loadFromText(text);
  const result = await parseAnyMapAsync(text, yieldTask);
  if (!result.ok) return { ok: false, message: `That file is not a valid Mind Mapper map (${result.errors[0]?.message ?? 'unreadable'}).` };
  return { ok: true, document: result.document, model: result.model, sidecar: result.sidecar, converted: result.converted };
  })();
}

export function toFileText(model, trusted = false) {
  const result = serializeV2(model, trusted);
  return result.ok ? { ok: true, text: result.json } : { ok: false, message: 'This map cannot be saved: ' + result.errors[0].message };
}

// Same as writeAutosave for a big map: the text is built in slices (yieldTask is awaited between them).
export function writeAutosaveAsync(storage, model, yieldTask) {
  return (async () => {
    let text; try { text = await serializeAutosaveAsync(model, yieldTask); } catch { return false; }
    try { storage.setItem(AUTOSAVE_KEY, text); return true; } catch { return false; }
  })();
}

export function readAutosave(storage) {
  try { const text = storage.getItem(AUTOSAVE_KEY) ?? storage.getItem(AUTOSAVE_KEY_V1); return text ? loadFromText(text) : null; } catch { return null; }
}
// The current-version small copy only. The version 1 copy is older than anything in the large database, so it is read last.
export function readSmallAutosave(storage) {
  try { return storage.getItem(AUTOSAVE_KEY) === null ? null : readAutosave(storage); } catch { return null; }
}
export function keepUnreadable(storage, idb) {
  let text = null; try { text = storage.getItem(AUTOSAVE_KEY) ?? storage.getItem(AUTOSAVE_KEY_V1); storage.setItem(UNREADABLE_KEY, text); return; } catch { /* no room in the small box */ }
  if (idb && text) idb.put(text, UNREADABLE_KEY).catch(() => {});
}
export function writeAutosave(storage, model) {
  const out = toFileText(model, true); if (!out.ok) return false;
  try { storage.setItem(AUTOSAVE_KEY, out.text); return true; } catch { return false; }
}

// Writes the automatic copy to the small box and the large database. See big-store.js.
export function persistAutosave(storage, idb, model, leaving) {
  const out = toFileText(model, true); if (!out.ok) return { local: false, done: Promise.resolve(false) };
  return saveText(storage, idb, AUTOSAVE_KEY, out.text, leaving);
}
export function persistAutosaveAsync(storage, idb, model, yieldTask) {
  return (async () => {
    let text; try { text = await serializeAutosaveAsync(model, yieldTask); } catch (error) { if (error?.message === 'stale') throw error; return { local: false, done: Promise.resolve(false) }; }
    return saveText(storage, idb, AUTOSAVE_KEY, text);
  })();
}
// Compares the large database with the small copy already on screen. Answers with:
//   { found }  the map to show instead (null: keep what is shown);
//   { failed } the database could not be read, so nothing may be written until the person decides.
export function checkAutosave(storage, idb, yieldTask) {
  const item = (key) => { try { return storage?.getItem(key) ?? null; } catch { return null; } };
  return idb.read().then(async ({ text, tag }) => {
    const small = item(AUTOSAVE_KEY);
    if (!text) return { found: small === null ? readAutosave(storage) : null }; // the version 1 copy is read last
    if (text === small) { saveNumber(tag, text); return { found: null }; }
    // The higher number wins, and a numbered copy beats one without. With no number on either, the small copy wins, as before.
    const databaseNumber = saveNumber(tag, text), smallNumber = saveNumber(item(numberKey(AUTOSAVE_KEY)), small);
    // A small copy too big to stay (written as the page was left) is saved again, which moves it to the database.
    if (small !== null && databaseNumber <= smallNumber && readAutosave(storage)?.ok) return { found: null, move: small.length > LOCAL_MAX_CHARS };
    const found = await loadFromTextAsync(text, yieldTask);
    if (!found.ok) { idb.put(text, UNREADABLE_KEY).catch(() => {}); if (small !== null) return { found: null }; }
    return { found };
  }, () => (item(SMALL_ONLY_KEY) && item(AUTOSAVE_KEY) !== null ? { found: null } : { failed: true }));
}
