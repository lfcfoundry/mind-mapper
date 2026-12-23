import assert from 'node:assert/strict';
import test from 'node:test';
import { createEditor } from '../src/js/browser/controller.js';
import { searchTopics } from '../src/js/browser/studio.js';
import { parseAnyMap } from '../src/js/model/v2.js';

const map = () => ({ format: 'lfcfoundry.mindmap', schemaVersion: 1, document: { id: 'd', title: 'T', rootId: 'r', nodes: [
  { id: 'r', parentId: null, order: 0, label: 'Root' }, { id: 'a', parentId: 'r', order: 0, label: 'Alpha' }, { id: 'b', parentId: 'r', order: 1, label: 'Beta' },
  { id: 'a1', parentId: 'a', order: 0, label: 'Deep one' }, { id: 'a2', parentId: 'a', order: 1, label: 'Deep two' }, { id: 'a11', parentId: 'a1', order: 0, label: 'Deeper' }], relationships: [] } });
const make = () => { const r = parseAnyMap(JSON.stringify(map())); let n = 0; return createEditor(r.document, (t) => t.length * 7, () => 'e' + ++n, { trustCandidate: true }, r.sidecar); };

test('folding hides the whole branch from the layout and counts it', () => {
  const e = make(); assert.ok(e.layout.nodesById.a11);
  assert.deepEqual(e.toggleFold('a'), { ok: true, folded: true });
  for (const id of ['a1', 'a2', 'a11']) { assert.equal(e.layout.nodesById[id], undefined); assert.ok(e.isHidden(id)); }
  assert.ok(e.layout.nodesById.a && e.layout.nodesById.b); assert.equal(e.hiddenCount('a'), 3);
  assert.equal(e.toggleFold('a').folded, false); assert.ok(e.layout.nodesById.a11); assert.equal(e.isHidden('a11'), false);
});
test('a topic without branches cannot be folded; the document is untouched and Undo is not used', () => {
  const e = make(); assert.equal(e.toggleFold('b').ok, false);
  const before = JSON.stringify(e.document.document.nodes); e.toggleFold('a'); assert.equal(JSON.stringify(e.document.document.nodes), before); assert.equal(e.canUndo, false);
});
test('selecting a hidden topic (Find) opens the branches above it; folding moves selection to the folded topic', () => {
  const e = make(); e.select('a11'); e.toggleFold('a'); assert.equal(e.selectedId, 'a');
  e.select('a11'); assert.equal(e.isFolded('a'), false); assert.ok(e.layout.nodesById.a11);
  e.toggleFold('a'); assert.equal(searchTopics(e, 'deeper').hits[0].id, 'a11');
});
test('adding under a folded topic opens it; arrow navigation skips hidden topics', () => {
  const e = make(); e.toggleFold('a'); e.select('a'); assert.equal(e.navigate('ArrowDown'), 'b');
  e.select('a'); assert.ok(e.addChild().ok); assert.equal(e.isFolded('a'), false);
});
test('deleting a folded branch drops the fold; Undo brings the branch back visible', () => {
  const e = make(); e.toggleFold('a'); e.select('a'); assert.ok(e.deleteSelected().ok); assert.deepEqual(e.foldedIds, []);
  e.undo(); assert.ok(e.layout.nodesById.a1);
});
test('moving a topic onto a folded topic opens it', () => {
  const e = make(); e.toggleFold('a'); assert.ok(e.moveTopic('b', 'a', 0).ok); assert.equal(e.isFolded('a'), false); assert.ok(e.layout.nodesById.b);
});

test('a hand-placed topic stays put, carries its branch, and Undo and Redo reverse it', () => {
  const editor = make(), id = editor.document.document.nodes.find((n) => n.parentId === editor.rootId).id;
  for (const layout of ['left-to-right', 'thread', 'both', 'columns', 'timeline', 'radial']) {
    editor.setLayout(layout);
    const auto = { ...editor.layout.nodesById[id] };
    editor.place(id, 500, 300);
    const at = () => editor.layout.nodesById[id];
    assert.deepEqual([Math.round(at().x), Math.round(at().y)], [500, 300], layout);
    assert.equal(Object.keys(editor.layout.nodesById).length, editor.document.document.nodes.length);
    assert.equal(editor.layout.structuralEdges.length, editor.document.document.nodes.length - 1);
    editor.undo(); assert.deepEqual([at().x, at().y], [auto.x, auto.y]);
    editor.redo(); assert.equal(Math.round(at().x), 500);
    editor.unplace(id); assert.equal(at().x, auto.x);
  }
});

test('placed spots are saved in the map file and come back on open', () => {
  const editor = make(), node = editor.document.document.nodes.find((n) => n.parentId === editor.rootId);
  editor.setLayout('thread'); editor.place(node.id, 420, -90);
  const text = JSON.stringify(editor.model), reread = parseAnyMap(text);
  assert.ok(reread.ok); assert.match(text, /~spot:/);
  let n = 0;
  const again = createEditor(reread.document, (t) => t.length * 7, () => 'f' + ++n, { trustCandidate: true }, reread.sidecar);
  again.setLayout('thread');
  assert.deepEqual([again.layout.nodesById[node.id].x, again.layout.nodesById[node.id].y], [420, -90]);
  again.unplace(); assert.doesNotMatch(JSON.stringify(again.model), /~spot:/);
});
