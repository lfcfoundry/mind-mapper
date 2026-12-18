import assert from 'node:assert/strict';
import test from 'node:test';
import { toJsonCanvas, canvasFileNameFor } from '../src/js/export/json-canvas.js';

const model = () => ({ document: { id: 'm', title: 'Plan', rootId: 'r',
  items: [{ id: 'r', kind: 'idea', text: 'Root' }, { id: 'a', kind: 'claim', text: 'A claim', status: 'open', note: 'Why' }, { id: 's', kind: 'source', text: 'Paper' }],
  links: [{ id: 'l1', from: 'r', to: 'a', type: 'contains', order: 0 }, { id: 'l2', from: 'r', to: 's', type: 'contains', order: 1 }, { id: 'l3', from: 's', to: 'a', type: 'supports', label: 'p. 3' }, { id: 'l4', from: 'a', to: 's', type: 'related', direction: 'undirected' }],
  quotes: [{ id: 'q', sourceId: 's', text: 'line one\nline two', where: 'p. 3' }] } });
const layout = (direction = 'left-to-right') => ({ direction, nodesById: { r: { x: 0, y: 0, width: 100, height: 50 }, a: { x: 200.4, y: -60, width: 120, height: 50 }, s: { x: 200, y: 60, width: 120, height: 50 } } });

test('cards keep position, size, kind color and the words of the item', () => {
  const out = toJsonCanvas(model(), layout()); assert.ok(out.ok); const c = JSON.parse(out.text);
  assert.equal(c.nodes.length, 3);
  const a = c.nodes.find((n) => n.id === 'a');
  assert.deepEqual([a.type, a.x, a.y, a.width, a.height, a.color], ['text', 200, -60, 120, 50, '5']);
  assert.match(a.text, /^A claim\n\nClaim · status: open\n\nWhy$/);
  assert.equal(c.nodes.find((n) => n.id === 'r').color, undefined);
  assert.match(c.nodes.find((n) => n.id === 's').text, /> line one\n> line two\n> \(p\. 3\)$/);
});
test('branches are plain lines, typed links are arrows with words', () => {
  const c = JSON.parse(toJsonCanvas(model(), layout()).text); const e = (id) => c.edges.find((x) => x.id === id);
  assert.deepEqual([e('l1').fromSide, e('l1').toSide, e('l1').toEnd, e('l1').label], ['right', 'left', 'none', undefined]);
  assert.equal(e('l3').label, 'supports: p. 3'); assert.equal(e('l3').toEnd, undefined);
  assert.deepEqual([e('l4').label, e('l4').toEnd], ['related to', 'none']);
  assert.equal(JSON.parse(toJsonCanvas(model(), layout('top-to-bottom')).text).edges[0].fromSide, 'bottom');
});
test('links with a missing end are skipped and counted; bad input is a plain error', () => {
  const m = model(); m.document.links.push({ id: 'x', from: 'r', to: 'gone', type: 'related' });
  assert.equal(toJsonCanvas(m, layout()).skipped, 1);
  assert.equal(toJsonCanvas(null, layout()).ok, false);
});
test('canvas file names are safe', () => { assert.equal(canvasFileNameFor('Trip plan'), 'Trip-plan.canvas'); assert.equal(canvasFileNameFor('../x'), 'x.canvas'); assert.equal(canvasFileNameFor(''), 'mind-map.canvas'); });
