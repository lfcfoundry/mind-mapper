import assert from 'node:assert/strict';
import test from 'node:test';
import { createEditor } from '../src/js/browser/controller.js';
import { parseAnyMap } from '../src/js/model/v2.js';
import { parseQuickAdd, studioIndex, taggedLabel } from '../src/js/browser/studio.js';

const base = () => ({ format: 'lfcfoundry.mindmap', schemaVersion: 1, document: { id: 'd', title: 'T', rootId: 'r', nodes: [
  { id: 'r', parentId: null, order: 0, label: 'Root' }, { id: 'c1', parentId: 'r', order: 0, label: 'Claim one' }, { id: 'c2', parentId: 'r', order: 1, label: 'Claim two' },
  { id: 'q1', parentId: 'r', order: 2, label: 'Question one' }, { id: 'q2', parentId: 'r', order: 3, label: 'Question two' }, { id: 's1', parentId: 'r', order: 4, label: 'Source one' }, { id: 'i1', parentId: 'r', order: 5, label: 'Idea' }], relationships: [] } });
const make = () => { const r = parseAnyMap(JSON.stringify(base())); let n = 0; return createEditor(r.document, (t) => t.length * 7, () => 'e' + ++n, { trustCandidate: true }, r.sidecar); };

test('quick add lines', () => {
  assert.deepEqual(parseQuickAdd('+ cheaper'), { kind: 'claim', link: 'supports', text: 'cheaper' });
  assert.deepEqual(parseQuickAdd('-   booked'), { kind: 'claim', link: 'contradicts', text: 'booked' });
  assert.deepEqual(parseQuickAdd('? who pays'), { kind: 'question', link: null, text: 'who pays' });
  assert.deepEqual(parseQuickAdd('plain'), { kind: 'idea', link: null, text: 'plain' });
  assert.deepEqual(parseQuickAdd('-5 degrees'), { kind: 'idea', link: null, text: '-5 degrees' });
  assert.equal(parseQuickAdd('   '), null); assert.equal(parseQuickAdd('+ '), null);
});
test('kind words in labels', () => { assert.equal(taggedLabel('idea', 'x'), 'x'); assert.equal(taggedLabel('claim', 'x'), 'Claim · x'); });
test('open questions, claims and sources are computed from kinds and supports links', () => {
  const e = make(); e.setKind('c1', 'claim'); e.setKind('c2', 'claim'); e.setKind('q1', 'question'); e.setKind('q2', 'question'); e.setKind('s1', 'source');
  e.addLink('i1', 'c1', 'supports'); e.addLink('i1', 'q1', 'supports'); e.addLink('c2', 'c1', 'contradicts'); e.addLink('s1', 'q2', 'related');
  const ix = studioIndex(e);
  assert.deepEqual(ix.claims, ['c1', 'c2']); assert.deepEqual(ix.sources, ['s1']); assert.deepEqual(ix.questions, ['q1', 'q2']);
  assert.deepEqual(ix.unsupportedClaims, ['c2']);           // c1 has a supporter; a contradiction is not support
  assert.deepEqual(ix.unansweredQuestions, ['q2']);         // only a supports link answers
  e.addQuote('s1', 'Rates fell', 'p. 4'); assert.equal(studioIndex(e).quotesOf('s1').length, 1);
  e.undo(); assert.equal(studioIndex(e).quotesOf('s1').length, 0);
  e.removeLink(ix.into.get('c1').find((l) => l.type === 'supports').id); assert.deepEqual(studioIndex(e).unsupportedClaims, ['c1', 'c2']);
});
test('linking an item to itself or twice is refused with a plain message', () => {
  const e = make(); assert.equal(e.addLink('c1', 'c1', 'supports').ok, false);
  assert.ok(e.addLink('c1', 'c2', 'supports').ok); const again = e.addLink('c1', 'c2', 'supports'); assert.equal(again.ok, false);
  assert.equal(e.addLink('c1', 'c2', 'contains').ok, false);
});
test('typed-link list is kept across renames and new topics, and rebuilt after deletes, undo and link edits', () => {
  const e = make(); e.addLink('i1', 'c1', 'supports'); const first = e.crossLinks;
  e.select('c2'); e.addChild(); e.beginEdit(); e.commitEdit('child'); assert.equal(e.crossLinks, first);
  e.select('i1'); e.deleteSelected(); const afterDelete = e.crossLinks; assert.equal(afterDelete.length, 0);
  e.undo(); assert.equal(e.crossLinks.length, 1);
  e.removeLink(e.crossLinks[0].id); assert.equal(e.crossLinks.length, 0);
});
import { searchTopics } from '../src/js/browser/studio.js';
test('search finds label, note and kind words, label matches first, every word must match', () => {
  const e = make(); e.setKind('c1', 'claim'); e.setNote('i1', 'mentions claim two in passing');
  const names = (q) => searchTopics(e, q).hits.map((h) => h.id);
  assert.deepEqual(names('source'), ['s1']);
  assert.deepEqual(names('claim').slice(0, 3), ['c1', 'c2', 'i1']);
  assert.deepEqual(names('claim two'), ['c2', 'i1']);
  assert.deepEqual(names('zzz'), []); assert.deepEqual(searchTopics(e, '   ').hits, []);
  assert.equal(searchTopics(e, 'o', 2).total > 2, true);
});
import { neighborsOf } from '../src/js/browser/studio.js';
test('neighbors: parent, children and the far end of typed links', () => {
  const e = make(); e.addLink('i1', 'c1', 'supports');
  const r = neighborsOf(e, 'r'); assert.equal(r.parent, null); assert.deepEqual(r.children, ['c1', 'c2', 'q1', 'q2', 's1', 'i1']);
  const c = neighborsOf(e, 'c1'); assert.equal(c.parent, 'r'); assert.deepEqual(c.linked, [{ id: 'i1', type: 'supports', outgoing: false }]);
});
