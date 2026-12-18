import assert from 'node:assert/strict';
import test from 'node:test';
import { createEditor } from '../src/js/browser/controller.js';
import { parseAnyMap, serializeV2, validateV2, fromV1, project, fold, newMapV2, toV1IfLossless } from '../src/js/model/v2.js';
import { validateDocument } from '../src/js/model/validate.js';

const v1 = () => ({ format: 'lfcfoundry.mindmap', schemaVersion: 1, document: { id: 'd', title: 'Trip', rootId: 'r',
  nodes: [{ id: 'r', parentId: null, order: 0, label: 'Plan' }, { id: 'a', parentId: 'r', order: 0, label: 'Flights' }, { id: 'b', parentId: 'r', order: 1, label: 'Hotel' }, { id: 'c', parentId: 'a', order: 0, label: 'Cheap' }],
  relationships: [{ id: 'x1', sourceId: 'c', targetId: 'b', direction: 'directed', label: 'supports' }, { id: 'x2', sourceId: 'a', targetId: 'b', direction: 'undirected', label: 'near' }, { id: 'contains-a', sourceId: 'r', targetId: 'c', direction: 'directed', label: 'causes' }] } });
const measure = (t) => t.length * 7;
const idf = (() => { let n = 0; return () => 'e' + ++n; })();

test('a version 1 file converts to version 2 without losing anything', () => {
  const r = parseAnyMap(JSON.stringify(v1())); assert.ok(r.ok, JSON.stringify(r.errors)); assert.equal(r.converted, true);
  const m = r.model.document;
  assert.equal(m.items.length, 4); assert.ok(m.items.every((i) => i.kind === 'idea'));
  assert.deepEqual(m.links.filter((l) => l.type === 'contains').map((l) => [l.from, l.to, l.order]), [['r', 'a', 0], ['r', 'b', 1], ['a', 'c', 0]]);
  assert.deepEqual(m.links.filter((l) => l.type !== 'contains').map((l) => [l.id, l.type, l.label, l.direction]), [['x1', 'supports', 'supports', 'directed'], ['x2', 'related', 'near', 'undirected'], ['contains-a', 'causes', 'causes', 'directed']]);
  // projection returns the exact version 1 tree and cross-links
  assert.deepEqual(r.document, v1());
  // home-link ids never collide with the existing "contains-a" id
  assert.equal(new Set([...m.items.map((i) => i.id), ...m.links.map((l) => l.id)]).size, m.items.length + m.links.length);
});
test('version 2 text round-trips byte for byte and old files can be written back when nothing is lost', () => {
  const a = parseAnyMap(JSON.stringify(v1())); const t1 = serializeV2(a.model).json;
  const b = parseAnyMap(t1); assert.equal(b.converted, false); assert.equal(serializeV2(b.model).json, t1);
  const back = toV1IfLossless(a.model); assert.ok(back.ok); assert.deepEqual(back.document, v1());
});
test('kinds, notes and statuses block the version 1 download and are kept in version 2', () => {
  const m = newMapV2({ rootId: 'r' }); m.document.items.push({ id: 'q', kind: 'question', text: 'Why?', note: 'n', status: 'open' }); m.document.links.push({ id: 'h', from: 'r', to: 'q', type: 'contains', order: 0 });
  assert.ok(validateV2(m).valid); assert.equal(toV1IfLossless(m).ok, false);
  const r = parseAnyMap(serializeV2(m).json); assert.deepEqual(r.model.document.items[1], { id: 'q', kind: 'question', text: 'Why?', note: 'n', status: 'open' });
});
test('version 2 validator fails loudly', () => {
  const base = () => structuredClone(parseAnyMap(JSON.stringify(v1())).model);
  const bad = (mut, code) => { const m = base(); mut(m.document); const r = validateV2(m); assert.equal(r.valid, false); if (code) assert.equal(r.errors[0].code, code); };
  bad((d) => { d.items[0].extra = 1; }, 'FIELD_UNKNOWN');
  bad((d) => { d.items[1].kind = 'thought'; }, 'ITEM_KIND_INVALID');
  bad((d) => { d.links[0].type = 'owns'; }, 'LINK_TYPE_INVALID');
  bad((d) => { d.links.push({ id: 'z', from: 'a', to: 'nope', type: 'related' }); }, 'LINK_END_MISSING');
  bad((d) => { d.links = d.links.filter((l) => l.to !== 'c' || l.type !== 'contains'); }, 'HOME_BRANCH_INVALID');
  bad((d) => { d.links.push({ id: 'z', from: 'b', to: 'c', type: 'contains', order: 1 }); }, 'HOME_BRANCH_INVALID');
  bad((d) => { d.links.push({ id: 'z', from: 'c', to: 'r', type: 'contains', order: 0 }); }, 'ROOT_HAS_PARENT');
  bad((d) => { d.links[0].order = 'x'; }, 'LINK_ORDER_INVALID');
  bad((d) => { d.links.find((l) => l.type === 'supports').order = 1; }, 'LINK_FIELD_NOT_ALLOWED');
  bad((d) => { d.links.find((l) => l.to === 'c' && l.type === 'contains').from = 'c'; });   // cycle / self
  assert.equal(parseAnyMap('{"format":"lfcfoundry.mindmap","schemaVersion":3}').ok, false);
  assert.equal(parseAnyMap('nope').errors[0].code, 'MALFORMED_JSON');
});
test('edits keep kinds, notes, statuses and link types by id; deleted items drop their links', () => {
  const m = parseAnyMap(JSON.stringify(v1())).model; m.document.items[1].kind = 'claim'; m.document.items[1].note = 'why'; m.document.items[2].status = 'checked';
  const r = parseAnyMap(serializeV2(m).json); const ed = createEditor(r.document, measure, idf, { trustCandidate: true }, r.sidecar);
  ed.select('r'); ed.addChild(); const newId = ed.selectedId;
  let out = ed.model; assert.ok(validateV2(out).valid);
  assert.equal(out.document.items.find((i) => i.id === 'a').kind, 'claim'); assert.equal(out.document.items.find((i) => i.id === 'a').note, 'why');
  assert.equal(out.document.items.find((i) => i.id === 'b').status, 'checked'); assert.equal(out.document.items.find((i) => i.id === newId).kind, 'idea');
  assert.equal(out.document.links.find((l) => l.id === 'x1').type, 'supports');
  ed.select('a'); ed.deleteSelected(); out = ed.model; assert.ok(validateV2(out).valid);
  assert.equal(out.document.items.some((i) => i.id === 'c'), false); assert.equal(out.document.links.some((l) => l.id === 'x1'), false);
});
test('random edits then undo all the way return the exact starting file (version 2)', () => {
  let seed = 12345; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let run = 0; run < 25; run++) {
    const r = parseAnyMap(JSON.stringify(v1())); const start = serializeV2(r.model).json;
    const ed = createEditor(r.document, measure, idf, { trustCandidate: true }, r.sidecar); let steps = 0;
    for (let i = 0; i < 30; i++) {
      const ids = Object.keys(ed.layout.nodesById); ed.select(ids[rnd(ids.length)]);
      const k = rnd(4);
      if (k === 0) ed.addChild(); else if (k === 1 && ed.selectedId !== ed.rootId) ed.deleteSelected(); else if (k === 2) { ed.beginEdit(); ed.commitEdit('t' + rnd(1000)); } else ed.addChild();
      const out = serializeV2(ed.model); assert.ok(out.ok, JSON.stringify(out.errors)); assert.ok(validateDocument(ed.document).valid);
    }
    while (ed.canUndo) ed.undo();
    assert.equal(serializeV2(ed.model).json, start);
  }
});

test('studio edits: kinds, links, notes, statuses and quotes save, validate and undo in one order', () => {
  const r = parseAnyMap(JSON.stringify(v1())); const start = serializeV2(r.model).json;
  const ed = createEditor(r.document, measure, idf, { trustCandidate: true }, r.sidecar);
  assert.ok(ed.setKind('a', 'claim').ok); assert.ok(ed.setKind('b', 'source').ok); assert.ok(ed.setKind('c', 'question').ok);
  assert.ok(ed.setNote('a', 'because').ok); assert.ok(ed.setStatus('a', 'open').ok);
  const q = ed.addQuote('b', 'Hotels fill up in May', 'p. 4'); assert.ok(q.ok);
  assert.equal(ed.addQuote('a', 'x').ok, false); assert.equal(ed.setKind('b', 'idea').ok, false); assert.equal(ed.setKind('a', 'thought').ok, false);
  const l = ed.addLink('b', 'a', 'contradicts'); assert.ok(l.ok, JSON.stringify(l));
  let out = ed.model; assert.ok(validateV2(out).valid, JSON.stringify(validateV2(out).errors));
  assert.equal(out.document.quotes[0].sourceId, 'b'); assert.equal(out.document.links.find((x) => x.id === l.id).type, 'contradicts');
  assert.equal(toV1IfLossless(out).ok, false);
  const text = serializeV2(out).json; const again = parseAnyMap(text); assert.ok(again.ok); assert.equal(serializeV2(again.model).json, text);
  assert.ok(ed.removeQuote(q.id).ok); assert.equal(ed.model.document.quotes, undefined);
  ed.undo(); assert.equal(ed.model.document.quotes.length, 1); ed.redo(); assert.equal(ed.model.document.quotes, undefined); ed.undo();
  ed.select('b'); ed.deleteSelected(); assert.equal(ed.model.document.quotes, undefined); ed.undo(); assert.equal(ed.model.document.quotes.length, 1);
  while (ed.canUndo) ed.undo();
  assert.equal(serializeV2(ed.model).json, start); assert.equal(ed.canUndo, false);
  while (ed.canRedo) ed.redo(); assert.ok(validateV2(ed.model).valid); assert.equal(ed.model.document.items.find((i) => i.id === 'a').kind, 'claim');
});
test('random studio edits then undo all the way return the exact starting file', () => {
  let seed = 777; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let run = 0; run < 25; run++) {
    const r = parseAnyMap(JSON.stringify(v1())); const start = serializeV2(r.model).json;
    const ed = createEditor(r.document, measure, idf, { trustCandidate: true }, r.sidecar);
    for (let i = 0; i < 40; i++) {
      const ids = Object.keys(ed.layout.nodesById), a = ids[rnd(ids.length)], b = ids[rnd(ids.length)]; ed.select(a);
      const k = rnd(9);
      if (k === 0) ed.addChild(); else if (k === 1 && a !== ed.rootId) ed.deleteSelected(); else if (k === 2) ed.setKind(a, ['idea', 'claim', 'question', 'source'][rnd(4)]);
      else if (k === 3) ed.setNote(a, rnd(2) ? 'n' + i : ''); else if (k === 4) ed.setStatus(a, rnd(2) ? 'st' : '');
      else if (k === 5 && a !== b) ed.addLink(a, b, ['related', 'supports', 'contradicts', 'causes'][rnd(4)]);
      else if (k === 6) ed.addQuote(a, 'q' + i, 'p' + i); else if (k === 7 && rnd(2)) ed.undo(); else if (k === 8) ed.redo();
      const v = validateV2(ed.model); assert.ok(v.valid, JSON.stringify(v.errors[0]));
    }
    while (ed.canUndo) ed.undo();
    assert.equal(serializeV2(ed.model).json, start);
  }
});
