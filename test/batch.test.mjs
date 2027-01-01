import test from 'node:test';
import assert from 'node:assert/strict';
import { createCommandHistory } from '../src/js/commands/history.js';
import { DOCUMENT_FORMAT, SCHEMA_VERSION } from '../src/js/model/schema.js';

// Many edits in one go must give what the same edits one at a time give: the same map, the same errors, the same Undo and Redo.
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function make(r, n) {
  const nodes = [{ id: 'n0', parentId: null, order: 0, label: 'Center' }], kids = {};
  for (let i = 1; i < n; i += 1) { const p = 'n' + Math.floor(r() * i); kids[p] = kids[p] ?? 0; nodes.push({ id: 'n' + i, parentId: p, order: kids[p]++, label: 'Topic ' + i }); }
  return { format: DOCUMENT_FORMAT, schemaVersion: SCHEMA_VERSION, document: { id: 'doc', title: 'Center', rootId: 'n0', nodes, relationships: [] } };
}
function commands(r, n, count, tag) {
  return Array.from({ length: count }, (_, i) => {
    const a = 'n' + Math.floor(r() * (n + 1)), b = 'n' + Math.floor(r() * n), k = r(); // now and then a topic that is not there
    if (k < 0.4) return { type: 'node.reparent', nodeId: a, parentId: b, ...(r() < 0.5 ? {} : { index: Math.floor(r() * 4) }) };
    if (k < 0.75) return { type: 'relationship.add', id: r() < 0.05 ? 'n1' : `link-${tag}-${i}`, sourceId: a, targetId: b, direction: r() < 0.7 ? 'undirected' : 'directed', label: [' related', ' ', 5, 'x'.repeat(201)][Math.floor(r() * 20)] ?? 'related' };
    if (k < 0.9) return { type: 'node.addChild', id: `new-${tag}-${i}`, parentId: b, label: 'New ' + i };
    if (k < 0.94) return { type: 'node.deleteSubtree', nodeId: a };
    return { type: 'relationship.remove', relationshipId: `link-${tag}-${Math.floor(r() * (i + 1))}` };
  });
}

test('a batch gives the same map, errors, Undo and Redo as one command at a time', () => {
  let failures = 0, changed = 0;
  for (let seed = 1; seed <= 150; seed += 1) {
    const r = rng(seed * 7919), n = 3 + Math.floor(r() * 30), doc = make(r, n), one = createCommandHistory(doc), many = createCommandHistory(doc);
    for (let round = 0; round < 3; round += 1) {
      const list = commands(r, n, 1 + Math.floor(r() * 15), seed + '-' + round), before = one.getDocument();
      const codes = list.map((c) => { const x = one.execute(c); return x.ok ? x.changed : x.error.code; });
      const batch = many.executeAll(list, { skipFailures: true }); assert.ok(batch.ok);
      assert.deepEqual(batch.results.map((x) => (x.ok ? x.changed : x.error.code)), codes);
      assert.deepEqual(many.getDocument(), one.getDocument()); assert.equal(batch.steps, codes.filter((c) => c === true).length);
      failures += codes.filter((c) => typeof c === 'string').length; changed += batch.steps;
      if (!batch.steps) continue;
      const after = one.getDocument();
      assert.ok(many.undo(batch.steps).ok); assert.deepEqual(many.getDocument(), before);
      assert.ok(many.redo(batch.steps).ok); assert.deepEqual(many.getDocument(), after);
      for (let i = 0; i < batch.steps; i += 1) { assert.ok(one.undo().ok); assert.ok(many.undo().ok); assert.deepEqual(many.getDocument(), one.getDocument()); } // step by step as well
      for (let i = 0; i < batch.steps; i += 1) { assert.ok(one.redo().ok); assert.ok(many.redo().ok); assert.deepEqual(many.getDocument(), one.getDocument()); }
    }
  }
  assert.ok(failures > 200 && changed > 1000, `${failures} refused, ${changed} done`);
});

test('a batch that is refused leaves the map, Undo and Redo as they were', () => {
  const h = createCommandHistory(make(rng(5), 6)); h.execute({ type: 'node.rename', nodeId: 'n1', label: 'A' }); h.execute({ type: 'node.rename', nodeId: 'n1', label: 'B' }); h.undo();
  const before = h.getDocument(), bad = h.executeAll([{ type: 'node.addChild', id: 'x', parentId: 'n0', label: 'X' }, { type: 'node.reparent', nodeId: 'n0', parentId: 'n1' }]);
  assert.equal(bad.error.code, 'ROOT_REPARENT_DISALLOWED'); assert.deepEqual(h.getDocument(), before); assert.ok(h.canRedo);
  assert.equal(h.executeAll([{ type: 'node.addChild', id: 'x', parentId: 'n0', label: '  ' }]).error.code, 'NODE_LABEL_EMPTY'); // the whole-map check still runs
  assert.equal(h.executeAll([{ type: 'node.rename', nodeId: 'n1', label: 'C' }]).error.code, 'BATCH_UNSUPPORTED');
  assert.deepEqual(h.getDocument(), before); assert.ok(h.redo().ok); assert.equal(h.getDocument().document.nodes[1].label, 'B');
});
