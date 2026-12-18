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

// Built in steps: the generator yields whenever shouldYield() says the short slice is used up, so a big map never holds the page.
// Each card and arrow is written as one line of JSON; the pieces are joined by the browser's Blob, so no giant string is built here.
function* canvasGenerator(model, layout, shouldYield) {
  const doc = model?.document, boxes = layout?.nodesById;
  if (!doc || !boxes) return { ok: false, message: 'There is no map to export.' };
  const quotes = new Map();
  for (const q of doc.quotes ?? []) { const list = quotes.get(q.sourceId) ?? []; list.push(q); quotes.set(q.sourceId, list); }
  const pair = SIDES[layout.direction], seen = new Set(), parts = ['{\n"nodes": [\n'];
  let count = 0;
  for (const item of doc.items) {
    const b = boxes[item.id]; if (!b) continue;
    const node = { id: item.id, type: 'text', text: cardText(item, quotes), x: Math.round(b.x), y: Math.round(b.y), width: Math.max(1, Math.round(b.width)), height: Math.max(1, Math.round(b.height)) };
    const color = KIND_COLOR[item.kind]; if (color) node.color = color;
    parts.push((count ? ',\n' : '') + JSON.stringify(node)); seen.add(item.id); count += 1;
    if (shouldYield()) yield;
  }
  const nodes = count; count = 0; let skipped = 0; parts.push('\n],\n"edges": [\n');
  for (const link of doc.links) {
    if (!seen.has(link.from) || !seen.has(link.to)) { skipped += 1; continue; }
    const a = boxes[link.from], b = boxes[link.to], contains = link.type === 'contains';
    const edge = { id: link.id, fromNode: link.from, toNode: link.to, fromSide: contains && pair ? pair[0] : sideToward(a, b), toSide: contains && pair ? pair[1] : sideToward(b, a) };
    if (contains) edge.toEnd = 'none';
    else {
      const word = TYPE_WORD[link.type] ?? link.type; edge.label = link.label ? `${word}: ${link.label}` : word;
      if (link.direction === 'undirected') edge.toEnd = 'none';
    }
    parts.push((count ? ',\n' : '') + JSON.stringify(edge)); count += 1;
    if (shouldYield()) yield;
  }
  parts.push('\n]\n}\n');
  return { ok: true, parts, text: undefined, skipped, nodes, edges: count };
}

export function jsonCanvasSteps(model, layout, shouldYield) { return canvasGenerator(model, layout, shouldYield); }

/** Whole export at once (small maps and tests). Returns { ok, text, skipped, nodes, edges } or { ok: false, message }. */
export function toJsonCanvas(model, layout) {
  const steps = jsonCanvasSteps(model, layout, () => false); let r = steps.next();
  while (!r.done) r = steps.next();
  const out = r.value; return out.ok ? { ...out, text: out.parts.join(''), parts: undefined } : out;
}

export function canvasFileNameFor(title) {
  const base = String(title ?? '').normalize('NFKD').replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60);
  return `${base || 'mind-map'}.canvas`;
}
