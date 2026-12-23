import assert from 'node:assert/strict';
import test from 'node:test';
import { dropTarget, keyboardMove } from '../src/js/browser/drag.js';
import { createEditor } from '../src/js/browser/controller.js';
import { parseAnyMap } from '../src/js/model/v2.js';

const map = () => ({ format: 'lfcfoundry.mindmap', schemaVersion: 1, document: { id: 'd', title: 'T', rootId: 'r', nodes: [
  { id: 'r', parentId: null, order: 0, label: 'Root' }, { id: 'a', parentId: 'r', order: 0, label: 'A' }, { id: 'b', parentId: 'r', order: 1, label: 'B' },
  { id: 'c', parentId: 'r', order: 2, label: 'C' }, { id: 'a1', parentId: 'a', order: 0, label: 'A1' }], relationships: [] } });
const make = () => { const r = parseAnyMap(JSON.stringify(map())); let n = 0; return createEditor(r.document, (t) => t.length * 7, () => 'e' + ++n, { trustCandidate: true }, r.sidecar); };
const box = (x, y) => ({ x, y, width: 100, height: 40 });
const layout = { nodesById: { r: box(0, 100), a: box(200, 0), b: box(200, 100), c: box(200, 200), a1: box(400, 0) } };
const nodes = map().document.nodes;

test('anywhere on a topic drops as its last child; the gap beside it drops before or after', () => {
  const mid = dropTarget(layout, nodes, 'c', { x: 250, y: 120 });
  assert.deepEqual([mid.kind, mid.parentId, mid.index], ['child', 'b', 0]);
  assert.equal(dropTarget(layout, nodes, 'c', { x: 250, y: 103 }).kind, 'child');
  const top = dropTarget(layout, nodes, 'c', { x: 250, y: 94 });
  assert.deepEqual([top.kind, top.parentId, top.index], ['before', 'r', 1]);
  const bottom = dropTarget(layout, nodes, 'c', { x: 250, y: 146 });
  assert.equal(bottom.kind, 'after'); assert.equal(bottom.index, 2);
  assert.ok(bottom.line.y1 > 140);
});
test('cannot drop on itself, on its own branch, or move the center topic', () => {
  assert.equal(dropTarget(layout, nodes, 'a', { x: 250, y: 20 }), null);
  assert.equal(dropTarget(layout, nodes, 'a', { x: 450, y: 20 }), null);
  assert.equal(dropTarget(layout, nodes, 'r', { x: 250, y: 120 }), null);
  assert.equal(dropTarget(layout, nodes, 'a', { x: 900, y: 900 }), null);
});
test('dropping where it already is is a no-op', () => {
  assert.equal(dropTarget(layout, nodes, 'b', { x: 250, y: 46 }).noop, true); // just below A is where B already is
  assert.equal(dropTarget(layout, nodes, 'b', { x: 250, y: 246 }).noop, false);
  assert.equal(dropTarget(layout, nodes, 'b', { x: 50, y: 120 }).noop, true); // onto the parent it already has
});
test('moveTopic is one Undo step and Undo restores the old place', () => {
  const e = make();
  const before = JSON.stringify(e.document.document.nodes);
  assert.ok(e.moveTopic('c', 'a', 0).ok);
  const moved = e.document.document.nodes.find((n) => n.id === 'c');
  assert.equal(moved.parentId, 'a'); assert.equal(moved.order, 0);
  assert.equal(e.selectedId, 'c');
  e.undo();
  assert.equal(JSON.stringify(e.document.document.nodes), before);
  e.redo(); assert.equal(e.document.document.nodes.find((n) => n.id === 'c').parentId, 'a');
});
test('moving a topic under its own branch is refused', () => { assert.equal(make().moveTopic('a', 'a1', 0).ok, false); });
test('keyboard steps', () => {
  assert.deepEqual(keyboardMove(nodes, 'b', 'earlier'), { parentId: 'r', index: 0 });
  assert.equal(keyboardMove(nodes, 'a', 'earlier'), null);
  assert.deepEqual(keyboardMove(nodes, 'b', 'later'), { parentId: 'r', index: 2 });
  assert.deepEqual(keyboardMove(nodes, 'b', 'in'), { parentId: 'a', index: 1 });
  assert.deepEqual(keyboardMove(nodes, 'a1', 'out'), { parentId: 'r', index: 1 });
  assert.equal(keyboardMove(nodes, 'a', 'out'), null);
  assert.equal(keyboardMove(nodes, 'r', 'later'), null);
});
