import assert from 'node:assert/strict';
import test from 'node:test';
import { glideLayout, layoutMoved, ease } from '../src/js/browser/glide.js';
const L = (ax, ay) => ({ bounds: {}, nodesById: { r: { id: 'r', x: 0, y: 0, width: 10, height: 10 }, a: { id: 'a', x: ax, y: ay, width: 10, height: 10 } }, structuralEdges: [{ parentId: 'r', childId: 'a', from: { x: 10, y: 5 }, to: { x: ax, y: ay + 5 } }] });
test('in-between layout slides topics and arrows, and ends exactly on the new layout', () => {
  const from = L(100, 0), to = L(100, 200);
  const mid = glideLayout(from, to, .5); assert.ok(mid.nodesById.a.y > 0 && mid.nodesById.a.y < 200); assert.equal(mid.nodesById.a.y, 200 * ease(.5));
  assert.equal(mid.structuralEdges[0].to.y, 200 * ease(.5) + 5); assert.equal(mid.nodesById.r.y, 0);
  assert.equal(glideLayout(from, to, 1), to); assert.equal(glideLayout(from, to, 0).nodesById.a.y, 0);
});
test('new topics appear where they land; moved detection ignores half a pixel', () => {
  const from = L(100, 0), to = L(100, 0); to.nodesById.n = { id: 'n', x: 5, y: 5, width: 1, height: 1 };
  assert.equal(glideLayout(from, to, .3).nodesById.n, to.nodesById.n); assert.equal(layoutMoved(from, to), false); assert.equal(layoutMoved(L(100, 0), L(100, 3)), true);
});
