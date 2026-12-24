import assert from 'node:assert/strict';
import test from 'node:test';
import { dropTarget, keyboardMove } from '../src/js/browser/drag.js';
import { routeLink, know } from '../src/js/browser/route.js';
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

test('a dotted line goes around the topics in its way, and its look survives save and reopen', () => {
  const nodesById = { a: box(0, 0), m: box(0, 80), b: box(0, 160) };
  const line = { id: 'l', from: 'a', to: 'b' }, path = routeLink(nodesById, line, [line]);
  const pair = [{ id: 'p', from: 'a', to: 'b' }, { id: 'q', from: 'a', to: 'm' }];
  assert.notDeepEqual(routeLink(nodesById, pair[0], pair)[0], routeLink(nodesById, pair[1], pair)[0]);
  for (let i = 1; i < path.length; i += 1) for (let t = 0; t <= 1; t += .02) {
    const x = path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, y = path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t;
    assert.ok(!(x > 0 && x < 100 && y > 80 && y < 120), `through the middle topic at ${x},${y}`);
  }
  const e = make(), id = e.addLink('a', 'c', 'related').id;
  assert.ok(e.setLine(id, { text: 'needs', dash: 3, weight: 2, color: 2 }, true).ok);
  const again = parseAnyMap(JSON.stringify(e.model)); assert.ok(again.ok);
  const back = createEditor(again.document, (t) => t.length * 7, () => 'z', { trustCandidate: true }, again.sidecar);
  assert.deepEqual([back.crossLinks[0].id, back.crossLinks[0].label, back.crossLinks[0].style], [id, 'needs', { dash: 3, weight: 2, color: 2, all: 1 }]);
  e.addLink('b', 'c', 'related'); assert.equal(e.crossLinks[1].label, 'needs');
  e.undo(); e.undo(); assert.equal(e.crossLinks[0].style, undefined);
});

test('a line that has to cross a branch line hops over it', () => {
  const nodesById = { a: box(0, 0), b: box(0, 200) }, layout = { nodesById, structuralEdges: [{ from: { x: -300, y: 120 }, to: { x: 400, y: 120 } }] };
  know(layout, false);
  const line = { id: 'l', from: 'a', to: 'b' }, path = routeLink(nodesById, line, [line]);
  assert.equal(path.hops.length, 1);
  assert.ok(path.hops[0].every(([x, y]) => Math.abs(y - 120) <= 8));
});
