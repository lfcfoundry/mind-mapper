import assert from 'node:assert/strict';
import test from 'node:test';
import { jsonCanvasSteps, toJsonCanvas as exportView, viewFromModel, viewFromEditor, canvasFileNameFor } from '../src/js/export/json-canvas.js';

const toJsonCanvas = (m, l) => (m && l ? exportView(viewFromModel(m, l)) : exportView({ nodes: null }));
const model = () => ({ document: { id: 'm', title: 'Plan', rootId: 'r',
  items: [{ id: 'r', kind: 'idea', text: 'Root' }, { id: 'a', kind: 'claim', text: 'A claim', status: 'open', note: 'Why' }, { id: 's', kind: 'source', text: 'Paper' }],
  links: [{ id: 'l1', from: 'r', to: 'a', type: 'contains', order: 0 }, { id: 'l2', from: 'r', to: 's', type: 'contains', order: 1 }, { id: 'l3', from: 's', to: 'a', type: 'supports', label: 'p. 3' }, { id: 'l4', from: 'a', to: 's', type: 'related', direction: 'undirected' }],
  quotes: [{ id: 'q', sourceId: 's', text: 'line one\nline two', where: 'p. 3' }] } });
const layout = (direction = 'left-to-right') => ({ direction, nodesById: { r: { x: 0, y: 0, width: 100, height: 50 }, a: { x: 200.4, y: -60, width: 120, height: 50 }, s: { x: 200, y: 60, width: 120, height: 50 } } });

test('cards keep position, size, kind color and the words of the item', () => {
  const out = toJsonCanvas(model(), layout()); assert.ok(out.ok); const c = JSON.parse(out.text);
  assert.equal(c.nodes.length, 3);
  const a = c.nodes.find((n) => n.id === 'a');
  assert.deepEqual([a.type, a.x, a.width, a.color], ['text', 200, 252, '5']); assert.ok(a.height >= 5 * 22 + 28, 'tall enough for its five lines');
  assert.deepEqual([c.nodes.find((n) => n.id === 'r').width, c.nodes.find((n) => n.id === 'r').height], [100, 50]); // a plain label keeps the map's own box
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

// ---- Coverage against the published JSON Canvas 1.0 spec (github.com/obsidianmd/jsoncanvas, spec/1.0.md) and a real editor ----
import { createEditor } from '../src/js/browser/controller.js';
import { parseAnyMap } from '../src/js/model/v2.js';
const SIDE = ['top', 'right', 'bottom', 'left'], END = ['none', 'arrow'], COLORS = ['1', '2', '3', '4', '5', '6'];
function checkSpec(c) { // field by field, as the spec lists them
  assert.deepEqual(Object.keys(c).sort(), ['edges', 'nodes']);
  const ids = new Set();
  for (const n of c.nodes) {
    assert.equal(typeof n.id, 'string'); assert.ok(!ids.has(n.id), 'unique node id'); ids.add(n.id);
    assert.equal(n.type, 'text'); assert.equal(typeof n.text, 'string');
    for (const k of ['x', 'y', 'width', 'height']) assert.ok(Number.isInteger(n[k]), `${k} integer`);
    assert.ok(n.width > 0 && n.height > 0);
    if (n.color !== undefined) assert.ok(COLORS.includes(n.color));
    for (const k of Object.keys(n)) assert.ok(['id', 'type', 'x', 'y', 'width', 'height', 'color', 'text'].includes(k), 'no stray field ' + k);
  }
  const eids = new Set();
  for (const e of c.edges) {
    assert.ok(!eids.has(e.id), 'unique edge id'); eids.add(e.id);
    assert.ok(ids.has(e.fromNode) && ids.has(e.toNode), 'edge ends exist');
    assert.ok(SIDE.includes(e.fromSide) && SIDE.includes(e.toSide));
    for (const k of ['fromEnd', 'toEnd']) if (e[k] !== undefined) assert.ok(END.includes(e[k]));
    if (e.label !== undefined) assert.equal(typeof e.label, 'string');
    for (const k of Object.keys(e)) assert.ok(['id', 'fromNode', 'fromSide', 'fromEnd', 'toNode', 'toSide', 'toEnd', 'color', 'label'].includes(k), 'no stray field ' + k);
  }
}
const oddMap = () => JSON.stringify({ format: 'lfcfoundry.mindmap', schemaVersion: 2, document: { id: 'd', title: 'Odd', rootId: 'r',
  items: [{ id: 'r', kind: 'idea', text: 'Root' }, { id: 'e', kind: 'idea', text: ' x ' }, { id: 'long', kind: 'claim', text: 'word '.repeat(400).trim(), note: 'n'.repeat(5000), status: 'open' },
    { id: 'u', kind: 'source', text: '日本語 – Ünïcødé – 🙂 \u202e "quoted" \\ back' }, { id: 'q', kind: 'question', text: 'Why?\nSecond line' }],
  links: [{ id: 'k1', from: 'r', to: 'e', type: 'contains', order: 0 }, { id: 'k2', from: 'r', to: 'long', type: 'contains', order: 1 }, { id: 'k3', from: 'r', to: 'u', type: 'contains', order: 2 }, { id: 'k4', from: 'e', to: 'q', type: 'contains', order: 0 },
    { id: 'x1', from: 'u', to: 'long', type: 'supports', label: 'Ünï "x"' }, { id: 'x2', from: 'q', to: 'r', type: 'causes' }, { id: 'x3', from: 'long', to: 'e', type: 'contradicts' }, { id: 'x4', from: 'e', to: 'u', type: 'related', direction: 'undirected' }],
  quotes: [{ id: 'qt', sourceId: 'u', text: '日本語\nline "two"', where: 'p. 9' }] } });
test('every topic, branch, typed link and quote of a real map is in the export, spec-valid, and the text survives JSON', () => {
  const r = parseAnyMap(oddMap()); assert.ok(r.ok, JSON.stringify(r.errors?.slice(0, 3)));
  let n = 0; const editor = createEditor(r.document, (t) => t.length * 7, () => 'e' + ++n, { trustCandidate: true, trustInitial: true }, r.sidecar);
  for (const direction of ['left-to-right', 'right-to-left', 'top-to-bottom', 'bottom-to-top', 'radial']) {
  editor.setLayout(direction);
  const out = exportView(viewFromEditor(editor, editor.sidecar)); assert.ok(out.ok);
  const c = JSON.parse(out.text); checkSpec(c);
  const m = editor.model.document;
  assert.equal(out.skipped, 0); assert.equal(c.nodes.length, m.items.length); assert.equal(c.edges.length, m.links.length);
  for (const item of m.items) { const node = c.nodes.find((x) => x.id === item.id); assert.ok(node, 'card for ' + item.id); assert.ok(node.text.startsWith(item.text), 'words of ' + item.id); }
  for (const link of m.links) { const e = c.edges.find((x) => x.id === link.id); assert.ok(e && e.fromNode === link.from && e.toNode === link.to, 'arrow for ' + link.id); }
  assert.ok(c.nodes.find((x) => x.id === 'u').text.includes('> 日本語\n> line "two"\n> (p. 9)'));
  assert.equal(c.nodes.find((x) => x.id === 'long').text.length >= 400 * 5 + 5000, true);
  assert.equal(c.edges.find((x) => x.id === 'x1').label, 'supports: Ünï "x"');
  assert.equal(JSON.stringify(c.nodes.find((x) => x.id === 'u').text), JSON.stringify(JSON.parse(out.text).nodes.find((x) => x.id === 'u').text));
  }
});

import { cardHeightFor } from '../src/js/export/json-canvas.js';
const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
test('a card is sized for the words it carries, and no two cards overlap', () => {
  const r = parseAnyMap(oddMap()); let n = 0;
  const editor = createEditor(r.document, (t) => t.length * 7, () => 'e' + ++n, { trustCandidate: true, trustInitial: true }, r.sidecar);
  for (const direction of ['left-to-right', 'right-to-left', 'top-to-bottom', 'bottom-to-top', 'radial']) {
    editor.setLayout(direction);
    const out = exportView(viewFromEditor(editor, editor.sidecar)); const c = JSON.parse(out.text);
    for (const node of c.nodes) {
      if (node.text.includes('\n')) { assert.ok(node.width >= 252, 'wide enough'); assert.ok(node.height >= cardHeightFor(node.text, node.width), `tall enough for ${node.id} in ${direction}`); }
    }
    for (let i = 0; i < c.nodes.length; i++) for (let j = i + 1; j < c.nodes.length; j++) assert.ok(!overlap(c.nodes[i], c.nodes[j]), `${c.nodes[i].id} and ${c.nodes[j].id} overlap in ${direction}`);
  }
  assert.ok(cardHeightFor('Go by train\n\nClaim · status: open\n\nCheaper than flying', 252) >= 5 * 22 + 28);
});

test('written as Blobs (the page way), the file is the same as the plain way', async () => {
  const view = viewFromModel(model(), layout()), plain = exportView(view);
  const steps = jsonCanvasSteps(view, () => true, true); let r = steps.next(); while (!r.done) r = steps.next(); // yields at every step
  assert.ok(r.value.ok); assert.ok(r.value.parts.every((p) => p instanceof Blob));
  assert.equal(await new Blob(r.value.parts).text(), plain.text);
});

test('a made-up branch id never equals a typed link id', () => {
  const m = model(); m.document.links = m.document.links.filter((l) => l.type !== 'contains').concat([{ id: 'contains-a', from: 'a', to: 's', type: 'related' }]);
  m.document.links.push({ id: 'h', from: 'r', to: 'a', type: 'contains', order: 0 });
  const view = viewFromModel(m, layout()); view.home = (id) => (id === 'a' ? 'h' : undefined); // s and r have no saved branch id
  view.nodes = view.nodes.map((n) => (n.id === 's' ? { ...n, parentId: 'a' } : n)); view.nodes.find((n) => n.id === 'a').parentId = 'r';
  const ids = JSON.parse(exportView(view).text).edges.map((e) => e.id); assert.equal(new Set(ids).size, ids.length);
});
