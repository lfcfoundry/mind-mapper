import assert from 'node:assert/strict';
import test from 'node:test';
import { parseOutline, PASTE_MAX_LINES } from '../src/js/browser/paste-list.js';
import { createEditor } from '../src/js/browser/controller.js';
import { parseAnyMap } from '../src/js/model/v2.js';
const make = () => { const r = parseAnyMap(JSON.stringify({ format: 'lfcfoundry.mindmap', schemaVersion: 1, document: { id: 'd', title: 'T', rootId: 'r', nodes: [{ id: 'r', parentId: null, order: 0, label: 'Root' }, { id: 'a', parentId: 'r', order: 0, label: 'A' }], relationships: [] } })); let n = 0; return createEditor(r.document, (t) => t.length * 7, () => 'e' + ++n, { trustCandidate: true }, r.sidecar); };
test('indentation, bullets, numbers and blank lines', () => {
  const { items } = parseOutline('Trip\n  - Flights\n    * Compare\n    1. Book\n\n  • Hotel\n2) Food\n\tsub\r\n');
  assert.deepEqual(items.map((i) => [i.depth, i.label]), [[0, 'Trip'], [1, 'Flights'], [2, 'Compare'], [2, 'Book'], [1, 'Hotel'], [0, 'Food'], [1, 'sub']]);
  assert.deepEqual(parseOutline('  a\nb').items.map((i) => i.depth), [0, 0]); assert.deepEqual(parseOutline('one line').items, [{ depth: 0, label: 'one line' }]);
  assert.equal(parseOutline('x\n'.repeat(PASTE_MAX_LINES + 5)).cut, true);
});
test('pasteList builds the branches under the selected topic in one Undo step', () => {
  const e = make(); const before = JSON.stringify(e.document.document.nodes);
  const r = e.pasteList('a', parseOutline('One\n  Two\n  Three\nFour').items); assert.ok(r.ok); assert.equal(r.added, 4);
  const nodes = e.document.document.nodes, label = (id) => nodes.find((n) => n.id === id).label, kids = (id) => nodes.filter((n) => n.parentId === id).sort((x, y) => x.order - y.order).map((n) => n.label);
  assert.deepEqual(kids('a'), ['One', 'Four']); assert.deepEqual(kids(nodes.find((n) => n.label === 'One').id), ['Two', 'Three']); assert.equal(e.selectedId, 'a'); assert.ok(label('a'));
  e.undo(); assert.equal(JSON.stringify(e.document.document.nodes), before); assert.equal(e.canUndo, false);
  e.redo(); assert.equal(e.document.document.nodes.length, 6);
});
test('nothing to paste or no such parent is refused', () => { const e = make(); assert.equal(e.pasteList('a', []).ok, false); assert.equal(e.pasteList('zz', [{ depth: 0, label: 'x' }]).ok, false); });
const read = (text, mark) => parseOutline(text, { mark }).items.map((i) => `${i.depth}${i.label}`);
test('levels from numbering, headings, repeated marks, paths, columns and "Key: a, b"', () => {
  assert.deepEqual(read('1. A\n1.1 B\n1.1.1 C\n2. D'), ['0A', '1B', '2C', '0D']);
  assert.deepEqual(read('# A\n## B\n- [x] C\n# D'), ['0A', '1B', '2C', '0D']);
  assert.deepEqual(read('- A\n-- B\n--- C\n- D'), ['0A', '1B', '2C', '0D']);
  assert.deepEqual(read('Food > Fruit > Apple\nFood > Fruit > Pear\nFood > Bread'), ['0Food', '1Fruit', '2Apple', '2Pear', '1Bread']);
  assert.deepEqual(read('Food\tFruit\nFood\tBread'), ['0Food', '1Fruit', '1Bread']);
  assert.deepEqual(read('Food: apples, pears\nMusic'), ['0Food', '1apples', '1pears', '0Music']);
  assert.deepEqual(read('Food:\napples\npears\n\nMusic:\nband'), ['0Food', '1apples', '1pears', '0Music', '1band']);
  assert.deepEqual(read('Decor\n- lights\n- flowers\nFood\n* cake'), ['0Decor', '1lights', '1flowers', '0Food', '1cake']);
  assert.deepEqual(read('red, green, blue'), ['0red', '0green', '0blue']);
  assert.deepEqual(read('Meet at 5:30 and/or later'), ['0Meet at 5:30 and/or later']);
});
test('a chosen mark means one level deeper', () => {
  assert.deepEqual(read('A\n.B\n..C\n.D', '.'), ['0A', '1B', '2C', '1D']);
  assert.deepEqual(read('A/B/C\nA/D', '/'), ['0A', '1B', '2C', '1D']);
  assert.deepEqual(read('A\n~ B', '~'), ['0A', '1B']);
});
