// Getting a map back out: an indented list, a picture as SVG, and a map file of one branch. Pure functions.

// The map as { nodes in outline order with their depth }, for the whole map or one branch.
export function branchRows(nodes, fromId) {
  const kids = new Map();
  for (const n of nodes) if (n.parentId != null) (kids.get(n.parentId) ?? kids.set(n.parentId, []).get(n.parentId)).push(n);
  for (const list of kids.values()) list.sort((a, b) => a.order - b.order);
  const start = nodes.find((n) => n.id === fromId) ?? nodes.find((n) => n.parentId == null), rows = [], stack = [[start, 0, 0]];
  while (stack.length) {
    const [node, depth, main] = stack.pop(); rows.push({ node, depth, main });
    const below = kids.get(node.id) ?? [];
    for (let i = below.length - 1; i >= 0; i -= 1) stack.push([below[i], depth + 1, depth === 0 ? i + 1 : main]);
  }
  return rows;
}

// One topic per line, one tab per level. A line break inside a topic travels as U+2028, so it stays one line.
export function toOutline(nodes, fromId) {
  return branchRows(nodes, fromId).map((r) => '\t'.repeat(r.depth) + r.node.label.replace(/\n/g, '\u2028').replace(/\t/g, ' ')).join('\n') + '\n';
}

// The same branch as a map of its own (version 2 document).
export function branchModel(model, fromId) {
  const d = model.document;
  if (!fromId || fromId === d.rootId) return model;
  const tree = d.links.filter((l) => l.type === 'contains').map((l) => ({ id: l.to, parentId: l.from, order: l.order }));
  const ids = new Set(branchRows([{ id: d.rootId, parentId: null, order: 0 }, ...tree], fromId).map((r) => r.node.id));
  const links = d.links.filter((l) => ids.has(l.from) && ids.has(l.to));
  const out = { ...model, document: { ...d, rootId: fromId, items: d.items.filter((i) => ids.has(i.id)), links } };
  if (d.quotes) { out.document.quotes = d.quotes.filter((q) => ids.has(q.sourceId)); if (!out.document.quotes.length) delete out.document.quotes; }
  return out;
}

const xml = (s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const path = (e, direction, radial) => {
  const a = e.from, b = e.to, dx = b.x - a.x, dy = b.y - a.y, route = e.route ?? (direction === 'thread' ? 'thread' : null), M = `M${a.x} ${a.y}`;
  if (route === 'thread') { if (dx <= 1) return `${M}L${b.x} ${b.y}`; const r = Math.min(12, Math.abs(dy)) * Math.sign(dy); return `${M}L${a.x} ${b.y - r}Q${a.x} ${b.y} ${b.x} ${b.y}`; }
  if (route === 'bus') return `${M}V${a.y + 26}H${b.x}V${b.y}`;
  if (route === 'spine') return `${M}H${b.x}V${b.y}`;
  if (radial || Math.abs(dx) <= 1 || Math.abs(dy) <= 1) return `${M}L${b.x} ${b.y}`;
  return Math.abs(dx) >= Math.abs(dy) ? `${M}C${a.x + dx / 2} ${a.y} ${a.x + dx / 2} ${b.y} ${b.x} ${b.y}` : `${M}C${a.x} ${a.y + dy / 2} ${b.x} ${a.y + dy / 2} ${b.x} ${b.y}`;
};

// The picture as SVG: sharp at any size, so it stays readable for a very large map.
// view: { layout, radial, lines(id), color(id), links [{from,to,type}] }, tokens: the theme colors.
export function toSvg(view, tokens) {
  const { layout, crop } = view, b = crop ?? layout.bounds, out = []; // crop: the part of the map on screen, at its on-screen size
  out.push(`<svg xmlns="${'http:/' + '/www.w3.org/2000/svg'}" width="${Math.ceil(crop?.outWidth ?? b.width)}" height="${Math.ceil(crop?.outHeight ?? b.height)}" viewBox="${b.x} ${b.y} ${b.width} ${b.height}" font-family="system-ui, sans-serif" font-size="16">`);
  out.push(`<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="${tokens.canvas}"/>`);
  for (const e of layout.structuralEdges) out.push(`<path d="${path(e, layout.direction, view.radial)}" fill="none" stroke="${view.color(e.childId) ?? tokens.connector}" stroke-width="1.75"/>`);
  for (const l of view.links) {
    const p = layout.nodesById[l.from], q = layout.nodesById[l.to];
    const px = p && p.x + p.width / 2, py = p && p.y + p.height / 2, qx = q && q.x + q.width / 2, qy = q && q.y + q.height / 2;
    const stacked = p && q && Math.abs(px - qx) < Math.max(p.width, q.width) / 2 && Math.abs(py - qy) > p.height + q.height; // loop out to the side, as on screen
    if (p && q) out.push(`<path d="${stacked ? `M${p.x + p.width} ${py}Q${Math.max(p.x + p.width, q.x + q.width) + 70} ${(py + qy) / 2} ${q.x + q.width} ${qy}` : `M${px} ${py}L${qx} ${qy}`}" fill="none" stroke="${tokens.muted ?? tokens.connector}" stroke-width="1" stroke-dasharray="5 5"><title>${xml(l.type)}</title></path>`);
  }
  for (const n of Object.values(layout.nodesById)) {
    const root = n.depth === 0;
    out.push(`<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="6" fill="${root ? tokens.ink : tokens.surface}" stroke="${view.color(n.id) ?? tokens.border}"/>`);
    view.lines(n.id).forEach((line, i) => out.push(`<text x="${n.x + 16}" y="${n.y + 14 + i * view.lineHeight + 13}" fill="${root ? tokens.canvas : tokens.ink}" xml:space="preserve">${xml(line)}</text>`));
  }
  out.push('</svg>');
  return out.join('\n');
}
