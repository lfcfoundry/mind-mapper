// Export a version 2 map as JSON Canvas 1.0 (Obsidian's open format: text cards and arrows on a 2D board).
// One-way: the file keeps what the format can hold (cards, positions, colors by kind, arrows with words). Mind Mapper's own file stays the full record.
const KIND_COLOR = { idea: undefined, claim: '5', question: '3', source: '6' }; // JSON Canvas preset colors: cyan, yellow, purple
const KIND_WORD = { claim: 'Claim', question: 'Question', source: 'Source' };
const TYPE_WORD = { supports: 'supports', contradicts: 'contradicts', causes: 'causes', related: 'related to' };

const SIDES = {
  'left-to-right': ['right', 'left'], 'right-to-left': ['left', 'right'],
  'top-to-bottom': ['bottom', 'top'], 'bottom-to-top': ['top', 'bottom'],
};

function sideToward(R, a, b) { // the side of box a that faces box b (radial layout and typed links); R holds x, y, width, height per card
  const dx = (R[4 * b] + R[4 * b + 2] / 2) - (R[4 * a] + R[4 * a + 2] / 2), dy = (R[4 * b + 1] + R[4 * b + 3] / 2) - (R[4 * a + 1] + R[4 * a + 3] / 2);
  return Math.abs(dx) * R[4 * a + 3] >= Math.abs(dy) * R[4 * a + 2] ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top');
}

function cardText(item, quotes) {
  const lines = [item.text];
  if (KIND_WORD[item.kind] || item.status) lines.push('', [KIND_WORD[item.kind], item.status && `status: ${item.status}`].filter(Boolean).join(' · '));
  if (item.note) lines.push('', item.note);
  for (const q of quotes.get(item.id) ?? []) lines.push('', `> ${q.text.split('\n').join('\n> ')}`, q.where ? `> (${q.where})` : '');
  return lines.join('\n').replace(/\n+$/, '');
}

// A "view" is what the writer reads: { direction, boxes, nodes: [{id,label,parentId,...}], relationships: [{id,sourceId,targetId,label,direction}],
// item(id) -> {kind,note,status}, link(id) -> {type,label,direction}, home(id) -> id of the branch line, quotes: [] }.
// viewFromEditor reads the live editor without building a whole version 2 copy first (that copy is one long block on a big map).
export function viewFromEditor(editor, sidecar) {
  const v1 = editor.document.document;
  return { direction: editor.layout.direction, boxes: editor.layout.nodesById, title: v1.title, nodes: v1.nodes, relationships: v1.relationships,
    item: (id) => sidecar.items.get(id), link: (id) => sidecar.links.get(id), home: (id) => sidecar.homes.get(id), quotes: sidecar.quotes ?? [] };
}
export function viewFromModel(model, layout) { // a version 2 map plus a layout (used by tests and small maps)
  const d = model.document, items = new Map(d.items.map((i) => [i.id, i])), typed = d.links.filter((l) => l.type !== 'contains');
  const parentOf = new Map(), homes = new Map();
  for (const l of d.links) if (l.type === 'contains') { parentOf.set(l.to, l.from); homes.set(l.to, l.id); }
  return { direction: layout.direction, boxes: layout.nodesById, title: d.title,
    nodes: d.items.map((i) => ({ id: i.id, label: i.text, parentId: parentOf.get(i.id) ?? null })),
    relationships: typed.map((l) => ({ id: l.id, sourceId: l.from, targetId: l.to })),
    item: (id) => items.get(id), link: (id) => typed.find((l) => l.id === id), home: (id) => homes.get(id), quotes: d.quotes ?? [] };
}

// Card size for the words a card really carries: a card with a kind line, status, note or quote is widened to the app's widest label box
// and made tall enough for its lines (about 9 px a letter, 22 px a line), so another app does not cut the text off.
const CARD_WIDTH = 252, LINE = 22, PAD = 28, LETTER = 9, GAP = 12;
export function cardHeightFor(text, width) {
  const perLine = Math.max(4, Math.floor((width - 32) / LETTER)); let lines = 0;
  for (const paragraph of text.split('\n')) lines += Math.max(1, Math.ceil([...paragraph].reduce((n, c) => n + (c.codePointAt(0) > 0x2e7f ? 2 : 1), 0) / perLine));
  return lines * LINE + PAD;
}

// Cards that grew can land on a neighbor: each card, in file order, moves down until it clears every card placed before it.
// A grid of 256 px cells keeps the check fast on 50,000 cards; nothing else about the map changes.
function* clearOverlaps(R, count, shouldYield) {
  const CELL = 256, grid = new Map(), key = (cx, cy) => cx * 4194304 + cy;
  for (let i = 0; i < count; i++) {
    const x = R[4 * i], w = R[4 * i + 2], h = R[4 * i + 3]; let moved = true;
    while (moved) {
      moved = false; const y = R[4 * i + 1], x0 = Math.floor(x / CELL), x1 = Math.floor((x + w) / CELL), y0 = Math.floor(y / CELL), y1 = Math.floor((y + h) / CELL);
      for (let cx = x0; cx <= x1 && !moved; cx++) for (let cy = y0; cy <= y1 && !moved; cy++) for (const o of grid.get(key(cx, cy)) ?? []) {
        if (x < R[4 * o] + R[4 * o + 2] + GAP && R[4 * o] < x + w + GAP && y < R[4 * o + 1] + R[4 * o + 3] + GAP && R[4 * o + 1] < y + h + GAP) { R[4 * i + 1] = R[4 * o + 1] + R[4 * o + 3] + GAP; moved = true; break; }
      }
    }
    const y = R[4 * i + 1];
    for (let cx = Math.floor(x / CELL); cx <= Math.floor((x + w) / CELL); cx++) for (let cy = Math.floor(y / CELL); cy <= Math.floor((y + h) / CELL); cy++) {
      const k = key(cx, cy); const list = grid.get(k); if (list) list.push(i); else grid.set(k, [i]);
    }
    if (shouldYield()) yield;
  }
}

// Built in steps: the generator yields whenever shouldYield() says the short slice is used up, so a big map never holds the page.
// Each card and arrow is one line of JSON, turned into bytes in small pieces as it is written (one big pile of strings handed to the Blob at the end held the page 44 ms at 50,000 topics).
// Card boxes live in one number array and card text is made again when it is written, so almost nothing stays alive between slices (that kept the browser's memory cleanup short).
function* canvasGenerator(view, shouldYield, asBlobs) {
  const boxes = view.boxes; if (!view.nodes || !boxes) return { ok: false, message: 'There is no map to export.' };
  const quotes = new Map();
  for (const q of view.quotes) { const list = quotes.get(q.sourceId) ?? []; list.push(q); quotes.set(q.sourceId, list); }
  const pair = SIDES[view.direction], parts = [], encoder = new TextEncoder(); let group = [], groupSize = 0, count = 0, buffer = '', grew = 0;
  const emit = (text) => { buffer += text; if (buffer.length > 24000) { keep(encoder.encode(buffer)); buffer = ''; } };
  // asBlobs: every 1 MB of bytes is wrapped in a Blob as it is written, so the last step only joins about 15 Blobs (a 15 MB copy at the end held WebKitGTK 17 to 22 ms).
  function keep(bytes) { if (!asBlobs) { parts.push(bytes); return; } group.push(bytes); groupSize += bytes.length; if (groupSize > 1048576) { parts.push(new Blob(group)); group = []; groupSize = 0; } }
  const textOf = (n) => { const info = view.item(n.id) ?? {}; return cardText({ id: n.id, kind: info.kind ?? 'idea', text: n.label, note: info.note, status: info.status }, quotes); };
  const R = new Int32Array(4 * view.nodes.length), at = new Map(); let cards = 0;
  for (const n of view.nodes) { // 1. how big each card must be
    const b = boxes[n.id]; if (!b) continue;
    const i = cards++; at.set(n.id, i);
    let x = Math.round(b.x), y = Math.round(b.y), w = Math.max(1, Math.round(b.width)), h = Math.max(1, Math.round(b.height));
    const text = textOf(n);
    if (text !== n.label) { const w0 = w, h0 = h; w = Math.max(w, CARD_WIDTH); h = Math.max(h, cardHeightFor(text, w)); if (w > w0 || h > h0) grew += 1; }
    R[4 * i] = x; R[4 * i + 1] = y; R[4 * i + 2] = w; R[4 * i + 3] = h;
    if (shouldYield()) yield;
  }
  if (grew) yield* clearOverlaps(R, cards, shouldYield); // 2. only when some card got bigger than the map's own box
  emit('{\n"nodes": [\n');
  for (const n of view.nodes) { // 3. cards
    const i = at.get(n.id); if (i === undefined) continue;
    const kind = view.item(n.id)?.kind ?? 'idea';
    const node = { id: n.id, type: 'text', text: textOf(n), x: R[4 * i], y: R[4 * i + 1], width: R[4 * i + 2], height: R[4 * i + 3] };
    const color = KIND_COLOR[kind]; if (color) node.color = color;
    emit((count ? ',\n' : '') + JSON.stringify(node)); count += 1;
    if (shouldYield()) yield;
  }
  const nodes = count; count = 0; let skipped = 0; emit('\n],\n"edges": [\n');
  const edgeTo = (id, from, to, contains, extra) => {
    const a = at.get(from), b = at.get(to); if (a === undefined || b === undefined) { skipped += 1; return; }
    const edge = { id, fromNode: from, toNode: to, fromSide: contains && pair ? pair[0] : sideToward(R, a, b), toSide: contains && pair ? pair[1] : sideToward(R, b, a) };
    if (contains) edge.toEnd = 'none'; else Object.assign(edge, extra);
    emit((count ? ',\n' : '') + JSON.stringify(edge)); count += 1;
  };
  const typedIds = new Set(); for (const r of view.relationships) typedIds.add(r.id); // usually few; a Set of every edge id cost 3 to 4 ms of memory cleanup at 50,000 topics
  for (const n of view.nodes) { // 4. branches: one plain line from each topic to its parent
    if (n.parentId === null || n.parentId === undefined) continue;
    let id = view.home(n.id); if (id === undefined) { id = 'contains-' + n.id; while (typedIds.has(id)) id += '-'; } // saved branch ids are unique already; only a made-up id needs checking
    edgeTo(id, n.parentId, n.id, true);
    if (shouldYield()) yield;
  }
  for (const r of view.relationships) { // 5. typed links: arrows with their words
    const l = view.link(r.id), type = l?.type ?? (TYPE_WORD[r.label] ? r.label : 'related'), label = l ? l.label : r.label, direction = l ? l.direction : r.direction;
    const word = TYPE_WORD[type] ?? type, own = label && label !== type, extra = type === 'related' ? (own ? { label } : {}) : { label: own ? `${word}: ${label}` : word }; // a plain dotted line carries no word
    if (direction === 'undirected') extra.toEnd = 'none';
    edgeTo(r.id, r.sourceId, r.targetId, false, extra);
    if (shouldYield()) yield;
  }
  emit('\n]\n}\n'); keep(encoder.encode(buffer)); if (asBlobs && group.length) parts.push(new Blob(group));
  return { ok: true, parts, skipped, nodes, edges: count, grew };
}

export function jsonCanvasSteps(view, shouldYield, asBlobs = false) { return canvasGenerator(view, shouldYield, asBlobs); }

/** Whole export at once (small maps and tests). Returns { ok, text, skipped, nodes, edges } or { ok: false, message }. */
export function toJsonCanvas(view) {
  const steps = jsonCanvasSteps(view, () => false); let r = steps.next();
  while (!r.done) r = steps.next();
  const out = r.value; return out.ok ? { ...out, text: out.parts.map((p) => new TextDecoder().decode(p)).join(''), parts: undefined } : out;
}

export function canvasFileNameFor(title) {
  const base = String(title ?? '').normalize('NFKD').replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60);
  return `${base || 'mind-map'}.canvas`;
}
