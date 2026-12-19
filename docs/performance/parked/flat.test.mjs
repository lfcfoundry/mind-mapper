import assert from 'node:assert/strict';
import test from 'node:test';
import { flattenV2, unflattenV2 } from '../src/js/model/flat.js';
import { parseAnyMap } from '../src/js/model/v2.js';
import { gen } from './fixtures/gen-maps.mjs';

const odd = () => ({ format: 'lfcfoundry.mindmap', schemaVersion: 2, document: { id: 'd', title: 'Odd \u{1F642}', rootId: 'r',
  items: [{ id: 'r', kind: 'idea', text: 'Root' }, { id: 'a', kind: 'claim', text: '日本語 Ünï "q" \\ \n two', note: '', status: 'open' }, { id: 'b', kind: 'source', text: 'x', note: 'n\u202e' }, { id: 'c', kind: 'question', text: ' ' }],
  links: [{ id: 'k1', from: 'r', to: 'a', type: 'contains', order: 0 }, { id: 'k2', from: 'r', to: 'b', type: 'contains', order: 7 }, { id: 'x1', from: 'a', to: 'b', type: 'supports', label: 'p. 3' }, { id: 'x2', from: 'b', to: 'c', type: 'related', direction: 'undirected' }, { id: 'bad', from: 'a', to: 'missing', type: 'causes' }],
  quotes: [{ id: 'q1', sourceId: 'b', text: 'line\nline', where: 'p. 9' }, { id: 'q2', sourceId: 'b', text: 'no where' }] } });

test('flat arrays round-trip a map exactly (odd text, empty strings, missing link ends, quotes)', () => {
  const m = odd(); const back = unflattenV2(flattenV2(m)); assert.deepEqual(back, m);
  assert.equal(JSON.stringify(back, Object.keys(m.document).concat(Object.keys(m.document.items[1])).sort()).length > 0, true);
  const noQuotes = odd(); delete noQuotes.document.quotes; assert.deepEqual(unflattenV2(flattenV2(noQuotes)), noQuotes);
});
test('flat arrays hold typed numbers, one text pile, and indexes for link ends', () => {
  const f = flattenV2(odd()); assert.ok(f.kind instanceof Uint8Array && f.from instanceof Int32Array && typeof f.text === 'string');
  assert.deepEqual(Array.from(f.from), [0, 0, 1, 2, 1]); assert.deepEqual(Array.from(f.to), [1, 2, 2, 3, -1]); assert.equal(f.order[1], 7);
});
test('big generated maps round-trip: 10,000 wide and cross-links', () => {
  for (const shape of ['wide', 'crosslinks']) { const r = parseAnyMap(gen(shape, 10000)); assert.ok(r.ok); const m = r.model; assert.equal(m.document.items.length, 10000); assert.deepEqual(unflattenV2(flattenV2(m)), m); }
});
