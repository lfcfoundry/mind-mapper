import assert from 'node:assert/strict';
import test from 'node:test';
import { newMapV2 } from '../src/js/model/v2.js';
import { fileNameFor, loadFromText, toFileText, readAutosave, writeAutosave, AUTOSAVE_KEY, MAX_FILE_BYTES } from '../src/js/browser/files.js';

const doc = () => newMapV2({ id: 'm', rootId: 'root', rootLabel: 'Root', title: 'Trip plan' });
const fakeStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('file names are safe and never empty', () => {
  assert.equal(fileNameFor('Trip plan'), 'Trip-plan.mindmap.json');
  assert.equal(fileNameFor('../../etc/passwd'), 'etcpasswd.mindmap.json');
  assert.equal(fileNameFor('日本語'), 'mind-map.mindmap.json');
  assert.equal(fileNameFor(undefined), 'mind-map.mindmap.json');
});
test('save then open round-trips the document', () => {
  const out = toFileText(doc()); assert.ok(out.ok);
  const back = loadFromText(out.text); assert.ok(back.ok);
  assert.deepEqual(back.model, doc());
});
test('bad files give plain-words errors', () => {
  for (const text of ['', '   ', 'not json', '{"format":"other"}']) {
    const r = loadFromText(text); assert.equal(r.ok, false); assert.match(r.message, /empty|not a valid/);
  }
});
test('file-size ceiling admits the 100k large-map fixture but remains bounded', () => {
  assert.equal(MAX_FILE_BYTES, 12 * 1024 * 1024);
  assert.ok(MAX_FILE_BYTES > 9_127_331, 'the deterministic 100k cross-link fixture fits');
});
test('autosave round-trips and tolerates missing or broken storage', () => {
  const s = fakeStorage(); assert.equal(readAutosave(s), null);
  assert.ok(writeAutosave(s, doc())); assert.deepEqual(readAutosave(s).model, doc());
  s.setItem(AUTOSAVE_KEY, 'garbage'); assert.equal(readAutosave(s).ok, false);
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(readAutosave(broken), null); assert.equal(writeAutosave(broken, doc()), false);
});
test('big maps go to the large database and the small box never holds a stale copy', async () => {
  const { saveText, LOCAL_MAX_CHARS } = await import('../src/js/browser/big-store.js');
  const s = fakeStorage(); const mem = { v: null }; const idb = { put: async (t) => { mem.v = t; }, get: async () => mem.v };
  let r = saveText(s, idb, 'k', 'small'); assert.equal(r.local, true); assert.equal(await r.done, true); assert.equal(s.getItem('k'), 'small'); assert.equal(mem.v, 'small');
  r = saveText(s, idb, 'k', 'x'.repeat(LOCAL_MAX_CHARS + 1)); assert.equal(r.local, false); assert.equal(await r.done, true); assert.equal(s.getItem('k'), null); assert.equal(mem.v.length, LOCAL_MAX_CHARS + 1);
  const refuse = { put: async () => { throw new Error('no'); } };
  r = saveText(s, refuse, 'k', 'x'.repeat(LOCAL_MAX_CHARS + 1)); assert.equal(await r.done, false);
  r = saveText(s, refuse, 'k', 'ok'); assert.equal(await r.done, true);
  const full = { getItem() { return null; }, setItem() { throw new Error('quota'); }, removeItem() {} };
  r = saveText(full, idb, 'k', 'y'); assert.equal(r.local, false); assert.equal(await r.done, true);
  assert.equal(await saveText(null, null, 'k', 'z').done, false);
});
