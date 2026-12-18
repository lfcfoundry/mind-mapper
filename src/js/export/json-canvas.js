// Export a version 2 map as JSON Canvas 1.0 (Obsidian's open format: text cards and arrows on a 2D board).
// One-way: the file keeps what the format can hold (cards, positions, colors by kind, arrows with words). Mind Mapper's own file stays the full record.
const KIND_COLOR = { idea: undefined, claim: '5', question: '3', source: '6' }; // JSON Canvas preset colors: cyan, yellow, purple
const KIND_WORD = { claim: 'Claim', question: 'Question', source: 'Source' };
const TYPE_WORD = { supports: 'supports', contradicts: 'contradicts', causes: 'causes', related: 'related to' };

const SIDES = {
  'left-to-right': ['right', 'left'], 'right-to-left': ['left', 'right'],
  'top-to-bottom': ['bottom', 'top'], 'bottom-to-top': ['top', 'bottom'],
};

function sideToward(a, b) { // the side of box a that faces box b (radial layout and typed links)
  const dx = (b.x + b.width / 2) - (a.x + a.width / 2), dy = (b.y + b.height / 2) - (a.y + a.height / 2);
  return Math.abs(dx) * a.height >= Math.abs(dy) * a.width ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top');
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

// Built in steps: the generator yields whenever shouldYield() says the short slice is used up, so a big map never holds the page.
// Each card and arrow is one line of JSON; the pieces are joined by the browser's Blob, so no giant string is built here.
function* canvasGenerator(view, shouldYield) {
  const boxes = view.boxes; if (!view.nodes || !boxes) return { ok: false, message: 'There is no map to export.' };
  const quotes = new Map();
  for (const q of view.quotes) { const list = quotes.get(q.sourceId) ?? []; list.push(q); quotes.set(q.sourceId, list); }
  const pair = SIDES[view.direction], parts = [], encoder = new TextEncoder(); let count = 0, buffer = '{\n"nodes": [\n';
  // Text is turned into bytes in small pieces as it is written; handing the browser one big pile of strings later costs a long block (44 ms at 50,000 topics).
  const emit = (text) => { buffer += text; if (buffer.length > 24000) { parts.push(encoder.encode(buffer)); buffer = ''; } };
  for (const n of view.nodes) {
    const b = boxes[n.id]; if (!b) continue;
    const info = view.item(n.id) ?? {}, kind = info.kind ?? 'idea';
    const node = { id: n.id, type: 'text', text: cardText({ id: n.id, kind, text: n.label, note: info.note, status: info.status }, quotes), x: Math.round(b.x), y: Math.round(b.y), width: Math.max(1, Math.round(b.width)), height: Math.max(1, Math.round(b.height)) };
    const color = KIND_COLOR[kind]; if (color) node.color = color;
    emit((count ? ',\n' : '') + JSON.stringify(node)); count += 1;
    if (shouldYield()) yield;
  }
  const nodes = count; count = 0; let skipped = 0; emit('\n],\n"edges": [\n');
  const edgeTo = (id, from, to, contains, extra) => {
    const a = boxes[from], b = boxes[to]; if (!a || !b) { skipped += 1; return; }
    const edge = { id, fromNode: from, toNode: to, fromSide: contains && pair ? pair[0] : sideToward(a, b), toSide: contains && pair ? pair[1] : sideToward(b, a) };
    if (contains) edge.toEnd = 'none'; else Object.assign(edge, extra);
    emit((count ? ',\n' : '') + JSON.stringify(edge)); count += 1;
  };
  const used = new Set();
  for (const n of view.nodes) { // branches: one plain line from each topic to its parent
    if (n.parentId === null || n.parentId === undefined) continue;
    let id = view.home(n.id) ?? 'contains-' + n.id; while (used.has(id)) id += '-'; used.add(id);
    edgeTo(id, n.parentId, n.id, true);
    if (shouldYield()) yield;
  }
  for (const r of view.relationships) { // typed links: arrows with their words
    const l = view.link(r.id), type = l?.type ?? (TYPE_WORD[r.label] ? r.label : 'related'), label = l ? l.label : r.label, direction = l ? l.direction : r.direction;
    const word = TYPE_WORD[type] ?? type, extra = { label: label && label !== type ? `${word}: ${label}` : word };
    if (direction === 'undirected') extra.toEnd = 'none';
    let id = r.id; while (used.has(id)) id += '-'; used.add(id);
    edgeTo(id, r.sourceId, r.targetId, false, extra);
    if (shouldYield()) yield;
  }
  emit('\n]\n}\n'); parts.push(encoder.encode(buffer));
  return { ok: true, parts, skipped, nodes, edges: count };
}

export function jsonCanvasSteps(view, shouldYield) { return canvasGenerator(view, shouldYield); }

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
