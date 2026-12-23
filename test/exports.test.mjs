import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createEditor } from '../src/js/browser/controller.js';
import { parseOutline } from '../src/js/browser/paste-list.js';
import { newMapV2, parseAnyMap } from '../src/js/model/v2.js';
import { toOutline, branchModel, toColumns, toSvg } from '../src/js/export/exports.js';

const make = () => { const r = parseAnyMap(JSON.stringify(newMapV2())); let n = 0; return createEditor(r.document, (t) => t.length * 7, () => 'x' + ++n, { trustCandidate: true }, r.sidecar); };
const TRICKY = [{ depth: 0, label: 'Food: apples, pears' }, { depth: 1, label: '- not a bullet' }, { depth: 2, label: '1. not a number > nor a path' }, { depth: 0, label: 'two\nlines' }, { depth: 1, label: 'ends with a colon:' }];
const filled = () => { const e = make(); e.pasteList(e.rootId, TRICKY); return e; };
const shape = (e) => toOutline(e.document.document.nodes, e.rootId);

test('a copied list pastes back as exactly the same map', () => {
  const editor = filled(), { items } = parseOutline(shape(editor), { exact: true });
  const again = make(); again.pasteList(again.rootId, items.slice(1).map((i) => ({ depth: i.depth - 1, label: i.label })));
  assert.equal(shape(again), shape(editor));
});
test('one branch: its list, and a map file that opens', () => {
  const editor = filled(), first = editor.document.document.nodes.find((n) => n.label.startsWith('Food'));
  assert.equal(toOutline(editor.document.document.nodes, first.id).split('\n').length, 4);
  const opened = parseAnyMap(JSON.stringify(branchModel(editor.model, first.id)));
  assert.ok(opened.ok); assert.equal(opened.document.document.nodes.length, 3);
});
test('the LFCP table reads back with the vendored lfc-pack, and the SVG holds every topic', async () => {
  const editor = filled(), nodes = editor.document.document.nodes;
  editor.place(nodes[2].id, 10, 20);
  const file = join(mkdtempSync(join(tmpdir(), 'lfc-')), 'lfc-pack.cjs');
  writeFileSync(file, gunzipSync(readFileSync(new URL('../vendor/lfcp/2.0.0/lfc-pack.js.gz', import.meta.url))));
  const pack = createRequire(import.meta.url)(file); await pack.init();
  const bytes = await pack.tables.pack(toColumns(editor.model, nodes, editor.rootId, new Map(editor.placements)));
  assert.equal(Buffer.from(bytes.slice(-4)).toString(), 'LFC1');
  assert.ok(bytes instanceof Uint8Array); const all = await pack.tables.readAll(bytes, await pack.tables.open(bytes));
  const cols = all.cols ?? all;
  assert.deepEqual(Array.from(cols.topic), toColumns(editor.model, nodes, editor.rootId, new Map()).topic);
  assert.deepEqual(Array.from(cols.level), [0, 1, 2, 3, 1, 2]);
  const svg = toSvg({ layout: editor.layout, radial: false, lines: (id) => editor.measurement(id).lines, lineHeight: 22, color: () => null, links: [] }, { canvas: '#fff', surface: '#fff', ink: '#000', border: '#999', connector: '#888' });
  assert.equal(svg.match(/<rect /g).length, nodes.length + 1); assert.match(svg, /&gt; nor a path|nor a path/);
});
