import { routeLink, nearRoute, withLines } from './browser/route.js';
import { newMapV2, project } from './model/v2.js';
import { createEditor, hierarchy, hierarchyStepper, outlinePage } from './browser/controller.js';
import { FONT, LINE_HEIGHT, measureLabel, measureRoot } from './browser/measurement.js';
import { jsonCanvasSteps, viewFromEditor, canvasFileNameFor } from './export/json-canvas.js';
import { fileNameFor, loadFromText, loadFromTextAsync, toFileText, readAutosave, readSmallAutosave, keepUnreadable, checkAutosave, persistAutosave, persistAutosaveAsync, MAX_FILE_BYTES } from './browser/files.js';
import { openBigStore } from './browser/big-store.js';
import { createStudio, taggedLabel, neighborsOf } from './browser/studio.js';
import { createDiagnostics } from './browser/diagnostics.js';
import { layoutTreeAsync } from './layout/layout.js';
import { renderMap, renderMapSteps, branchIndexes, branchIndexesStepper } from './browser/renderer.js';
import { workerDrawSupported, startWorkerDraw } from './browser/worker-draw.js';
import { VISUAL_TOKENS, DARK_TOKENS, BRANCH_COLORS } from './browser/visual-tokens.js';
import { glideLayout, layoutMoved, ease, easeInOut, GLIDE_MS, GLIDE_MAX_TOPICS } from './browser/glide.js';
import { parseOutline, shiftLines } from './browser/paste-list.js';
import { toOutline, branchModel, toSvg } from './export/exports.js';
import { dropTarget, keyboardMove } from './browser/drag.js';
import { viewportToWorld, worldToViewport, screenToViewport, zoomAt, pan, fitView, minimumZoom, readView, resetView, canvasSize, hitTest } from './browser/viewport.js';

const $ = (id) => document.getElementById(id);
const canvas = $('map'), stage = $('stage'), context = canvas.getContext('2d');
if (!context) throw new Error('Canvas 2D is required.');
const measureContext = document.createElement('canvas').getContext('2d');
measureContext.font = FONT;
const diag = createDiagnostics();
window.addEventListener('error', (e) => diag.logError('error', e.message, e.error?.stack ?? `${e.filename}:${e.lineno}`));
window.addEventListener('unhandledrejection', (e) => diag.logError('promise', e.reason?.message ?? e.reason, e.reason?.stack ?? ''));
try { new PerformanceObserver((list) => list.getEntries().forEach((x) => diag.addLongTask(x.duration))).observe({ type: 'longtask', buffered: true }); } catch { /* not supported here */ }
const blank = () => { const model = newMapV2({ id: 'session-map', rootId: 'root', rootLabel: 'My mind map' }); return { ...project(model), model }; };
let sequence = 0, usedIds = new Set(), editor, dirty = false, saveTimer = null, documentRevision = 0, openToken = 0;
function nextId() { let id; do id = `node-${++sequence}`; while (usedIds.has(id)); usedIds.add(id); return id; }
let widths = new Map();
function measureCached(text) { let w = widths.get(text); if (w === undefined) { if (widths.size > 50000) widths = new Map(); w = measureContext.measureText(text).width; widths.set(text, w); } return w; }
// Big files: measure labels in short steps (about 4 ms each) so the page stays responsive; the editor then finds every width ready.
let premeasured = null, premeasuredFor = null, precomputedLayout = null, orderedPre = null;
async function premeasure(doc) {
  premeasured = null; premeasuredFor = null; precomputedLayout = null; const nodes = doc.document.nodes; if (nodes.length < 400) return;
  const sizes = new Map(); let start = performance.now();
  for (const node of nodes) {
    sizes.set(node.id, { label: node.label, ...(node.parentId === null ? measureRoot : measureLabel)(node.label, measureCached) });
    if (performance.now() - start > 4) { await nextTask(); start = performance.now(); }
  }
  premeasured = sizes; premeasuredFor = doc; precomputedLayout = await layoutTreeAsync(doc, sizes, 'left-to-right', nextTask);
}
function makeEditor(loaded) {
  const doc = loaded.document;
  usedIds = new Set(doc.document.nodes.map((n) => n.id).concat(doc.document.relationships.map((r) => r.id)));
  const made = createEditor(doc, measureCached, nextId, { trustCandidate: true, trustInitial: true }, loaded.sidecar, loaded.document === premeasuredFor ? premeasured : null, loaded.document === premeasuredFor ? precomputedLayout : null);
  if (matchMedia('(max-width: 700px)').matches && doc.document.nodes.length < 2000) made.setLayout('thread'); // a tall screen reads a downward map
  return made;
}
let storage = null;
try { storage = window.localStorage; } catch { /* restricted browser context; file save remains available */ }
let bigStore = null;
try { bigStore = openBigStore(window.indexedDB); } catch { /* no large database: the small box and Save file remain */ }
const restored = bigStore ? readSmallAutosave(storage) : readAutosave(storage);
if (restored && !restored.ok) keepUnreadable(storage, bigStore);
// True while the large database is being read: nothing may write over it until then.
let restoring = !!bigStore;
// True when the database could not be read: nothing is saved until the person chooses (see the saved-map dialog).
let held = false;
editor = makeEditor(restored?.ok ? restored : blank());
if (!storage && !bigStore) $('save-note').textContent = 'Browser autosave unavailable · use Save file';
else if (restored && !restored.ok) $('save-note').textContent = 'Browser autosave could not be read · open a saved file';
let view = resetView(1, 1), size, frame = null, page = 0;
const pageSize = 80;
let noteTimer = null;
function announce(message) { $('app-status').textContent = message; }
function flash(message) { announce(message); const note = $('map-note'); note.textContent = message; note.hidden = false; clearTimeout(noteTimer); noteTimer = setTimeout(() => { note.hidden = true; }, 6000); } // short note beside the view bar, where the eyes are
const { createObjectURL: makeBlobHref, revokeObjectURL: dropBlobHref } = URL; // aliased so no css-style call text appears in the build
function download(name, text, type = 'text/plain') {
  const href = makeBlobHref(new Blob(Array.isArray(text) ? text : [text], { type }));
  const link = Object.assign(document.createElement('a'), { href, download: name }); document.body.append(link); link.click(); link.remove();
  setTimeout(() => dropBlobHref(href), 4000);
}
const diagContext = () => ({ Browser: navigator.userAgent, 'Screen pixel ratio': devicePixelRatio, 'Map size': `${editor.document.document.nodes.length} topics`, Layout: editor.mode });
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
$('speed-report').onclick = () => { download(`mind-mapper-speed-${stamp()}.txt`, diag.speedReport(diagContext())); announce('Speed report downloaded.'); };
$('error-log').onclick = () => { download(`mind-mapper-errors-${stamp()}.txt`, diag.errorLog(diagContext())); announce(`Error log downloaded (${diag.errorCount} errors).`); };
// One tab at a time owns the saved copy. 'wait' until the browser says which; a second tab is 'twin': it shows a notice, takes no edits and saves nothing.
let tab = 'wait';
let unstored = -1; // the change whose database write has not finished, if any
function flushAutosave(leaving) {
  // Leaving the page also counts while a write is still on its way: Firefox reports "hidden" (which starts it) before "leaving".
  if (saveTimer === null && !(leaving === true && unstored === documentRevision)) return;
  if (tab === 'twin' || held) return;
  if (tab === 'wait' || restoring) { clearTimeout(saveTimer); saveTimer = setTimeout(flushAutosave, 150); return; }
  clearTimeout(saveTimer); saveTimer = null;
  const revisionNow = documentRevision;
  unstored = revisionNow; // from before the text is made: a browser may drop this work half way as the page is left
  const result = diag.time('autosave', () => persistAutosave(storage, bigStore, editor.model, leaving === true));
  const settle = (saved) => {
    if (saved && unstored === revisionNow) unstored = -1; // a write cut short by leaving fails first, so it still counts
    if (documentRevision !== revisionNow) return; // a newer edit has its own autosave
    if (saved) $('save-note').textContent = dirty ? 'Unsaved file changes · autosaved in this browser' : 'Autosaved in this browser';
    else {
      $('save-note').textContent = storage || bigStore ? 'Unsaved file changes · autosave failed; save a file' : 'Unsaved file changes · autosave unavailable; save a file';
      diag.logError('autosave', 'Browser autosave failed.', '');
    }
  };
  if (result.local) settle(true); else { $('save-note').textContent = 'Unsaved file changes · autosave pending'; result.done.then(settle); }
}
function markChanged() {
  documentRevision += 1; dirty = true;
  $('save-note').textContent = held ? 'Autosave is paused' : storage || bigStore ? 'Unsaved file changes · autosave pending' : 'Unsaved file changes · browser autosave unavailable';
  clearTimeout(saveTimer); saveTimer = setTimeout(flushAutosave, 400);
}
// A message task: no 4 ms timer delay between slices, and input events still get their turn between them.
const taskChannel = new MessageChannel(), taskWaiting = [];
taskChannel.port1.onmessage = () => { taskWaiting.shift()?.(); };
const nextTask = () => new Promise((r) => { taskWaiting.push(r); taskChannel.port2.postMessage(0); });
function replaceMap(loaded, message, built) {
  if (editor.editing) { announce('Save or cancel the current label edit first.'); return; }
  restoring = false;
  editor = built || makeEditor(loaded); if (orderedPre && orderedPre.editor === editor && orderedPre.generation === editor.generation) { ordered_cache = orderedPre.list; orderedGeneration = orderedPre.generation; orderedEditor = editor; } orderedPre = null; premeasured = null; premeasuredFor = null; precomputedLayout = null; page = 0; dirty = false; documentRevision += 1; clearTimeout(saveTimer); saveTimer = null;
  const revisionNow = documentRevision;
  const big = loaded.document.document.nodes.length >= 2000; // big maps: draw first, write the saved copy in the next task
  const saveNow = async () => {
    if (documentRevision !== revisionNow || tab === 'twin') return; // an edit or a newer map came first; its own autosave covers it
    if (tab === 'wait') { setTimeout(saveNow, 150); return; }
    let saved = false;
    try {
      const result = big ? await persistAutosaveAsync(storage, bigStore, loaded.model, () => { if (documentRevision !== revisionNow) throw new Error('stale'); return nextTask(); }) : persistAutosave(storage, bigStore, loaded.model);
      if (!result.local && documentRevision === revisionNow) $('save-note').textContent = 'Autosave pending';
      saved = await result.done;
    } catch { return; } // stale: a newer edit or map has its own autosave
    if (documentRevision !== revisionNow) return;
    $('save-note').textContent = saved ? 'Autosaved in this browser' : storage || bigStore ? 'Browser autosave failed · use Save file' : 'Browser autosave unavailable · use Save file';
    if (!saved) diag.logError('autosave', 'Browser autosave failed while replacing the current map.', '');
  };
  if (big) $('save-note').textContent = 'Autosave pending'; else saveNow();
  view = fitView(withLines(editor.layout, editor.crossLinks, editor.layoutMode === 'radial'), size.width, size.height);
  openedBig = loaded.document.document.nodes.length >= 5000;
  if (openedBig) knownIds = null; // a big file does not pop all its topics in one by one (that animation redraws every topic each frame)
  update(); announce(message);
  if (big) setTimeout(saveNow);
}
window.addEventListener('pagehide', () => flushAutosave(true));
window.addEventListener('beforeunload', (event) => { if (dirty && /fail|unavailable/.test($('save-note').textContent)) { event.preventDefault(); event.returnValue = ''; } }); // last safety net: closing the tab with changes that nothing has stored asks first
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAutosave(); });
const unsavedOk = () => !dirty || window.confirm('Your latest changes are not saved to a file. Continue and replace them?');
const fileMenu = $('file-menu');
fileMenu.addEventListener('click', (event) => { if (event.target.closest('button')) fileMenu.open = false; });
document.addEventListener('pointerdown', (event) => { if (fileMenu.open && !fileMenu.contains(event.target)) fileMenu.open = false; });
fileMenu.addEventListener('keydown', (event) => { if (event.key === 'Escape' && fileMenu.open) { fileMenu.open = false; fileMenu.querySelector('summary').focus(); } });
$('new').onclick = () => { if (unsavedOk()) { openToken += 1; replaceMap(blank(), 'New map started.'); } };
$('open').onclick = () => { if (!editor.editing && unsavedOk()) $('file').click(); };
$('file').onchange = async () => {
  const file = $('file').files[0]; $('file').value = ''; if (!file) return;
  const token = ++openToken, revision = documentRevision;
  if (file.size > MAX_FILE_BYTES) { announce('That file is too large (12 MB limit).'); return; }
  try {
    const loaded = await loadFromTextAsync(await file.text(), nextTask);
    if (token !== openToken) return;
    if (!loaded.ok) { announce(loaded.message); return; }
    announce('Opening...'); await premeasure(loaded.document);
    if (token !== openToken) return;
    if (documentRevision !== revision && !unsavedOk()) { announce('Open canceled. Your current map is unchanged.'); return; }
    // Big maps: build the editor (layout) in its own task, then save and draw in the next, so no one block holds the page for the whole open.
    let built = null; if (loaded.document.document.nodes.length >= 2000) { await nextTask(); if (token !== openToken) return; built = makeEditor(loaded); await nextTask(); if (token !== openToken) return;
      // The outline order of a big map is built here in short slices, so the first update after the open does not build it in one block.
      let t = 0; const steps = hierarchyStepper(built.document, () => performance.now() - t > 4); let r;
      do { t = performance.now(); r = steps.next(); if (!r.done) { await nextTask(); if (token !== openToken) return; } } while (!r.done);
      orderedPre = { editor: built, generation: built.generation, list: r.value };
      const bsteps = branchIndexesStepper(built.layout.structuralEdges, () => performance.now() - t > 4); let br;
      do { t = performance.now(); br = bsteps.next(); if (!br.done) { await nextTask(); if (token !== openToken) return; } } while (!br.done); }
    replaceMap(loaded, loaded.converted ? `Opened ${file.name}. Converted from the older file version; saving writes the new version.` : `Opened ${file.name}.`, built);
  } catch (error) {
    if (token !== openToken) return;
    diag.logError('file read', error?.message ?? error, error?.stack ?? '');
    announce('Could not read that file. Your current map is unchanged.');
  }
};
$('save').onclick = () => {
  const out = toFileText(editor.model); if (!out.ok) { announce(out.message); return; }
  const name = fileNameFor(editor.document.document.title); download(name, out.text, 'application/json'); dirty = false; $('save-note').textContent = 'Saved as ' + name; announce(`Saved ${name}.`);
};
let exporting = false;
// ---- Export: the map, or one branch, as a list, a picture or a map file.
const exportDialog = $('export-dialog');
const branchId = () => ($('export-part').value === 'branch' ? editor.selectedId : editor.rootId);
const baseName = () => fileNameFor(editor.measurement(branchId())?.label ?? editor.document.document.title).replace(/\.mindmap\.json$/, '');
const say = (message) => { $('export-say').textContent = message; announce(message); };
async function hand(name, data, type) { // phones get the share sheet; elsewhere, or if it is refused, a download
  const file = new File([data], name, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); say(`Shared ${name}.`); return; } catch (e) { if (e.name === 'AbortError') { say('Sharing canceled.'); return; } }
  }
  download(name, [data], type); say(`Saved ${name} to your downloads.`);
}
$('export-open').onclick = () => {
  if (editor.editing) return;
  const sel = editor.selectedId && editor.selectedId !== editor.rootId ? editor.measurement(editor.selectedId).label : null;
  const part = $('export-part'); part.options[1].disabled = !sel; part.options[1].textContent = sel ? `Only “${sel.slice(0, 40)}” and below` : 'One branch (select a topic first)'; part.value = 'all';
  $('export-say').textContent = ''; pickPart(); exportDialog.showModal();
};
$('export-close').onclick = () => exportDialog.close();
const onScreen = () => $('export-part').value === 'view';
function pickPart() { // "what’s on screen" is a picture thing: lists and files always hold the whole map or one branch
  for (const id of ['ex-copy', 'ex-text', 'ex-json', 'export-canvas']) $(id).disabled = onScreen();
  $('export-say').textContent = onScreen() ? 'Pictures only: PNG or SVG show the map as it is on screen now.' : '';
}
$('export-part').onchange = pickPart;
const outline = () => toOutline(editor.document.document.nodes, branchId());
$('ex-copy').onclick = async () => {
  const text = outline(); copied = unix(text); try { localStorage.setItem(COPIED_KEY, copied); } catch { /* this visit only */ }
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    const box = document.createElement('textarea'); box.value = text; exportDialog.append(box); box.select(); ok = document.execCommand('copy'); box.remove();
  }
  say(ok ? `Copied ${text.split('\n').length - 1} lines. Paste them anywhere.` : 'This browser blocked copying. Use Text file instead.');
};
$('ex-text').onclick = () => { const text = outline(); copied = unix(text); try { localStorage.setItem(COPIED_KEY, copied); } catch { /* this visit only */ } hand(`${baseName()}.txt`, text, 'text/plain'); };
$('ex-json').onclick = () => { const out = toFileText(branchModel(editor.model, branchId())); if (!out.ok) { say(out.message); return; } hand(`${baseName()}.mindmap.json`, out.text, 'application/json'); };
function pictureParts() { // the chosen part as a layout of its own, with the colors the screen uses
  const all = editor.layout, from = branchId();
  let layout = all;
  if (from !== editor.rootId) {
    const ids = new Set([from]);
    for (const e of all.structuralEdges) if (ids.has(e.parentId)) ids.add(e.childId);
    const nodesById = Object.fromEntries([...ids].filter((id) => all.nodesById[id]).map((id) => [id, all.nodesById[id]]));
    const boxes = Object.values(nodesById), x = Math.min(...boxes.map((n) => n.x)) - 24, y = Math.min(...boxes.map((n) => n.y)) - 24;
    layout = { ...all, nodesById, structuralEdges: all.structuralEdges.filter((e) => ids.has(e.childId) && ids.has(e.parentId)), bounds: { x, y, width: Math.max(...boxes.map((n) => n.x + n.width)) + 24 - x, height: Math.max(...boxes.map((n) => n.y + n.height)) + 24 - y } };
  }
  const branch = branchIndexes(all.structuralEdges), colors = BRANCH_COLORS[theme];
  return { layout: { ...layout, bounds: withLines(layout, editor.crossLinks, editor.layoutMode === 'radial') }, links: editor.crossLinks, color: (id) => (branch.has(id) ? colors[branch.get(id) % colors.length] : null) };
}
$('ex-svg').onclick = () => {
  const p = pictureParts();
  const crop = onScreen() ? { x: -view.x / view.scale, y: -view.y / view.scale, width: size.width / view.scale, height: size.height / view.scale, outWidth: size.width, outHeight: size.height } : null;
  hand(`${baseName()}.svg`, toSvg({ ...p, crop, radial: editor.layoutMode === 'radial', lines: (id) => editor.measurement(id).lines, lineHeight: LINE_HEIGHT }, { ...(theme === 'dark' ? DARK_TOKENS : VISUAL_TOKENS), picks: BRANCH_COLORS[theme] }), 'image/svg+xml');
};
function screenPng() { // the same zoom and position as the screen, with no selection ring and no buttons, at twice the size or better
  const most = matchMedia('(pointer: coarse)').matches ? 16e6 : 60e6, dpr = Math.min(Math.max(2, devicePixelRatio), Math.sqrt(most / (size.width * size.height)));
  const canvas = document.createElement('canvas'); canvas.width = Math.round(size.width * dpr); canvas.height = Math.round(size.height * dpr);
  const still = Object.create(editor, { selectedId: { value: null }, editing: { value: null } });
  renderMap(canvas.getContext('2d'), still, view, { width: size.width, height: size.height, dpr }, theme === 'dark' ? DARK_TOKENS : VISUAL_TOKENS, drawOptions());
  canvas.toBlob((blob) => { if (!blob) { say('Could not make this picture. Try SVG.'); return; } hand(`${baseName()}.png`, blob, 'image/png'); }, 'image/png');
}
$('ex-png').onclick = () => {
  if (onScreen()) { screenPng(); return; }
  const p = pictureParts(), b = p.layout.bounds, phone = matchMedia('(pointer: coarse)').matches;
  const scale = Math.min(2, 16000 / b.width, 16000 / b.height, Math.sqrt((phone ? 16e6 : 60e6) / (b.width * b.height)));
  const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.floor(b.width * scale)); canvas.height = Math.max(1, Math.floor(b.height * scale));
  const whole = { layout: p.layout, layoutMode: editor.layoutMode, selectedId: null, editing: null, crossLinks: p.links.filter((l) => p.layout.nodesById[l.from] && p.layout.nodesById[l.to]), kindOf: (id) => editor.kindOf(id), measurement: (id) => editor.measurement(id) };
  const options = { full: true }; if (BRANCH_COLORS[theme]) options.branchColors = BRANCH_COLORS[theme];
  renderMap(canvas.getContext('2d'), whole, { scale, x: -b.x * scale, y: -b.y * scale }, { width: canvas.width, height: canvas.height, dpr: 1 }, theme === 'dark' ? DARK_TOKENS : VISUAL_TOKENS, options);
  canvas.toBlob((blob) => { if (!blob) { say('This map is too big for one PNG here. Use SVG.'); return; } hand(`${baseName()}.png`, blob, 'image/png').then(() => { if (scale < .6) say('Saved. This map is big, so the words are small in the PNG; SVG stays sharp.'); }); }, 'image/png');
};
$('export-canvas').onclick = async () => {
  if (exporting) return; exporting = true; const token = openToken;
  try {
    // Big maps are written in 2 ms slices so the page stays responsive; the file pieces go straight into the download.
    let t = performance.now(); const view = viewFromEditor(editor, editor.sidecar), steps = jsonCanvasSteps(view, () => performance.now() - t > 2, true); let r;
    do { t = performance.now(); r = steps.next(); if (!r.done) { await nextTask(); if (token !== openToken) { announce('Export canceled: a different map was opened.'); return; } } } while (!r.done);
    const out = r.value; if (!out.ok) { announce(out.message); return; }
    const name = canvasFileNameFor(view.title), blob = new Blob(out.parts, { type: 'application/json' }); await nextTask(); // the file, its link and the click each get their own task
    const href = makeBlobHref(blob), link = Object.assign(document.createElement('a'), { href, download: name }); document.body.append(link); await nextTask();
    link.click(); link.remove(); setTimeout(() => dropBlobHref(href), 4000);
    announce(`Exported ${name}: ${out.nodes} cards, ${out.edges} arrows. It keeps cards, positions and arrows; Save file keeps everything.`);
  } finally { exporting = false; }
};
let measureCtx = null;
function textWidth(text) { measureCtx = measureCtx || document.createElement('canvas').getContext('2d'); measureCtx.font = '16px system-ui, sans-serif'; return text.split('\n').reduce((w, line) => Math.max(w, measureCtx.measureText(line).width), 0); }
// The box sits exactly over the topic, in the topic's own font and size (16 px text, 22 px lines, 16/14 px padding, all scaled with the zoom), and grows as you type.
function positionEditor() {
  if (!editor.editing) return;
  const node = editor.layout.nodesById[editor.editing.id], input = $('label-input'), phone = size.width <= 700, s = view.scale;
  const point = worldToViewport(node, view);
  const worldWidth = Math.min(Math.max(node.width, textWidth(input.value) + 36), Math.max(node.width, 320));
  const width = Math.min(size.width - 16, worldWidth * s);
  const form = $('editor'); form.style.setProperty('--ed-scale', String(s)); form.style.width = `${width}px`;
  input.style.height = 'auto'; input.style.height = `${Math.max(node.height * s, input.scrollHeight)}px`;
  const height = form.getBoundingClientRect().height;
  let left = Math.max(8, Math.min(size.width - width - 8, point.x)), top = Math.max(8, Math.min(size.height - height - 8, point.y));
  if (phone) { // dock above the keyboard: the visible bottom edge of the page, in map coordinates
    const vv = window.visualViewport, box = canvas.getBoundingClientRect(), bottom = vv ? vv.offsetTop + vv.height - box.top : size.height;
    left = 8; form.style.width = `${size.width - 16}px`; top = Math.max(8, Math.min(size.height, bottom) - form.getBoundingClientRect().height - 8);
  }
  form.style.left = `${left}px`; form.style.top = `${top}px`;
}
if (window.visualViewport) visualViewport.addEventListener('resize', () => positionEditor());
// Light/dark theme: a saved choice wins; otherwise follow the system. The Canvas reads the same semantic roles as the CSS.
let theme = 'light';
try { const saved = localStorage.getItem('mind-mapper-theme'); theme = saved === 'dark' || saved === 'light' ? saved : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch { /* storage or matchMedia unavailable: stay light */ }
function applyTheme(next, save) {
  theme = next; document.documentElement.dataset.theme = next;
  $('theme').setAttribute('aria-pressed', String(next === 'dark')); $('theme').textContent = next === 'dark' ? 'Light mode' : 'Dark mode';
  document.querySelector('meta[name=theme-color]').content = next === 'dark' ? DARK_TOKENS.canvas : VISUAL_TOKENS.canvas;
  if (save) { try { localStorage.setItem('mind-mapper-theme', next); } catch { /* choice applies for this visit only */ } }
}
applyTheme(theme, false);
$('theme').onclick = () => { applyTheme(theme === 'dark' ? 'light' : 'dark', true); announce(theme === 'dark' ? 'Dark mode on.' : 'Light mode on.'); invalidate(); };
// Folded topics show a small +N mark (N = topics hidden under it); tapping it opens the branch. Space on the map folds or opens the selected topic.
let foldLayer = null, foldKey = null;
function placeFoldMarks() {
  const ids = editor.foldedIds; if (!foldLayer) foldLayer = $('fold-layer');
  const key = ids.length ? `${editor.generation}|${view.x}|${view.y}|${view.scale}|${size?.width}` : ''; if (key === foldKey) return; foldKey = key;
  if (!ids.length) { foldLayer.replaceChildren(); return; }
  const vertical = /top|bottom/.test(editor.layoutMode), flipped = editor.layoutMode === 'right-to-left' || editor.layoutMode === 'bottom-to-top', both = editor.layoutMode === 'both' && editor.layout.nodesById[editor.rootId], fragment = document.createDocumentFragment();
  for (const id of ids) {
    const r = editor.layout.nodesById[id]; if (!r) continue;
    const a = worldToViewport({ x: r.x, y: r.y }, view), w = r.width * view.scale, h = r.height * view.scale;
    if (a.x > size.width + 40 || a.y > size.height + 40 || a.x + w < -40 || a.y + h < -40) continue;
    const n = editor.hiddenCount(id), b = document.createElement('button'); b.type = 'button'; b.className = 'fold-mark'; b.textContent = `+${n}`; b.dataset.nodeId = id; b.tabIndex = -1;
    const label = editor.measurement(id)?.label ?? ''; b.setAttribute('aria-label', `Show ${n} hidden ${n === 1 ? 'topic' : 'topics'} under ${label}`); b.title = `Show ${n} hidden ${n === 1 ? 'topic' : 'topics'}`;
    const reverse = flipped || (both && editor.layout.nodesById[id].x < both.x); const cx = vertical ? a.x + w / 2 : reverse ? a.x - 14 : a.x + w + 14, cy = vertical ? (reverse ? a.y - 14 : a.y + h + 14) : a.y + h / 2;
    b.style.left = `${Math.round(cx)}px`; b.style.top = `${Math.round(cy)}px`;
    b.onclick = (event) => { event.stopPropagation(); if (editor.editing) return; editor.toggleFold(id); announce('Branch shown.'); update(); reveal(); };
    fragment.append(b);
  }
  foldLayer.replaceChildren(fragment);
}
function placePins() {
  const layer = $('pin-layer'), ids = editor.placedIds.filter((id) => editor.layout.nodesById[id] && !editor.isHidden(id));
  while (layer.children.length > ids.length) layer.lastChild.remove();
  while (layer.children.length < ids.length) { const dot = document.createElement('span'); dot.className = 'pin-mark'; layer.append(dot); }
  ids.forEach((id, i) => { const n = editor.layout.nodesById[id], a = worldToViewport({ x: n.x + n.width, y: n.y }, view); layer.children[i].style.transform = `translate(${Math.round(a.x - 7)}px, ${Math.round(a.y - 7)}px)`; });
  const count = editor.placedIds.length; $('place-bar').hidden = !count || (studio && studio.view !== 'map');
  $('tidy-one').hidden = !editor.isPlaced(editor.selectedId); $('tidy-all').textContent = `Tidy all (${count})`;
}
$('tidy-one').onclick = () => { editor.unplace(editor.selectedId); announce('Tidied. Ctrl+Z undoes it.'); markChanged(); update(); };
$('tidy-all').onclick = () => { editor.unplace(); announce('All tidied. Ctrl+Z undoes it.'); markChanged(); update(); };
function afterDraw() {
  placePins(); placeFoldMarks(); placePicks(); positionEditor(); diag.markFirstDraw();
  $('zoom-label').textContent = `${view.scale < .1 ? (view.scale * 100).toPrecision(2) : Math.round(view.scale * 100)}%`;
  $('view-hint').hidden = view.scale >= 1 || (studio && studio.view !== 'map');
}
// The first picture of a big map is drawn in short slices on a hidden canvas and copied over when finished, so the page is never held for the whole drawing.
// Any new request (zoom, edit, resize) drops it and draws the usual way at once.
let progressive = null, openedBig = false;
const sliceChannel = new MessageChannel();
sliceChannel.port1.onmessage = () => { if (progressive) runSlice(progressive); };
function runSlice(job) {
  const t0 = performance.now(); let done = false;
  try { done = job.steps.next().done; } catch (error) { progressive = null; diag.logError('draw', error?.message ?? error, error?.stack ?? ''); return; }
  job.spent += performance.now() - t0;
  if (!done) { job.nextDue = performance.now() + 6; sliceChannel.port2.postMessage(0); return; }
  progressive = null; diag.record?.('draw', job.spent);
  context.setTransform(1, 0, 0, 1, 0, 0); context.drawImage(job.canvas, 0, 0); afterDraw();
}
// The numbers in the round branch badges, written the same way the usual drawing writes them.
function writeBadgeNumbers(badges, tokens) {
  if (!badges.length) return;
  context.save(); context.setTransform(size.dpr, 0, 0, size.dpr, 0, 0); context.translate(view.x, view.y); context.scale(view.scale, view.scale);
  context.fillStyle = tokens.onAccent; context.font = `700 ${12 / view.scale}px system-ui, sans-serif`; context.textAlign = 'center'; context.textBaseline = 'middle';
  for (let i = 0; i < badges.length; i += 3) context.fillText(String(badges[i + 2]), badges[i], badges[i + 1] + .5 / view.scale);
  context.restore();
}
function cancelProgressive() { progressive?.cancel?.(); progressive = null; }
let glide = null, lastLayout = null, lastEditor = null, switching = false, edgeAlpha = 1;
const SWITCH_MS = 560;
function glideStep() {
  const layout = editor.layout, now = performance.now();
  if (layout !== lastLayout) {
    if (lastLayout && lastEditor === editor && !calm && editor.document.document.nodes.length <= GLIDE_MAX_TOPICS) {
      const from = glide ? glideLayout(glide.from, glide.to, (now - glide.t0) / glide.ms, glide.curve) : lastLayout;
      const slow = switching; glide = layoutMoved(from, layout) ? { from, to: layout, t0: now, ms: slow ? SWITCH_MS : GLIDE_MS, curve: slow ? easeInOut : ease, fade: slow } : null;
    } else glide = null;
    lastLayout = layout; lastEditor = editor; switching = false;
  }
  if (!glide) return editor;
  const p = (now - glide.t0) / glide.ms; if (p >= 1) { glide = null; return editor; }
  edgeAlpha = glide.fade ? .12 + .88 * Math.abs(2 * p - 1) : 1; // on a layout change the lines soften while topics travel, then firm up
  const shownLayout = glideLayout(glide.from, glide.to, p, glide.curve); return Object.create(editor, { layout: { get: () => shownLayout } });
}
function draw() {
  frame = null;
  if (lastEditor !== editor) { lastEditor = editor; lastLayout = editor.layout; glide = null; } // a new map starts with no glide
  if (openedBig) {
    lastLayout = editor.layout; lastEditor = editor; glide = null;
    openedBig = false;
    const options = drawOptions();
    if (view.scale < .2 && !['thread', 'both', 'columns', 'timeline'].includes(editor.layoutMode) && !options.focus && !options.enter && !editor.editing && workerDrawSupported()) { // zoomed out on a big map: draw the picture in a background worker
      const startedAt = performance.now(), tokens = theme === 'dark' ? DARK_TOKENS : VISUAL_TOKENS;
      const job = startWorkerDraw({
        editor, view, size, tokens, colors: options.branchColors, pixelWidth: canvas.width, pixelHeight: canvas.height,
        top: viewportToWorld({ x: 0, y: 0 }, view), bottom: viewportToWorld({ x: size.width, y: size.height }, view), nextTask,
        onDone: (bitmap, badges) => { if (progressive !== job) { bitmap.close?.(); return; } progressive = null; context.setTransform(1, 0, 0, 1, 0, 0); context.drawImage(bitmap, 0, 0); bitmap.close?.(); writeBadgeNumbers(badges, tokens); diag.record?.('draw', performance.now() - startedAt); afterDraw(); },
        onFail: () => { if (progressive === job) { progressive = null; invalidate(); } },
      });
      progressive = job; return;
    }
    const off = document.createElement('canvas'); off.width = canvas.width; off.height = canvas.height;
    const job = { canvas: off, spent: 0, nextDue: 0, steps: null }; let started = performance.now();
    job.steps = renderMapSteps(off.getContext('2d'), editor, view, size, theme === 'dark' ? DARK_TOKENS : VISUAL_TOKENS, options, () => performance.now() - started > 6);
    progressive = job; const orig = job.steps.next.bind(job.steps); job.steps.next = () => { started = performance.now(); return orig(); };
    runSlice(job); return;
  }
  edgeAlpha = 1; const shown = glideStep(); // small maps glide to a new arrangement instead of jumping (not when reduced motion is asked for)
  diag.time('draw', () => renderMap(context, shown, view, size, theme === 'dark' ? DARK_TOKENS : VISUAL_TOKENS, { ...drawOptions(), edgeAlpha })); afterDraw();
  if (glide) invalidate();
}
function invalidate() { cancelProgressive(); if (frame === null) frame = requestAnimationFrame(draw); }
let ordered_cache = null, orderedGeneration = -1, orderedEditor = null; // outline order only changes when the map does
function zoomView(base, point, factor) {
  // Keep an already smaller view after resize/document edits from jumping inward.
  return zoomAt(base, point, factor, Math.min(base.scale, minimumZoom(editor.layout.bounds, size.width, size.height)));
}
// Smooth zoom: wheel, touchpad and the + and - buttons ask for a zoom change; the view eases toward it over about a tenth of a second instead of jumping.
let zoomGoal = null;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');
function zoomSmooth(point, factor) {
  viewGlide = null;
  if (calmMotion.matches) { view = zoomView(view, point, factor); invalidate(); return; }
  if (zoomGoal) { zoomGoal.point = point; zoomGoal.left *= factor; } else { zoomGoal = { point, left: factor, last: performance.now() }; requestAnimationFrame(zoomStep); }
}
function zoomStep(now) {
  const g = zoomGoal; if (!g) return; const dt = Math.min(50, now - g.last); g.last = now;
  const share = 1 - Math.exp(-dt / 55), step = Math.exp(Math.log(g.left) * share), before = view.scale;
  view = zoomView(view, g.point, step); g.left /= step; invalidate();
  if (Math.abs(Math.log(g.left)) < 0.002 || Math.abs(view.scale - before) < before * 1e-6) { zoomGoal = null; return; }
  requestAnimationFrame(zoomStep);
}
// Fit, Reset and Read selected glide the map to its new place (about a quarter second) instead of jumping; any touch, wheel or new zoom stops the glide where it is.
let viewGlide = null;
const clearHeight = () => { const bar = $('idea-bar'); return !/moved|small/.test(bar.className) && getComputedStyle(bar).position === 'absolute' && bar.offsetHeight ? Math.max(120, size.height - bar.offsetHeight - 16) : size.height; };
const fitAll = () => fitView(withLines(editor.layout, editor.crossLinks, editor.layoutMode === 'radial'), size.width, clearHeight());
function glideViewTo(target, ms = 260) {
  if (calmMotion.matches || !size) { view = target; invalidate(); return; }
  const c = { x: size.width / 2, y: size.height / 2 }, from = view, f0 = viewportToWorld(c, from), f1 = viewportToWorld(c, target);
  viewGlide = { from, target, f0, f1, ms, t0: performance.now() };
  requestAnimationFrame(viewGlideStep);
}
function viewGlideStep(now) {
  const g = viewGlide; if (!g) return;
  if (g.last && view !== g.last) { viewGlide = null; return; } // something else moved the view (new map, resize): let it win
  const p = Math.min(1, Math.max(0, now - g.t0) / g.ms), e = g.ms > 260 ? easeInOut(p) : 1 - Math.pow(1 - p, 3);
  if (p >= 1) { view = g.target; viewGlide = null; invalidate(); return; }
  const scale = g.from.scale * Math.pow(g.target.scale / g.from.scale, e), cx = g.f0.x + (g.f1.x - g.f0.x) * e, cy = g.f0.y + (g.f1.y - g.f0.y) * e;
  view = { ...g.from, scale, x: size.width / 2 - cx * scale, y: size.height / 2 - cy * scale }; g.last = view; invalidate();
  requestAnimationFrame(viewGlideStep);
}
let studio;
function refreshOutline(focusSelected = false, followSelection = false) {
  if (orderedGeneration !== editor.generation || orderedEditor !== editor) { ordered_cache = hierarchy(editor.document).filter(({ node }) => !editor.isHidden(node.id)); orderedGeneration = editor.generation; orderedEditor = editor; }
  const ordered = ordered_cache;
  page = outlinePage(ordered, editor.selectedId, page, pageSize, focusSelected || followSelection);
  const fragment = document.createDocumentFragment();
  const counts = new Map();
  for (const { node } of ordered) counts.set(node.parentId, (counts.get(node.parentId) ?? 0) + 1);
  const visible = ordered.slice(page * pageSize, (page + 1) * pageSize);
  const hasSelected = visible.some(({ node }) => node.id === editor.selectedId);
  for (const { node, depth } of visible) {
    const button = document.createElement('button'); button.type = 'button'; const kind = editor.itemInfo(node.id).kind; button.textContent = taggedLabel(kind, node.label);
    if (node.parentId === null) button.setAttribute('aria-label', `Root topic: ${taggedLabel(kind, node.label)}`);
    button.setAttribute('role', 'treeitem'); button.setAttribute('aria-level', String(depth + 1));
    button.setAttribute('aria-selected', String(node.id === editor.selectedId));
    if (counts.has(node.id) || editor.isFolded(node.id)) button.setAttribute('aria-expanded', String(!editor.isFolded(node.id)));
    button.setAttribute('aria-posinset', String(node.order + 1)); button.setAttribute('aria-setsize', String(counts.get(node.parentId)));
    button.tabIndex = node.id === editor.selectedId || (!hasSelected && node.id === visible[0].node.id) ? 0 : -1;
    button.style.paddingLeft = `${12 + Math.min(depth, 8) * 12}px`;
    button.dataset.nodeId = node.id;
    button.onclick = () => {
      if (editor.editing) { $('label-input').focus(); announce('Save or cancel the current label edit first.'); return; }
      editor.select(node.id); update(true); reveal();
    };
    button.ondblclick = beginEdit;
    fragment.append(button);
  }
  $('outline').replaceChildren(fragment);
  $('previous').disabled = page === 0; $('next').disabled = (page + 1) * pageSize >= ordered.length;
  $('page-label').textContent = `${page * pageSize + 1}–${Math.min(ordered.length, (page + 1) * pageSize)} / ${ordered.length}`;
  if (focusSelected) Array.from($('outline').children).find((element) => element.dataset.nodeId === editor.selectedId)?.focus();
}
function update(focusOutline = false) {
  $('undo').disabled = !editor.canUndo; $('redo').disabled = !editor.canRedo;
  $('layout').value = editor.layoutMode; refreshIdeaBar();
  $('add').disabled = !editor.selectedId; $('edit').disabled = !editor.selectedId;
  $('read-selected').disabled = !editor.selectedId;
  $('delete').disabled = !editor.selectedId || editor.selectedId === editor.rootId;
  refreshOutline(focusOutline, true); refreshExtras(); invalidate(); if (typeof studio !== 'undefined') studio.refresh();
}
function reveal() {
  const node = editor.layout.nodesById[editor.selectedId]; if (!node) return;
  const point = worldToViewport({ x: node.x + node.width / 2, y: node.y + node.height / 2 }, view);
  if (point.x < 24 || point.x > size.width - 24 || point.y < 24 || point.y > size.height - 24) view = pan(view, size.width / 2 - point.x, size.height / 2 - point.y);
  invalidate();
}
function finishEdit() { fresh = false; $('editor').hidden = true; $('edit-error').textContent = ''; $('label-input').removeAttribute('aria-invalid'); canvas.focus({ preventScroll: true }); update(); }
function cancelEdit() { const wasFresh = fresh; editor.cancelEdit(); fresh = false; finishEdit(); if (wasFresh && editor.canUndo) { action('undo'); announce('New topic discarded.'); } } // Escape on a topic just added drops it instead of leaving "New idea" behind
let fresh = false; // true while the box is open on a topic that was just added: Enter and Tab then keep the ideas coming
function beginEdit(typed) {
  if (editor.editing) return;
  if (typeof typed !== 'string') typed = undefined;
  const edit = editor.beginEdit(); if (!edit) return;
  if (view.scale < .6) { const node = editor.layout.nodesById[edit.id]; view = readView(node, size.width, size.height); } // tiny text cannot be edited in place: zoom to 100% first
  $('editor').hidden = false; $('label-input').value = typed ?? edit.label; positionEditor(); invalidate();
  $('label-input').focus(); if (typed === undefined) $('label-input').select(); else $('label-input').setSelectionRange(typed.length, typed.length);
  positionEditor();
}
let lastMade = null;
function action(method) {
  if (editor.editing) { announce('Save or cancel the current label edit first.'); return; }
  const result = diag.time(`edit ${method}`, () => editor[method]());
  if (result.ok && (method === 'addChild' || method === 'addSibling')) lastMade = editor.selectedId; // double-click on empty space adds beside this one
  if (!result.ok) flash(result.error.message);
  else { announce(`${method === 'deleteSelected' ? 'Branch deleted' : method === 'addSibling' ? 'Topic added beside' : method === 'addChild' ? 'Child added' : method === 'undo' ? 'Undone' : 'Redone'}.`); markChanged(); update(); reveal(); }
  return result;
}
let after = null; // 'sibling' or 'child': save this label, then add the next topic and open it for typing
$('editor').onsubmit = (event) => {
  event.preventDefault(); const next = after; after = null; const result = diag.time('edit commit', () => editor.commitEdit($('label-input').value));
  if (!result.ok) { $('edit-error').textContent = result.error.message; $('label-input').setAttribute('aria-invalid', 'true'); $('label-input').focus(); return; }
  finishEdit(); reveal(); markChanged(); announce('Label updated.');
  if (next) { const added = action(next === 'child' ? 'addChild' : 'addSibling'); if (added?.ok) { beginEdit(); fresh = true; } }
};
$('cancel').onclick = cancelEdit;
$('label-input').onkeydown = (event) => {
  if (event.key === 'Escape') { event.preventDefault(); cancelEdit(); }
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); after = fresh ? 'sibling' : null; $('editor').requestSubmit(); }
  else if (event.key === 'Tab' && !event.shiftKey && !event.isComposing && fresh) { event.preventDefault(); after = 'child'; $('editor').requestSubmit(); }
};
$('label-input').oninput = positionEditor;
$('next-idea').onclick = () => { after = 'sibling'; $('editor').requestSubmit(); };
$('add-under').onclick = () => { after = 'child'; $('editor').requestSubmit(); };
// The idea bar: each idea follows the one before it (the new topic stays selected); tapping a topic forks from there.
const ANGLES = ['Who', 'Where', 'Cost', 'What could go wrong', 'Something wild'];
const TURN = ['What does “X” remind you of?', 'What would a stranger ask about “X”?', 'What if “X” were not allowed?', 'What is the opposite of “X”?', 'Who would hate “X”, and why?']; // each changes direction but keeps the person's own words; no close hints such as parts or needs
let asked = 0, question = '', askedFor = null, stuckTimer = 0, turns = 0, made = 0, cheered = false;
const CHEER_KEY = 'mind-mapper:cheer-off:v1';
const cheerOff = () => { try { return localStorage.getItem(CHEER_KEY) === '1'; } catch { return false; } };
const unnamed = () => editor.document.document.nodes.length === 1 && editor.document.document.nodes[0].label === 'My mind map';
function rest() { // a long pause outlines the button; the first one in a visit also shows one quiet line. Nothing pops up.
  clearTimeout(stuckTimer); $('idea-stuck').classList.remove('nudge'); $('idea-cheer').hidden = true;
  stuckTimer = setTimeout(() => {
    if (unnamed()) return;
    $('idea-stuck').classList.add('nudge');
    if (!cheered && made >= 3 && !question && !document.hidden && !cheerOff()) { cheered = true; $('idea-cheer').hidden = false; }
  }, 20000);
}
function stuck() { // first tap turns the current idea around, the next one moves to the quietest other branch, and so on
  const { nodes } = editor.document.document, byId = new Map(nodes.map((n) => [n.id, n]));
  let node = byId.get(editor.selectedId); if (!node) return;
  if (asked % 2) {
    const top = (n) => { while (n.parentId != null && n.parentId !== editor.rootId) n = byId.get(n.parentId); return n; };
    const here = node.id === editor.rootId ? null : top(node).id, size = new Map();
    for (const n of nodes) if (n.id !== editor.rootId) size.set(top(n).id, (size.get(top(n).id) ?? 0) + 1);
    const other = nodes.filter((n) => n.parentId === editor.rootId && n.id !== here).sort((a, b) => size.get(a.id) - size.get(b.id))[0];
    node = other ?? byId.get(editor.rootId); editor.select(node.id); askedFor = node.id;
  }
  question = TURN[turns++ % TURN.length].replace('X', () => node.label); asked += 1;
  update(); reveal(); rest(); $('idea-input').focus();
}
function refreshIdeaBar() {
  const nodes = editor.document.document.nodes, selected = nodes.find((n) => n.id === editor.selectedId), blankMap = unnamed();
  if (askedFor !== editor.selectedId) { asked = 0; question = ''; askedFor = editor.selectedId; }
  $('idea-input').placeholder = blankMap ? 'What is the map about?' : 'Next idea, then Enter';
  $('idea-stuck').hidden = blankMap;
  $('app').classList.toggle('named', !blankMap);
  $('idea-after').textContent = blankMap || !selected ? '' : `Next idea follows “${selected.label}”.`;
  $('idea-new').hidden = blankMap || editor.selectedId === editor.rootId;
  $('idea-question').textContent = question; $('idea-question').hidden = !question;
  const used = new Set(nodes.filter((n) => n.parentId === editor.rootId).map((n) => n.label)), free = ANGLES.filter((a) => !used.has(a)), bar = $('idea-angles');
  bar.hidden = blankMap || editor.selectedId !== editor.rootId || !free.length;
  bar.replaceChildren(...free.map((a) => Object.assign(document.createElement('button'), { type: 'button', textContent: a })));
}
function follow() { // keep the whole map in view while it is readable, then keep the newest idea in view
  const whole = fitAll(), room = clearHeight();
  if (whole.scale >= .85) { glideViewTo({ ...whole, scale: Math.min(whole.scale, 1.15), ...centered(editor.layout.bounds, Math.min(whole.scale, 1.15)) }); return; }
  const n = editor.layout.nodesById[editor.selectedId], s = .85;
  glideViewTo({ ...view, scale: s, x: editor.layout.bounds.width * s <= size.width - 32 ? centered(editor.layout.bounds, s).x : Math.min(16 - editor.layout.bounds.x * s, size.width / 2 - (n.x + n.width / 2) * s), y: room * .65 - (n.y + n.height / 2) * s });
}
const centered = (b, s) => ({ x: size.width / 2 - (b.x + b.width / 2) * s, y: clearHeight() / 2 - (b.y + b.height / 2) * s });
function addIdea(text) {
  if (editor.editing) { announce('Save or cancel the current label edit first.'); return false; }
  if (unnamed()) { editor.select(editor.rootId); editor.beginEdit(); const named = editor.commitEdit(text); if (!named.ok) { editor.cancelEdit(); flash(named.error.message); return false; } switching = true; editor.setLayout('thread'); } // a stream of ideas reads downward
  else { const result = diag.time('edit addIdea', () => editor.addChild(text)); if (!result.ok) { flash(result.error.message); return false; } lastMade = editor.selectedId; }
  question = ''; asked = 0; made += 1; markChanged(); update(); follow(); rest(); return true;
}
// The floating bar (computers): drag it by "Move", or hide it to a small button. The browser remembers both.
const BAR_KEY = 'mind-mapper:bar:v1';
let barAt = null;
function setBar(at, small = $('idea-bar').classList.contains('small'), save = true) {
  const bar = $('idea-bar'); barAt = at;
  bar.classList.toggle('small', small); bar.classList.toggle('moved', !!at);
  $('idea-min').textContent = small ? 'Add ideas' : 'Hide'; $('idea-min').setAttribute('aria-expanded', String(!small));
  bar.style.left = bar.style.top = '';
  if (at && getComputedStyle(bar).position === 'absolute') {
    const host = bar.offsetParent?.getBoundingClientRect();
    if (host) { barAt = { x: Math.max(4, Math.min(at.x, host.width - bar.offsetWidth - 4)), y: Math.max(4, Math.min(at.y, host.height - bar.offsetHeight - 4)) }; bar.style.left = `${barAt.x}px`; bar.style.top = `${barAt.y}px`; }
  }
  if (save) { try { localStorage.setItem(BAR_KEY, JSON.stringify({ at: barAt, small })); } catch { /* this visit only */ } }
}
const barSpot = () => ({ x: $('idea-bar').offsetLeft, y: $('idea-bar').offsetTop });
$('idea-grip').onpointerdown = (event) => {
  if (event.button !== 0) return;
  event.preventDefault(); const grip = $('idea-grip'), from = barSpot(), x = event.clientX, y = event.clientY; grip.setPointerCapture(event.pointerId);
  grip.onpointermove = (e) => setBar({ x: from.x + e.clientX - x, y: from.y + e.clientY - y }, undefined, false);
  grip.onpointerup = grip.onpointercancel = () => { grip.onpointermove = grip.onpointerup = grip.onpointercancel = null; setBar(barAt); };
};
$('idea-grip').ondblclick = () => setBar(null);
$('idea-grip').onkeydown = (event) => {
  const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[event.key];
  if (!step) return;
  event.preventDefault(); const at = barSpot(); setBar({ x: at.x + step[0], y: at.y + step[1] });
};
$('idea-min').onclick = () => setBar(barAt, !$('idea-bar').classList.contains('small'));
try { const saved = JSON.parse(localStorage.getItem(BAR_KEY)); if (saved) setBar(saved.at, !!saved.small, false); } catch { /* starts in its usual place */ }
addEventListener('resize', () => { if (barAt) setBar(barAt, undefined, false); });
$('idea-bar').onsubmit = (event) => { event.preventDefault(); const text = $('idea-input').value.trim(); if (text && addIdea(text)) $('idea-input').value = ''; $('idea-input').focus(); };
$('idea-new').onpointerdown = $('idea-add').onpointerdown = $('idea-stuck').onpointerdown = $('idea-angles').onpointerdown = (event) => event.preventDefault(); // keeps the phone keyboard up
$('idea-input').oninput = rest;
$('idea-stuck').onclick = stuck;
$('idea-new').onclick = () => {
  if (editor.editing) { announce('Save or cancel the current label edit first.'); return; }
  editor.select(editor.rootId); update(); reveal(); rest(); announce('New chain: the next idea starts from the center.'); $('idea-input').focus();
};
$('idea-cheer-off').onclick = () => { try { localStorage.setItem(CHEER_KEY, '1'); } catch { /* this visit only */ } $('idea-cheer').hidden = true; $('idea-input').focus(); };
$('idea-angles').onclick = (event) => { const button = event.target.closest('button'); if (!button) return; editor.select(editor.rootId); addIdea(button.textContent); $('idea-input').focus(); };
$('add').onclick = () => { if (action('addChild')?.ok) { beginEdit(); fresh = true; } };
$('edit').onclick = beginEdit;
function deleteBranch() {
  if (editor.editing || !editor.selectedId || editor.selectedId === editor.rootId) return;
  const nodes = editor.document.document.nodes, kids = new Map(); for (const n of nodes) if (n.parentId != null) (kids.get(n.parentId) ?? kids.set(n.parentId, []).get(n.parentId)).push(n.id);
  let count = 0; const stack = [editor.selectedId]; while (stack.length) { const id = stack.pop(); count += 1; stack.push(...(kids.get(id) ?? [])); }
  const name = nodes.find((n) => n.id === editor.selectedId)?.label ?? 'Topic', short = [...name].length > 30 ? [...name].slice(0, 30).join('') + '…' : name;
  if (count > UNDO_NOTE_LIMIT && !window.confirm(`Delete this topic and its ${count - 1} sub-topics? You can undo this change.`)) return; // small branches go at once with an Undo note; big ones still ask
  if (action('deleteSelected')?.ok) showUndoNote(count === 1 ? `Deleted “${short}”.` : `Deleted “${short}” and ${count - 1} sub-${count === 2 ? 'topic' : 'topics'}.`);
}
const UNDO_NOTE_LIMIT = 20; let undoNoteTimer = 0;
let dotted = null; // the move just made, which can be swapped for a dotted line while nothing else has changed
function showUndoNote(text, move = null) {
  const note = $('undo-note'); dotted = move; $('undo-note-link').hidden = !move; note.classList.toggle('move', !!move); $('undo-note-link').textContent = move?.pairs?.length > 1 ? 'Keep old parents, add dotted lines' : 'Keep old parent, add dotted line'; note.querySelector('span').textContent = text; note.hidden = false; clearTimeout(undoNoteTimer); undoNoteTimer = setTimeout(() => { note.hidden = true; }, 10000);
}
$('undo-note-link').onclick = () => {
  const move = dotted; $('undo-note').hidden = true; clearTimeout(undoNoteTimer); canvas.focus({ preventScroll: true });
  if (!move || editor.studioVersion !== move.doc) { announce('The map has changed since that move. Use Undo.'); return; }
  if (!action('undo')?.ok) return;
  if (move.pairs) { editor.addLinks(move.pairs); markChanged(); update(); announce('Kept the old parents and added dotted lines. Ctrl+Z removes the lines.'); return; }
  if (!editor.crossLinks.some((l) => (l.from === move.from && l.to === move.to) || (l.from === move.to && l.to === move.from))) { const link = editor.addLink(move.from, move.to, 'related'); if (!link.ok) { flash(link.error.message); return; } }
  editor.select(move.from); markChanged(); update(); reveal(); announce('Kept the old parent and added a dotted line. Ctrl+Z removes the line.');
};
$('undo-note-button').onclick = () => { $('undo-note').hidden = true; clearTimeout(undoNoteTimer); action('undo'); canvas.focus({ preventScroll: true }); };
$('delete').onclick = deleteBranch;
$('undo').onclick = () => action('undo'); $('redo').onclick = () => action('redo');
$('layout').onchange = () => { switching = true; diag.time('layout switch', () => editor.setLayout($('layout').value)); glideViewTo(fitAll(), SWITCH_MS); update(); announce('Layout changed.'); };
$('fit').onclick = () => glideViewTo(fitAll());
$('read-selected').onclick = () => {
  const node = editor.layout.nodesById[editor.selectedId]; if (!node) return;
  glideViewTo(readView(node, size.width, size.height));
  announce('Selected topic at 100%. Pan or select another topic in the outline to keep reading.');
};
$('focus').onclick = () => { focusOn = !focusOn; $('focus').setAttribute('aria-pressed', String(focusOn)); announce(focusOn ? 'Focus on: the selected topic and its neighbors stay readable; other topics show as bars.' : 'Focus off.'); invalidate(); };
$('reset').onclick = () => glideViewTo(resetView(size.width, size.height));
for (const [id, factor] of [['zoom-in', 1.25], ['zoom-out', .8]]) $(id).onclick = () => { zoomSmooth({ x: size.width / 2, y: size.height / 2 }, factor); };
$('previous').onclick = () => { page -= 1; refreshOutline(); };
$('next').onclick = () => { page += 1; refreshOutline(); };
let tabLeaves = false; canvas.addEventListener('blur', () => { tabLeaves = false; });
$('app').addEventListener('keydown', (event) => {
  // An active edit owns Escape even when keyboard focus is on another app control.
  // Respect input composition and controls that already consumed the key.
  if (event.defaultPrevented || event.isComposing) return;
  if (editor.editing && event.key === 'Escape') { event.preventDefault(); cancelEdit(); return; }
  if (event.key === 'Escape' && studio.cancelLink()) { event.preventDefault(); return; }
  if (event.target.closest('textarea, input, select') || editor.editing) return;
  if ((event.ctrlKey || event.metaKey) && !event.altKey && ['z', 'y'].includes(event.key.toLowerCase())) {
    event.preventDefault(); action(event.key.toLowerCase() === 'y' || event.shiftKey ? 'redo' : 'undo'); return;
  }
  if (event.key === 'Escape' && gesture?.drag) { event.preventDefault(); endDrag(false); return; }
  if (event.key === 'Escape' && clearPicks()) { event.preventDefault(); announce('No topics picked.'); return; }
  if (!(event.target === canvas || event.target.closest('#outline'))) return;
  if (event.altKey && !event.ctrlKey && !event.metaKey && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault(); keyMove({ ArrowUp: 'earlier', ArrowDown: 'later', ArrowLeft: 'out', ArrowRight: 'in' }[event.key]); return;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) {
    event.preventDefault(); editor.navigate(event.key); update(); reveal();
    if (event.target !== canvas) refreshOutline(true);
  } else if (event.key === 'F2') { event.preventDefault(); beginEdit(); }
  else if (event.key === 'Enter') { event.preventDefault(); if (event.target === canvas) { if (action('addSibling')?.ok) { beginEdit(); fresh = true; } } else beginEdit(); }
  else if (event.key === 'Tab' && event.target === canvas && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
    if (tabLeaves) { tabLeaves = false; return; } // Escape, then Tab, moves on to the next control as usual
    event.preventDefault(); if (action('addChild')?.ok) { beginEdit(); fresh = true; }
  }
  else if (event.key === ' ' && event.target === canvas && !event.ctrlKey && !event.metaKey && !event.altKey && editor.selectedId) {
    event.preventDefault(); const id = editor.selectedId, name = editor.measurement(id)?.label ?? 'Topic', result = editor.toggleFold(id);
    if (!result.ok) flash(result.error.message); else { announce(result.folded ? `Folded ${name}: ${editor.hiddenCount(id)} topics hidden. Space shows them.` : `Showing the branch under ${name}.`); update(); reveal(); }
  }
  else if (event.key === 'Escape' && event.target === canvas) tabLeaves = true;
  else if (event.target === canvas && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey && editor.selectedId) { event.preventDefault(); beginEdit(event.key); }
  else if (event.key === 'Insert') { event.preventDefault(); if (action('addChild')?.ok) { beginEdit(); fresh = true; } }
  else if (event.key === 'Delete') { event.preventDefault(); deleteBranch(); }
});
studio = createStudio({ editLine: (id) => openLine(id), $, getEditor: () => editor, afterEdit: () => { markChanged(); update(); }, announce, showMap: () => { studio.setView('map'); update(true); reveal(); }, redraw: () => { resize(); invalidate(); } });
studio.refresh();
// Paste a list on the map: each line becomes a topic under the selected one; indentation makes sub-topics; one Undo takes it all back.
// A list copied out of this app pastes back exactly as it was.
const COPIED_KEY = 'mind-mapper:copied:v1';
const unix = (s) => s.replace(/\r\n?/g, '\n').replace(/\n+$/, '');
let copied = '';
try { copied = localStorage.getItem(COPIED_KEY) ?? ''; } catch { /* this visit only */ }
const readList = (text, options = {}) => parseOutline(text, options.mark === 'exact' || (!options.mark && copied && unix(text) === copied) ? { exact: true } : options);
function pasteIntoSelected(text, options) { // shared by Ctrl+V and the Paste a list box
  let { items, cut } = readList(text, options);
  // On a new, unnamed map a list with one top line names the center with it.
  if (unnamed() && items.length > 1 && items.filter((i) => i.depth === 0).length === 1) {
    editor.select(editor.rootId); editor.beginEdit();
    if (editor.commitEdit(items[0].label).ok) items = items.slice(1).map((i) => ({ depth: i.depth - 1, label: i.label })); else editor.cancelEdit();
  } if (!items.length) { flash('There is nothing to paste.'); return false; }
  const id = editor.selectedId, name = editor.measurement(id)?.label ?? 'the topic', result = editor.pasteList(id, items);
  if (!result.ok) { flash(result.error.message); return false; }
  markChanged(); if (editor.document.document.nodes.length <= 60) view = fitView(withLines(editor.layout, editor.crossLinks, editor.layoutMode === 'radial'), size.width, size.height); update(); reveal();
  announce(`Pasted ${result.added} ${result.added === 1 ? 'topic' : 'topics'} under “${name}”${cut ? ` (the first ${items.length} lines; the rest were left out)` : ''}. Ctrl+Z undoes it.`); return true;
}
document.addEventListener('paste', (event) => { // Ctrl+V on the map or outline (or with nothing focused)
  const where = document.activeElement ?? event.target; // Firefox reports the page body as the target, so use the focused element
  if (editor.editing || where.closest('textarea, input, select') || event.target.closest('textarea, input, select') || !(where === document.body || where === canvas || where.closest('#outline')) || !editor.selectedId) return;
  const text = event.clipboardData?.getData('text/plain') ?? ''; if (!text.trim()) return;
  event.preventDefault(); pasteIntoSelected(text);
});
const pasteDialog = $('paste-dialog');
const pasteMark = () => ({ mark: $('paste-mark').value === 'other' ? $('paste-other').value : $('paste-mark').value });
function previewPaste() {
  const { items, cut } = readList($('paste-text').value, pasteMark()), box = $('paste-preview'), head = document.createElement('p');
  head.textContent = items.length ? `${items.length} ${items.length === 1 ? 'topic' : 'topics'}${cut ? ' (the rest is left out)' : ''}` : 'Your topics show up here as you type or paste.';
  box.replaceChildren(head, ...items.map((item) => { const row = document.createElement('div'); row.textContent = item.label; row.style.marginLeft = `${Math.min(item.depth, 8) * 18}px`; return row; }));
}
function shiftPaste(by) { const box = $('paste-text'), next = shiftLines(box.value, box.selectionStart, box.selectionEnd, by); box.value = next.text; box.focus(); box.setSelectionRange(next.start, next.end); previewPaste(); }
$('paste-text').oninput = previewPaste; $('paste-other').oninput = previewPaste;
$('paste-mark').onchange = () => { $('paste-other').hidden = $('paste-mark').value !== 'other'; previewPaste(); };
$('paste-in').onclick = () => shiftPaste(1); $('paste-out').onclick = () => shiftPaste(-1);
$('paste-text').onkeydown = (event) => { if ((event.ctrlKey || event.metaKey) && (event.key === ']' || event.key === '[')) { event.preventDefault(); shiftPaste(event.key === ']' ? 1 : -1); } };
$('paste-list').onclick = () => { if (editor.editing) return; $('more-menu')?.removeAttribute('open'); $('paste-parent').textContent = `“${(editor.measurement(editor.selectedId)?.label ?? 'the selected topic').slice(0, 60)}”`; $('paste-text').value = ''; previewPaste(); pasteDialog.showModal(); $('paste-text').focus(); };
$('paste-cancel').onclick = () => pasteDialog.close();
$('paste-form').onsubmit = (event) => { event.preventDefault(); if (pasteIntoSelected($('paste-text').value, pasteMark())) { pasteDialog.close(); canvas.focus({ preventScroll: true }); } }; // focus the map so Ctrl+Z works at once
const pointers = new Map(); let gesture = null;
function local(event) { return screenToViewport({ x: event.clientX, y: event.clientY }, canvas.getBoundingClientRect()); }
function pair() { const points = Array.from(pointers.values()); return { center: { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 }, distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) }; }
canvas.onpointerdown = (event) => {
  viewGlide = null;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  if (editor.editing) {
    // Returning alone permits the browser's default pointer focus transfer.
    event.preventDefault(); $('label-input').focus({ preventScroll: true }); return;
  }
  canvas.focus({ preventScroll: true }); canvas.setPointerCapture(event.pointerId); pointers.set(event.pointerId, local(event));
  if (pointers.size === 1) {
    const cand = hitTest(editor.layout, local(event), view), isRoot = cand === editor.rootId;
    gesture = { start: local(event), base: { ...view }, moved: false, pinch: false, cand: cand && !isRoot ? cand : null, touch: event.pointerType !== 'mouse', drag: null, timer: 0 };
    if (event.shiftKey && !cand) gesture.box = { start: gesture.start, end: gesture.start };
    if (gesture.cand && gesture.touch) { const g = gesture; g.timer = setTimeout(() => { g.timer = 0; if (gesture === g && !g.moved && !g.pinch) { navigator.vibrate?.(12); startDrag(g, g.start); } }, 380); } // phones: press and hold to pick a topic up
  }
  if (pointers.size === 2) { if (gesture?.timer) clearTimeout(gesture.timer); if (gesture?.drag) endDrag(false); const info = pair(); gesture = { ...gesture, cand: null, drag: null, pinch: true, base: { ...view }, ...info }; }
};
canvas.onpointermove = (event) => {
  if (!pointers.has(event.pointerId) || !gesture) return;
  const point = local(event); pointers.set(event.pointerId, point);
  if (pointers.size === 2) {
    const info = pair(); view = pan(zoomView(gesture.base, gesture.center, info.distance / Math.max(1, gesture.distance)), info.center.x - gesture.center.x, info.center.y - gesture.center.y); invalidate();
  } else if (!gesture.pinch) {
    const dx = point.x - gesture.start.x, dy = point.y - gesture.start.y;
    if (gesture.drag) { moveDrag(point); return; }
    if (gesture.box) { gesture.box.end = point; if (Math.hypot(dx, dy) > 8) gesture.moved = true; invalidate(); return; }
    if (Math.hypot(dx, dy) > 8) { gesture.moved = true; if (gesture.timer) { clearTimeout(gesture.timer); gesture.timer = 0; } }
    if (gesture.moved && gesture.cand && !gesture.touch) { startDrag(gesture, point); return; } // mouse: dragging a topic moves it; dragging empty space still pans
    if (gesture.moved) { view = pan(gesture.base, dx, dy); invalidate(); }
  }
};
// ---- Drag to move: a ghost follows the pointer, the landing spot is shown before you let go, and the drop is one Undo step.
let dragLayer = null;
function dragParts() {
  if (!dragLayer) { dragLayer = $('drag-layer'); dragLayer.innerHTML = '<div class="drag-ghost"></div><div class="drop-mark"></div>'; }
  return { ghost: dragLayer.children[0], mark: dragLayer.children[1] };
}
// ---- Picking several topics: Shift or Ctrl and click, Shift and drag a box, or the "Pick several" button (phones too).
const picked = new Set();
let picking = false;
function pickChanged(say = true) {
  $('pick').textContent = picking ? `Done (${picked.size})` : 'Pick several'; $('pick').setAttribute('aria-pressed', String(picking));
  if (say) announce(picked.size ? `${picked.size} ${picked.size === 1 ? 'topic' : 'topics'} picked. Drag any of them to move them all.` : 'No topics picked.');
  invalidate();
}
function togglePick(id) { if (picked.has(id)) picked.delete(id); else if (id !== editor.rootId) picked.add(id); pickChanged(); }
function clearPicks() { if (!picked.size && !picking) return false; picked.clear(); picking = false; pickChanged(false); return true; }
function placePicks() {
  const layer = $('pick-layer'), rings = [];
  for (const id of picked) {
    const r = editor.layout.nodesById[id]; if (!r) { picked.delete(id); continue; }
    const a = worldToViewport({ x: r.x, y: r.y }, view), ring = document.createElement('div'); ring.className = 'pick-ring';
    Object.assign(ring.style, { left: `${a.x - 4}px`, top: `${a.y - 4}px`, width: `${r.width * view.scale + 8}px`, height: `${r.height * view.scale + 8}px` }); rings.push(ring);
  }
  if (gesture?.box) { const { start, end } = gesture.box, ring = document.createElement('div'); ring.className = 'pick-box'; Object.assign(ring.style, { left: `${Math.min(start.x, end.x)}px`, top: `${Math.min(start.y, end.y)}px`, width: `${Math.abs(end.x - start.x)}px`, height: `${Math.abs(end.y - start.y)}px` }); rings.push(ring); }
  layer.replaceChildren(...rings);
}
function pickBox({ start, end }) {
  const a = viewportToWorld({ x: Math.min(start.x, end.x), y: Math.min(start.y, end.y) }, view), b = viewportToWorld({ x: Math.max(start.x, end.x), y: Math.max(start.y, end.y) }, view);
  for (const [id, r] of Object.entries(editor.layout.nodesById)) if (id !== editor.rootId && r.x < b.x && r.x + r.width > a.x && r.y < b.y && r.y + r.height > a.y) picked.add(id);
  pickChanged();
}
function dropGroup(d) {
  if (d.free) {
    const box = editor.layout.nodesById[d.id], dx = d.free.x - box.x, dy = d.free.y - box.y;
    editor.placeMany(d.ids.map((id) => { const r = editor.layout.nodesById[id]; return [id, r.x + dx, r.y + dy]; }));
    markChanged(); announce(`Placed ${d.ids.length} topics. Ctrl+Z undoes it.`); update(); return;
  }
  const nodes = editor.document.document.nodes, to = d.target.parentId, where = nodes.find((n) => n.id === to).label, was = new Map(nodes.map((n) => [n.id, n.parentId]));
  const result = editor.moveTopics(d.ids, to);
  if (!result.ok) { flash(result.error.message); return; }
  if (!result.changed) { announce('They are already there. Nothing moved.'); return; }
  clearPicks(); markChanged(); update(); reveal();
  const n = result.moved.length, short = [...where].length > 30 ? [...where].slice(0, 30).join('') + '…' : where;
  announce(`Moved ${n} ${n === 1 ? 'topic' : 'topics'} under “${where}”. Ctrl+Z undoes it.`);
  showUndoNote(`Moved ${n} ${n === 1 ? 'topic' : 'topics'} under “${short}”.`, { pairs: result.moved.map((id) => [id, to]), doc: editor.studioVersion });
}
function startDrag(g, point) {
  const box = editor.layout.nodesById[g.cand], held = viewportToWorld(g.start, view);
  const ids = picked.has(g.cand) ? editor.tops(picked) : null, group = ids && ids.length > 1 ? ids : null;
  if (!picked.has(g.cand)) clearPicks();
  g.drag = { id: group && !group.includes(g.cand) ? group[0] : g.cand, ids: group, target: null, free: null, grab: { x: held.x - box.x, y: held.y - box.y } }; g.moved = true; editor.select(g.cand); update();
  const node = editor.document.document.nodes.find((n) => n.id === g.cand), { ghost } = dragParts();
  ghost.textContent = group ? `${group.length} topics` : [...node.label].length > 40 ? [...node.label].slice(0, 40).join('') + '…' : node.label; dragLayer.hidden = false; ghost.hidden = false;
  announce(`Picked up ${node.label}. Move it over a topic, then let go. Escape cancels.`); moveDrag(point);
}
const EDGE = 48, EDGE_SPEED = 10; // dragging a topic near the map edge pans the map toward it, so far-away targets stay reachable
function edgeScroll() {
  const d = gesture?.drag; if (!d) return; d.raf = 0; const p = d.point; if (!p) return;
  const dx = p.x < EDGE ? EDGE_SPEED * (1 - p.x / EDGE) : p.x > size.width - EDGE ? -EDGE_SPEED * (1 - (size.width - p.x) / EDGE) : 0;
  const dy = p.y < EDGE ? EDGE_SPEED * (1 - p.y / EDGE) : p.y > size.height - EDGE ? -EDGE_SPEED * (1 - (size.height - p.y) / EDGE) : 0;
  if (!dx && !dy) return;
  view = pan(view, dx, dy); invalidate(); moveDrag(p, true); d.raf = requestAnimationFrame(edgeScroll);
}
function moveDrag(point, fromScroll) {
  const { ghost, mark } = dragParts(), d = gesture.drag, vertical = (hit) => /top|bottom/.test(editor.layoutMode) || (/columns|timeline/.test(editor.layoutMode) && hit.parentId === editor.rootId);
  d.point = point; if (!fromScroll && !d.raf) d.raf = requestAnimationFrame(edgeScroll);
  ghost.style.transform = `translate(${Math.round(point.x + 18)}px, ${Math.round(point.y + 26)}px)`;
  let t = dropTarget(editor.layout, editor.document.document.nodes, d.id, viewportToWorld(point, view), vertical);
  if (d.ids && t) { // a group only goes onto a topic, never into its own branches
    const parent = new Map(editor.document.document.nodes.map((n) => [n.id, n.parentId])); let inside = false;
    for (let at = t.parentId; at !== null && at !== undefined; at = parent.get(at)) if (d.ids.includes(at)) inside = true;
    t = t.kind !== 'child' || inside ? null : { ...t, noop: d.ids.every((id) => parent.get(id) === t.parentId) };
  }
  d.target = t && !t.noop ? t : null;
  mark.className = 'drop-mark'; mark.hidden = false; d.free = null;
  const nodes = editor.document.document.nodes, say = $('place-say'); say.hidden = false;
  say.style.transform = `translate(${Math.round(Math.max(8, Math.min(point.x - 60, size.width - 210)))}px, ${Math.round(Math.max(8, point.y - 74))}px)`;
  if (!t) {
    const w = viewportToWorld(point, view), box = editor.layout.nodesById[d.id]; d.free = { x: w.x - d.grab.x, y: w.y - d.grab.y };
    const a = worldToViewport(d.free, view); mark.classList.add('free'); ghost.hidden = true; say.textContent = d.ids ? `Let go to place ${d.ids.length} topics` : 'Let go to place it here';
    Object.assign(mark.style, { left: `${a.x}px`, top: `${a.y}px`, width: `${box.width * view.scale}px`, height: `${box.height * view.scale}px` });
    mark.textContent = ghost.textContent; return;
  }
  mark.textContent = ''; ghost.hidden = false;
  const name = nodes.find((n) => n.id === (t.kind === 'child' ? t.parentId : t.targetId))?.label ?? '';
  say.textContent = t.noop ? 'Stays where it was' : t.kind === 'child' ? `Move under “${name.slice(0, 24)}”` : `Join ${t.kind} “${name.slice(0, 24)}”`;
  if (t.kind === 'child') {
    const a = worldToViewport({ x: t.rect.x, y: t.rect.y }, view); mark.classList.add('inside');
    Object.assign(mark.style, { left: `${a.x - 5}px`, top: `${a.y - 5}px`, width: `${t.rect.width * view.scale + 10}px`, height: `${t.rect.height * view.scale + 10}px` });
  } else {
    const a = worldToViewport({ x: t.line.x1, y: t.line.y1 }, view), b = worldToViewport({ x: t.line.x2, y: t.line.y2 }, view); const flat = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    mark.classList.add('line', flat ? 'flat' : 'tall');
    Object.assign(mark.style, { left: `${Math.min(a.x, b.x) - (flat ? 0 : 2)}px`, top: `${Math.min(a.y, b.y) - (flat ? 2 : 0)}px`, width: flat ? `${Math.abs(b.x - a.x)}px` : '4px', height: flat ? '4px' : `${Math.abs(b.y - a.y)}px` });
  }
  if (t.noop) mark.classList.add('same');
}
function endDrag(drop) {
  const d = gesture?.drag; if (!d) return; if (d.raf) cancelAnimationFrame(d.raf); gesture.drag = null; if (gesture.timer) clearTimeout(gesture.timer);
  if (dragLayer) dragLayer.hidden = true;
  $('place-say').hidden = true;
  if (drop && d.ids && (d.free || d.target)) { dropGroup(d); return; }
  if (drop && d.free) { editor.place(d.id, d.free.x, d.free.y); markChanged(); announce('Placed. It stays here until you tidy it. Ctrl+Z undoes it.'); update(); return; }
  if (!drop || !d.target) { announce(drop ? 'Dropped where it already was. Nothing moved.' : 'Move canceled.'); return; }
  const nodes = editor.document.document.nodes, label = (id) => nodes.find((n) => n.id === id).label;
  const moved = label(d.id), where = label(d.target.parentId), kind = d.target.kind, was = nodes.find((n) => n.id === d.id).parentId;
  const result = editor.moveTopic(d.id, d.target.parentId, d.target.index);
  if (!result.ok) { flash(result.error.message); return; }
  announce(kind === 'child' ? `Moved “${moved}” under “${where}”. Ctrl+Z undoes it.` : `Moved “${moved}” ${kind} “${label(d.target.targetId)}”. Ctrl+Z undoes it.`); markChanged(); update(); reveal();
  if (was !== d.target.parentId) showUndoNote(`Moved under “${[...where].length > 30 ? [...where].slice(0, 30).join('') + '…' : where}”.`, { from: d.id, to: d.target.parentId, doc: editor.studioVersion });
}
function keyMove(step) {
  const id = editor.selectedId, to = id && keyboardMove(editor.document.document.nodes, id, step);
  if (!to) { announce('It cannot move that way.'); return; }
  const result = editor.moveTopic(id, to.parentId, to.index);
  if (!result.ok) { flash(result.error.message); return; }
  announce(`Moved ${step === 'in' ? 'under the topic above' : step === 'out' ? 'out beside its parent' : step}. Ctrl+Z undoes it.`); markChanged(); update(); reveal();
}
// ---- A dotted line's words and look: tap the line (or "Edit" beside it in Topic details).
function lineAt(point) {
  const world = viewportToWorld(point, view), nodes = editor.layout.nodesById;
  return editor.crossLinks.find((l) => nodes[l.from] && nodes[l.to] && nearRoute(routeLink(nodes, l, editor.crossLinks), world.x, world.y, 10 / view.scale));
}
let lineId = null;
function openLine(id) {
  const l = editor.crossLinks.find((x) => x.id === id); if (!l || editor.editing) return;
  lineId = id; const name = (n) => editor.measurement(n)?.label ?? '';
  $('line-ends').textContent = `${name(l.from)} and ${name(l.to)}`;
  $('line-text').value = l.label && l.label !== l.type ? l.label : '';
  $('line-dash').value = l.style?.dash ?? 0; $('line-weight').value = l.style?.weight ?? 0; $('line-color').value = l.style?.color ?? 0;
  $('line-all').checked = !!l.style?.all; $('line-all').parentElement.hidden = l.type !== 'related';
  $('line-say').textContent = ''; $('line-dialog').showModal();
}
$('line-form').onsubmit = (event) => {
  event.preventDefault();
  const look = { text: $('line-text').value, dash: +$('line-dash').value, weight: +$('line-weight').value, color: +$('line-color').value };
  const result = editor.setLine(lineId, look, $('line-all').checked);
  if (!result.ok) { $('line-say').textContent = result.error.message; return; }
  $('line-dialog').close(); markChanged(); update(); announce('Line changed. Ctrl+Z undoes it.');
};
$('line-cancel').onclick = () => $('line-dialog').close();
$('line-remove').onclick = () => { const result = editor.removeLink(lineId); $('line-dialog').close(); if (!result.ok) { flash(result.error.message); return; } markChanged(); update(); announce('Line removed. Ctrl+Z brings it back.'); };
function release(event, cancel = false) {
  if (!pointers.has(event.pointerId)) return;
  if (gesture?.drag) endDrag(!cancel);
  if (gesture?.timer) { clearTimeout(gesture.timer); gesture.timer = 0; }
  if (gesture?.box && gesture.moved) { const box = gesture.box; gesture.box = null; if (!cancel) pickBox(box); invalidate(); }
  if (!cancel && pointers.size === 1 && gesture && !gesture.pinch && !gesture.moved) {
    const onTopic = hitTest(editor.layout, local(event), view), line = !onTopic && lineAt(local(event));
    if (line) { openLine(line.id); pointers.delete(event.pointerId); if (!pointers.size) gesture = null; return; }
    const adding = picking || event.shiftKey || event.ctrlKey || event.metaKey;
    if (adding && onTopic) {
      if (!picked.size && !picking && editor.selectedId && editor.selectedId !== editor.rootId && editor.selectedId !== onTopic) picked.add(editor.selectedId); // the topic already selected counts
      togglePick(onTopic); editor.select(onTopic); update(); pointers.delete(event.pointerId); if (!pointers.size) gesture = null; return;
    }
    if (!adding) clearPicks();
    editor.select(onTopic); update();
    const selected = editor.document.document.nodes.find((n) => n.id === editor.selectedId);
    announce(selected ? `Selected ${selected.label}` : 'Selection cleared.');
  }
  pointers.delete(event.pointerId); if (!pointers.size) gesture = null;
}
canvas.onpointerup = (event) => release(event);
canvas.onpointercancel = (event) => release(event, true);
canvas.onlostpointercapture = (event) => release(event, true);
canvas.ondblclick = (event) => {
  if (editor.editing || $('line-dialog').open) return;
  const hit = hitTest(editor.layout, local(event), view);
  if (hit) { editor.select(hit); update(); beginEdit(); return; }
  // Double-click on empty space: a new topic beside the last one made (same parent); with none yet, a child of the center.
  const beside = lastMade && lastMade !== editor.rootId && editor.layout.nodesById[lastMade] ? lastMade : null;
  editor.select(beside || editor.rootId); update();
  if (action(beside ? 'addSibling' : 'addChild')?.ok) { beginEdit(); fresh = true; }
};
canvas.addEventListener('wheel', (event) => { event.preventDefault(); if (editor.editing) return; const dy = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 300 : 1); const pinch = event.ctrlKey, limit = pinch ? 30 : 150; zoomSmooth(local(event), Math.exp(-Math.max(-limit, Math.min(limit, dy)) * (pinch ? .011 : .003))); }, { passive: false }); // Firefox mouse wheels report lines, not pixels; a touchpad pinch arrives as small Ctrl+wheel steps, so it gets a stronger factor
function resize() {
  const rect = canvas.getBoundingClientRect(); const next = canvasSize(rect.width, rect.height, window.devicePixelRatio);
  if (size && next.pixelWidth === size.pixelWidth && next.pixelHeight === size.pixelHeight && next.dpr === size.dpr && next.width === size.width && next.height === size.height) return;
  const old = size; size = next; canvas.width = size.pixelWidth; canvas.height = size.pixelHeight;
  view = old ? pan(view, (size.width - old.width) / 2, (size.height - old.height) / 2) : fitView(withLines(editor.layout, editor.crossLinks, editor.layoutMode === 'radial'), size.width, size.height);
  invalidate();
}
new ResizeObserver(resize).observe(stage); window.addEventListener('resize', resize);
function watchDpr() { const media = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`); media.addEventListener('change', () => { resize(); watchDpr(); }, { once: true }); }
watchDpr(); resize(); update();

// ---- Compact phone menu, numbered branch colors, welcome card, shortcut hints and entrance motion.
var ready = false; // update() first runs before this section is set up
const enterAt = new Map(); let knownIds = null; const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let focusOn = false, focusKey = null, focusSet = null;
// Focus: the selected topic, its parent, children and linked topics stay readable; everything else shrinks to bars. Cached per selection and layout so panning stays cheap.
function focusIds() {
  const layout = editor.layout, links = editor.crossLinks;
  if (!focusSet || focusKey.id !== editor.selectedId || focusKey.layout !== layout || focusKey.links !== links) {
    const id = editor.selectedId, nb = id ? neighborsOf(editor, id) : { parent: null, children: [], linked: [] };
    focusSet = new Set(id ? [id, nb.parent, ...nb.children, ...nb.linked.map((l) => l.id)] : []); focusKey = { id, layout, links };
  }
  return focusSet;
}
function drawOptions() {
  const out = {};
  if (focusOn && editor.selectedId) out.focus = focusIds();
  out.branchColors = BRANCH_COLORS[theme];
  if (enterAt.size) {
    const now = performance.now(), map = new Map();
    for (const [id, t0] of enterAt) { const p = Math.min(1, (now - t0) / 180); if (p >= 1) enterAt.delete(id); else map.set(id, 1 - (1 - p) * (1 - p)); }
    if (map.size) { out.enter = map; requestAnimationFrame(invalidate); }
  }
  return out;
}
const moved = [];
function placeMoreMenu() {
  const narrow = matchMedia('(max-width: 700px)').matches;
  let menu = $('more-menu');
  if (narrow && !menu) {
    menu = document.createElement('details'); menu.id = 'more-menu'; menu.className = 'more-menu';
    menu.innerHTML = '<summary>More</summary><div class="more-list"></div>'; document.querySelector('.toolbar').append(menu);
    for (const el of [document.querySelector('.layout-pick'), $('paste-list'), $('delete'), $('undo'), $('redo'), $('theme')]) { const ph = document.createComment('slot'); el.replaceWith(ph); moved.push([el, ph]); menu.lastChild.append(el); }
  } else if (!narrow && menu) { for (const [el, ph] of moved.splice(0)) ph.replaceWith(el); menu.remove(); }
}
function refreshExtras() {
  if (!ready) return;
  if (!calm) {
    const nodes = editor.layout.nodesById; // the previous layout's table is kept as the "known" set: no 50,000-entry copy per update
    if (knownIds) for (const id in nodes) if (!(id in knownIds)) enterAt.set(id, performance.now());
    knownIds = nodes;
  }
  {
    let count = 0; for (const id in editor.layout.nodesById) if (++count > 1) break;
    const show = count === 1 && !editor.editing;
    $('welcome').hidden = !show;
    if (show && size && size.width) { // keep the center topic clear of the card: center it in the space above the card
      const node = editor.layout.nodesById[editor.rootId], free = size.height - $('welcome').firstElementChild.offsetHeight - 28;
      view = { ...view, x: size.width / 2 - (node.x + node.width / 2) * view.scale, y: Math.max(40, free / 2) - (node.y + node.height / 2) * view.scale };
    }
  }
  {
    const byNode = branchIndexes(editor.layout.structuralEdges); // cached for this layout; a big map fills it in slices while opening
    for (const button of $('outline').children) {
      const index = byNode.get(button.dataset.nodeId);
      if (index === undefined) { button.removeAttribute('data-branch'); continue; }
      button.dataset.branch = String(index + 1); button.style.setProperty('--branch', BRANCH_COLORS[theme][index % 6]);
      button.setAttribute('aria-label', `Branch ${index + 1}: ${button.textContent}`);
      if (!button.querySelector('.branch-no')) { const tag = document.createElement('span'); tag.className = 'branch-no'; tag.setAttribute('aria-hidden', 'true'); tag.textContent = `${index + 1} · `; button.prepend(tag); }
    }
  }
}
{
  $('welcome-add').onclick = () => { editor.select(editor.rootId); update(); if (action('addChild')?.ok) { beginEdit(); fresh = true; } };
  $('welcome-paste').onclick = () => { editor.select(editor.rootId); update(); $('paste-list').click(); };
  $('welcome-open').onclick = () => $('open').click();
  $('welcome-rename').onclick = () => { editor.select(editor.rootId); update(); beginEdit(); };
}
{
  $('add').title = 'Add child (Tab or Insert)'; $('edit').title = 'Edit label (F2, or just start typing)'; $('delete').title = 'Delete branch (Delete)'; $('undo').title = 'Undo (Ctrl+Z)'; $('redo').title = 'Redo (Ctrl+Y)';
}
if (restored?.ok && restored.document.document.nodes.length > 1) flash('This is your last map, saved in this browser. File, then New, starts fresh.');
// Phones: the map and the typing box fill exactly what is left under the menus.
const fitColumn = () => document.documentElement.style.setProperty('--above', `${Math.round(document.querySelector('.map-column').getBoundingClientRect().top + scrollY)}px`);
addEventListener('resize', fitColumn);
ready = true; placeMoreMenu(); fitColumn(); addEventListener('resize', () => { placeMoreMenu(); refreshExtras(); invalidate(); }); refreshExtras(); invalidate();
if (location.hash === '#test-hooks') window.__mm = { get editor() { return editor; }, get view() { return view; }, get glide() { return glide; }, get calm() { return calm; } }; // lets the browser checks find topics on the canvas; does nothing otherwise
// A map too big for the small box is restored from the large database once the page is ready (only if nothing has been changed meanwhile).
function holdSaving(why) {
  restoring = false; held = true; clearTimeout(saveTimer);
  $('save-note').textContent = 'Autosave is paused';
  diag.logError('autosave', 'The saved map could not be read from browser storage.', why);
  if (restored?.ok) $('held-say').textContent = 'This browser did not open its storage. The map shown may not be your latest one. Nothing is being saved, so your saved map stays as it is. Keeping this map or starting a new one replaces your saved map.';
  $('held-keep').hidden = !restored?.ok;
  if (tab !== 'twin') $('held-dialog').showModal();
}
function endHold() { held = false; $('held-dialog').close(); }
$('held-retry').onclick = () => location.reload();
$('held-new').onclick = () => { endHold(); openToken += 1; replaceMap(blank(), 'New map started.'); };
$('held-keep').onclick = () => { endHold(); dirty = true; saveTimer = setTimeout(flushAutosave, 0); };
$('held-dialog').addEventListener('cancel', (event) => event.preventDefault());
$('held-dialog').addEventListener('close', () => { if (held && tab !== 'twin') $('held-dialog').showModal(); });
// The large database is checked once the page is ready: it may hold a newer copy than the small box, or the only one.
if (restoring) {
  // A database that never answers counts as one that could not be read.
  const slow = setTimeout(() => { if (restoring) holdSaving('no answer in 10 seconds'); }, 10000);
  checkAutosave(storage, bigStore, nextTask).then(({ found, failed, move }) => {
    clearTimeout(slow);
    if (!restoring) return; // New or a successful Open replaced the map meanwhile (a failed Open leaves this check running)
    if (failed) { holdSaving('the database did not open'); return; }
    restoring = false;
    if (move && saveTimer === null) { saveTimer = setTimeout(flushAutosave, 0); }
    if (!found) return;
    if (!found.ok) { $('save-note').textContent = 'Browser autosave could not be read · open a saved file'; return; }
    if (editor.editing) cancelEdit();
    replaceMap(found, 'Restored your last map from this browser.');
  }, (error) => { clearTimeout(slow); if (restoring) holdSaving(String(error?.message ?? error)); });
}

// ---- Two tabs: only one is in charge of the map saved in this browser (TabGuard from JS-modules).
function lockOut() {
  if (editor.editing) $('editor').requestSubmit(); // keep what was being typed on a topic
  if (saveTimer !== null && tab === 'lead') flushAutosave(); // the last change is stored before this tab goes quiet
  tab = 'twin'; clearTimeout(saveTimer);
  const unsaved = dirty && /fail|unavailable/.test($('save-note').textContent); // nothing but this tab holds those changes
  for (const d of document.querySelectorAll('dialog[open]')) if (d.id !== 'twin-dialog') d.close();
  $('twin-say').textContent = 'This map is open in another tab. This tab is paused so neither one can write over the other. Carry on there, or use this tab instead.';
  $('twin-save').hidden = !unsaved;
  if (!$('twin-dialog').open) $('twin-dialog').showModal();
}
const twinGuard = TabGuard.start({
  name: 'mind-mapper-open', backForwardCache: true,
  onClaimed: () => { if (tab === 'wait') tab = 'lead'; },
  onUnavailable: () => { tab = 'lead'; },
  onTwin: lockOut,
  onFree: () => { $('twin-say').textContent = 'The other tab is closed. Press Use this tab to carry on with the latest saved map.'; },
  onTakeOver: () => { $('twin-say').textContent = 'Opening the latest saved map…'; setTimeout(() => location.reload(), 600); }, // the other tab gets a moment to finish storing
});
if (!twinGuard.supported) tab = 'lead';
$('twin-use').onclick = () => twinGuard.takeOver();
$('twin-save').onclick = () => $('save').click();
$('twin-dialog').addEventListener('cancel', (event) => event.preventDefault());
$('twin-dialog').addEventListener('close', () => { if (tab === 'twin') $('twin-dialog').showModal(); });
$('pick').onclick = () => { if (picking) clearPicks(); else { picking = true; if (editor.selectedId && editor.selectedId !== editor.rootId) picked.add(editor.selectedId); pickChanged(); } };

// The logo is the center topic's color ring. The tab icon is made here from the one in the header, so the page stays one file with no linked parts.
const logo = document.querySelector('svg.logo');
if (logo) {
  const icon = document.createElement('link'); icon.rel = 'icon'; icon.type = 'image/svg+xml';
  icon.href = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="${'http:/' + '/www.w3.org/2000/svg'}" viewBox="0 0 64 64">${logo.innerHTML}</svg>`);
  document.head.append(icon);
}
