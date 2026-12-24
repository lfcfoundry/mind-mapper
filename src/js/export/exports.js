// Getting a map back out: an indented list, a picture as SVG, and a map file of one branch. Pure functions.
import { routeLink, wordsAt, trace, know } from '../browser/route.js';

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
  const words = []; know(layout, view.radial);
  for (const l of view.links) {
    if (!layout.nodesById[l.from] || !layout.nodesById[l.to]) continue;
    const route = routeLink(layout.nodesById, l, view.links), d = [], dash = l.style?.dash ?? 0, stroke = (l.style?.color && tokens.picks?.[l.style.color - 1]) || (tokens.muted ?? tokens.connector), at = (v) => Math.round(v * 10) / 10;
    trace({ moveTo: (x, y) => d.push(`M${at(x)} ${at(y)}`), lineTo: (x, y) => d.push(`L${at(x)} ${at(y)}`), quadraticCurveTo: (a, b, x, y) => d.push(`Q${at(a)} ${at(b)} ${at(x)} ${at(y)}`) }, route);
    out.push(`<path d="${d.join('')}" fill="none" stroke="${stroke}" stroke-width="${[1, 2.5, 4][l.style?.weight ?? 0]}"${dash === 2 ? '' : ` stroke-dasharray="${dash === 1 ? '.01 5' : dash === 3 ? '12 6' : '5 5'}"`}${dash === 1 ? ' stroke-linecap="round"' : ''}><title>${xml(l.type)}</title></path>`);
    for (const arc of route.hops ?? []) out.push(`<path d="M${arc.map(([x, y]) => `${at(x)} ${at(y)}`).join('L')}" fill="none" stroke="${stroke}" stroke-width="${[1, 2.5, 4][l.style?.weight ?? 0]}"/>`);
    if (l.label && l.label !== l.type) { const [x, y, up] = wordsAt(layout.nodesById, l, view.links), turn = up ? ` transform="rotate(-90 ${at(x)} ${at(y)})"` : '', w = l.label.length * 6.2 + 10; words.push(`<rect x="${at(x - w / 2)}" y="${at(y - 9)}" width="${at(w)}" height="18" fill="${tokens.canvas}" stroke="${stroke}"${turn}/><text${turn} x="${at(x)}" y="${at(y + 4)}" text-anchor="middle" font-size="12" fill="${tokens.ink}">${xml(l.label)}</text>`); }
  }
  for (const n of Object.values(layout.nodesById)) {
    const root = n.depth === 0;
    if (root) { // a pill in a ring of the branch colors, one stretch per branch (six at most)
      const r = Math.min(34, n.height / 2), at = `x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${r}"`;
      const tints = [...new Set(layout.structuralEdges.filter((e) => e.parentId === n.id).map((e) => view.color(e.childId)).filter(Boolean))];
      out.push(`<rect ${at} fill="${tokens.surface}"/>`);
      if (tints.length < 2) out.push(`<rect ${at} fill="none" stroke="${tints[0] ?? tokens.ink}" stroke-width="6"/>`);
      else tints.forEach((tint, i) => out.push(`<rect ${at} fill="none" stroke="${tint}" stroke-width="6" pathLength="${tints.length * 100}" stroke-dasharray="96 ${tints.length * 100 - 96}" stroke-dashoffset="${-i * 100}"/>`));
    } else out.push(`<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="6" fill="${tokens.surface}" stroke="${view.color(n.id) ?? tokens.border}"/>`);
    view.lines(n.id).forEach((line, i) => out.push(root ? `<text x="${n.x + n.width / 2}" y="${n.y + 40 + i * 28}" text-anchor="middle" font-size="20" font-weight="700" fill="${tokens.ink}" xml:space="preserve">${xml(line)}</text>` : `<text x="${n.x + 16}" y="${n.y + 14 + i * view.lineHeight + 13}" fill="${tokens.ink}" xml:space="preserve">${xml(line)}</text>`));
  }
  out.push(...words, '</svg>');
  return out.join('\n');
}
