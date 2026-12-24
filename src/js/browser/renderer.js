import { routeLink, wordsAt, trace, know } from './route.js';
import { FONT, LINE_HEIGHT, ROOT_FONT, ROOT_LINE_HEIGHT } from './measurement.js';
import { VISUAL_TOKENS } from './visual-tokens.js';
import { viewportToWorld } from './viewport.js';
// Rounded boxes where the Canvas supports them; plain rectangles otherwise (older browsers, test doubles).
function box(context, mode, x, y, w, h, r) {
  if (typeof context.roundRect === 'function') { context.beginPath(); context.roundRect(x, y, w, h, r); context[mode](); }
  else context[mode === 'fill' ? 'fillRect' : 'strokeRect'](x, y, w, h);
}
// Mixes two #rrggbb colors (cached): the soft fill under a branch-colored topic.
const mixCache = new Map();
function mixHex(a, b, t) { const key = a + b + t; let v = mixCache.get(key); if (v) return v; const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); v = '#' + x.map((c, i) => Math.round(c * t + y[i] * (1 - t)).toString(16).padStart(2, '0')).join(''); mixCache.set(key, v); return v; }
// Draft-only: branch index per node (root has none) so colors can follow the top-level branch.
const branchCache = new WeakMap();
function* branchIndexesSteps(edges, due) {
  if (branchCache.has(edges)) return branchCache.get(edges);
  const byNode = new Map(); let next = 0;
  for (let i = 0; i < edges.length; i += 1) { const edge = edges[i]; byNode.set(edge.childId, byNode.has(edge.parentId) ? byNode.get(edge.parentId) : next++); if ((i & 4095) === 4095 && due()) yield; }
  branchCache.set(edges, byNode); return byNode;
}
export function branchIndexes(edges) { return branchIndexesSteps(edges, () => false).next().value; }
// Fills the cache in short slices (a big map's first update then finds it ready). stepper(due) returns a generator to drive with next().
export function branchIndexesStepper(edges, due) { return branchIndexesSteps(edges, due); }
// Typed links (supports, contradicts, causes, related): dashed curves with the type word written next to the path, arrowed when directed.
// The dash pattern differs per type, and the word is always drawn, so color is never the only cue.
const DASH = { supports: [8, 4], contradicts: [2, 4], causes: [12, 4, 2, 4], related: [5, 5] };
const WORD = { supports: 'supports', contradicts: 'contradicts', causes: 'causes', related: 'related' };
// A generator so thousands of typed links can be collected and stroked over several tasks (pauses when sliceDue() says so).
function* drawLinksSteps(context, editor, view, tokens, top, bottom, focusId, sliceDue, picks) {
  const links = editor.crossLinks; if (!links.length) return;
  const nodes = editor.layout.nodesById, k = 1 / view.scale, words = view.scale >= .35;
  context.save(); context.lineWidth = 1.5 * k; context.strokeStyle = tokens.ink; context.fillStyle = tokens.ink;
  context.font = `${11 * k}px system-ui, sans-serif`; context.textAlign = 'center'; context.textBaseline = 'middle';
  const groups = new Map(), heads = [], plates = []; // one stroke per look: thousands of links stay cheap
  let linkCount = 0;
  for (const l of links) {
    if ((++linkCount & 255) === 0 && sliceDue()) yield;
    if (focusId && l.from !== focusId && l.to !== focusId) continue; // Focus mode: only links of the chosen topic are drawn
    const a = nodes[l.from], b = nodes[l.to]; if (!a || !b) continue;
    if (Math.max(a.x + a.width, b.x + b.width) + 200 < top.x || Math.min(a.x, b.x) - 200 > bottom.x || Math.max(a.y + a.height, b.y + b.height) + 120 < top.y || Math.min(a.y, b.y) - 120 > bottom.y) continue;
    const path = routeLink(nodes, l, links), dash = l.style?.dash ?? 0, weight = l.style?.weight ?? 0, color = (l.style?.color && picks?.[l.style.color - 1]) || tokens.ink;
    const look = `${l.type} ${dash} ${weight} ${color}`; let g = groups.get(look); if (!g) groups.set(look, g = { type: l.type, dash, weight, color, paths: [] });
    g.paths.push(path);
    const [px, py] = path[path.length - 2], [x1, y1] = path[path.length - 1];
    if (l.directed && words) heads.push(x1, y1, Math.atan2(y1 - py, x1 - px), color);
    const word = linkWords(l); if (words && word) plates.push(word, wordsAt(nodes, l, links), color);
  }
  for (const g of groups.values()) {
    const width = [1.5, 3, 5][g.weight], dots = g.dash === 1;
    context.strokeStyle = g.color; context.lineWidth = width * k; context.lineCap = dots ? 'round' : 'butt';
    const pattern = dots ? [.01, width * 2.2 + 2] : g.dash === 3 ? [width * 4 + 8, width * 2 + 4] : DASH[g.type].map((d) => d * (g.weight ? 1.6 : 1));
    context.setLineDash(!words || g.dash === 2 ? [] : pattern.map((d) => d * k)); // overview: plain thin lines; patterns, arrows and words return when you zoom in
    context.beginPath(); let n = 0;
    for (const path of g.paths) { trace(context, path); if ((++n & 255) === 0 && sliceDue()) { context.stroke(); yield; context.beginPath(); } }
    context.stroke();
    if (words) { context.setLineDash([]); context.beginPath(); for (const path of g.paths) for (const arc of path.hops ?? []) trace(context, arc); context.stroke(); } // bridges are drawn solid
  }
  context.lineCap = 'butt';
  context.setLineDash([]);
  const r = 9 * k; for (let i = 0; i < heads.length; i += 4) { const x = heads[i], y = heads[i + 1], ang = heads[i + 2]; context.fillStyle = heads[i + 3]; context.beginPath(); context.moveTo(x, y); context.lineTo(x - r * Math.cos(ang - .4), y - r * Math.sin(ang - .4)); context.lineTo(x - r * Math.cos(ang + .4), y - r * Math.sin(ang + .4)); context.closePath(); context.fill(); }
  context.lineWidth = k; // words sit on a solid plate edged in their line's color
  for (let i = 0; i < plates.length; i += 3) {
    const word = plates[i], [lx, ly, up] = plates[i + 1], w = context.measureText(word).width + 10 * k;
    context.save(); context.translate(lx, ly); if (up) context.rotate(-Math.PI / 2);
    context.fillStyle = tokens.canvas; context.fillRect(-w / 2, -8 * k, w, 16 * k); context.strokeStyle = plates[i + 2]; context.strokeRect(-w / 2, -8 * k, w, 16 * k); context.fillStyle = plates[i + 2]; context.fillText(word, 0, 0);
    context.restore();
  }
  context.restore();
}
// The words on a line: your own if you typed some; a plain dotted line has none.
function linkWords(l) { const own = l.label && l.label !== l.type; return l.type === 'related' ? (own ? l.label : '') : own ? `${WORD[l.type]}: ${l.label}` : WORD[l.type]; }
const TAG = { claim: 'CLAIM', question: 'QUESTION', source: 'SOURCE' };
export function renderMap(context, editor, view, size, palette = VISUAL_TOKENS, options = {}) {
  renderMapSteps(context, editor, view, size, palette, options, () => false).next(); // never asks to pause, so this draws everything at once
}
// Same drawing as one generator: it pauses (yield) whenever sliceDue() says the current slice is used up, so a big map can be drawn over several tasks.
export function renderMapSteps(context, editor, view, size, palette, options, sliceDue) { return mapSteps(context, editor, view, size, palette, options, sliceDue); }
function* mapSteps(context, editor, view, size, palette, options, sliceDue) {
  const tokens = palette, colors = options.branchColors, branchOf = colors ? branchIndexes(editor.layout.structuralEdges) : null;
  const colorFor = (id) => (branchOf && branchOf.has(id) ? colors[branchOf.get(id) % colors.length] : null);
  context.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  context.clearRect(0, 0, size.width, size.height);
  context.fillStyle = tokens.canvas;
  context.fillRect(0, 0, size.width, size.height);
  const dark = tokens.canvas < '#80'; // dark theme: fills mix a little more of the branch color
  context.translate(view.x, view.y); context.scale(view.scale, view.scale);
  context.lineWidth = 1.5 / view.scale; context.strokeStyle = tokens.connector;
  if (!colors) context.beginPath();
  let edgeCount = 0;
  if (options.edgeAlpha < 1) context.globalAlpha = options.edgeAlpha;
  for (const edge of editor.layout.structuralEdges) {
    if ((++edgeCount & 1023) === 0 && sliceDue()) { if (!colors) { context.stroke(); context.beginPath(); } yield; }
    if (colors) { context.beginPath(); context.strokeStyle = colorFor(edge.childId); context.lineWidth = 1.75 / view.scale; context.lineCap = 'round'; }
    const a = edge.from, b = edge.to, dx = b.x - a.x, dy = b.y - a.y;
    context.moveTo(a.x, a.y);
    const route = edge.route ?? (editor.layout.direction === 'thread' ? 'thread' : null);
    if (route === 'thread') { // straight along a thread; a rounded elbow where it steps right
      if (dx > 1) { const r = Math.min(12, Math.abs(dy)) * Math.sign(dy); context.lineTo(a.x, b.y - r); context.quadraticCurveTo(a.x, b.y, b.x, b.y); } else context.lineTo(b.x, b.y);
    } else if (route === 'bus') { // columns: down, across, down
      const y = a.y + 26; context.lineTo(a.x, y); context.lineTo(b.x, y); context.lineTo(b.x, b.y);
    } else if (route === 'spine') { // timeline: along the line, then up or down to the branch
      context.lineTo(b.x, a.y); context.lineTo(b.x, b.y);
    } else
    // Gentle S-curves for axis-aligned layouts; straight spokes stay straight in the radial layout.
    if (editor.layoutMode !== 'radial' && Math.abs(dx) > 1 && Math.abs(dy) > 1) {
      if (Math.abs(dx) >= Math.abs(dy)) context.bezierCurveTo(a.x + dx / 2, a.y, a.x + dx / 2, b.y, b.x, b.y);
      else context.bezierCurveTo(a.x, a.y + dy / 2, b.x, a.y + dy / 2, b.x, b.y);
    } else context.lineTo(b.x, b.y);
    if (colors) context.stroke();
  }
  if (!colors) context.stroke();
  context.globalAlpha = 1;
  const top = viewportToWorld({ x: 0, y: 0 }, view), bottom = viewportToWorld({ x: size.width, y: size.height }, view);
  const focus = options.focus || null; // Set of topic ids kept readable; every other topic shrinks to bars
  if (!editor.layout.moving) know(editor.layout, editor.layoutMode === 'radial'); // while cards glide, lines take the quick route
  yield* drawLinksSteps(context, editor, view, tokens, top, bottom, focus ? editor.selectedId : null, sliceDue, options.branchColors);
  let bars = null, batch = null; // far-out boxes: one fill per surface color and one stroke per outline color, instead of two calls per topic
  context.font = FONT; context.textBaseline = 'top';
  let nodeCount = 0;
  const flushBatch = () => { // draws and empties what the far-out boxes and bars have collected so far
    if (batch) { context.setLineDash([]); for (const [color, path] of batch.fills) { context.fillStyle = color; context.fill(path); } for (const st of batch.strokes.values()) { context.strokeStyle = st.color; context.lineWidth = st.width; context.stroke(st.path); } batch = null; }
    if (bars) { context.fillStyle = tokens.border; context.fill(bars); bars = null; }
  };
  for (const node of Object.values(editor.layout.nodesById)) {
    if ((++nodeCount & 1023) === 0 && sliceDue()) { flushBatch(); yield; }
    if (node.x + node.width < top.x || node.y + node.height < top.y || node.x > bottom.x || node.y > bottom.y) continue;
    const selected = node.id === editor.selectedId, editing = node.id === editor.editing?.id, greek = (view.scale < .2 && !options.full) || (focus !== null && !focus.has(node.id));
    if (greek && !bars) bars = new Path2D();
    const progress = options.enter && options.enter.get(node.id);
    if (progress !== undefined) { context.save(); const cx = node.x + node.width / 2, cy = node.y + node.height / 2, k = .9 + .1 * progress; context.globalAlpha = progress; context.translate(cx, cy); context.scale(k, k); context.translate(-cx, -cy); }
    const radius = Math.min(node.depth === 0 ? 18 : 6, node.height / 2), tint = colorFor(node.id);
    if (greek && progress === undefined && !selected && !editing && !(tint && node.depth === 1) && typeof Path2D.prototype.roundRect === 'function') {
      if (!batch) batch = { fills: new Map(), strokes: new Map() };
      const fillColor = node.depth === 0 ? tokens.rootSurface : tokens.surface, strokeColor = tint || tokens.border, lw = (node.depth === 0 ? 2 : tint ? 2 : 1) / view.scale;
      let f = batch.fills.get(fillColor); if (!f) batch.fills.set(fillColor, f = new Path2D());
      const key = strokeColor + '|' + lw; let st = batch.strokes.get(key); if (!st) batch.strokes.set(key, st = { color: strokeColor, width: lw, path: new Path2D() });
      f.roundRect(node.x, node.y, node.width, node.height, radius); st.path.roundRect(node.x, node.y, node.width, node.height, radius);
    } else {
    // Text-first look: the center topic is a solid ink block; other topics keep a thin neutral frame, a faint branch tint and a colored underline.
    context.fillStyle = node.depth === 0 ? tokens.ink : tint ? mixHex(tint, tokens.surface, dark ? .1 : .05) : tokens.surface;
    if (node.depth === 0) { context.shadowColor = 'rgba(0,0,0,.28)'; context.shadowBlur = 18 * view.scale * size.dpr; context.shadowOffsetY = 6 * view.scale * size.dpr; }
    box(context, 'fill', node.x, node.y, node.width, node.height, radius);
    if (node.depth === 0) { context.shadowColor = 'transparent'; context.shadowBlur = 0; context.shadowOffsetY = 0; context.setLineDash([]); context.strokeStyle = tokens.ink; context.lineWidth = 2 / view.scale; box(context, 'stroke', node.x - 5, node.y - 5, node.width + 10, node.height + 10, radius + 5); } // its own outer ring
    context.setLineDash([]); context.strokeStyle = tint || tokens.border;
    if (node.depth > 0) { context.lineWidth = 2.5 / view.scale; context.beginPath(); context.moveTo(node.x + radius, node.y + node.height - .5); context.lineTo(node.x + node.width - radius, node.y + node.height - .5); context.stroke(); context.strokeStyle = tokens.border; context.lineWidth = 1 / view.scale; }
    if (node.depth > 0) box(context, 'stroke', node.x, node.y, node.width, node.height, radius);
    }
    if (selected || editing) {
      const inset = Math.min(4 / view.scale, node.width / 4, node.height / 4);
      context.strokeStyle = tokens.accent;
      context.lineWidth = 2 / view.scale;
      context.setLineDash(editing ? [5 / view.scale, 3 / view.scale] : []);
      box(context, 'stroke', node.x + inset, node.y + inset, node.width - inset * 2, node.height - inset * 2, Math.max(0, radius - inset));
      context.setLineDash([]);
    }
    if (tint && node.depth === 1) {
      const bs = Math.min(1, Math.max(.62, view.scale * 1.3)); /* smaller number circles when zoomed out, so they stop covering small topics */ const r = 11 * bs / view.scale; context.fillStyle = tint; context.beginPath(); context.arc(node.x, node.y, r, 0, Math.PI * 2); context.fill();
      context.fillStyle = tokens.onAccent; context.font = `700 ${12 * bs / view.scale}px system-ui, sans-serif`; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(String(branchOf.get(node.id) + 1), node.x, node.y + .5 / view.scale);
      context.textAlign = 'start'; context.textBaseline = 'top'; context.font = FONT;
    }
    const kind = editor.kindOf(node.id);
    if (kind !== 'idea' && view.scale >= .35 && !greek) { // kind word in a small chip on the top edge, so the kind is text, not color
      const fs = 10 / view.scale; context.font = `700 ${fs}px system-ui, sans-serif`; context.textBaseline = 'middle';
      const w = context.measureText(TAG[kind]).width + 10 / view.scale, x0 = node.x + node.width - w - 8 / view.scale, y0 = node.y - 7 / view.scale;
      context.fillStyle = tokens.surface; context.fillRect(x0, y0, w, 14 / view.scale); context.strokeStyle = tokens.border; context.lineWidth = 1 / view.scale; context.strokeRect(x0, y0, w, 14 / view.scale);
      context.fillStyle = tokens.ink; context.textAlign = 'center'; context.fillText(TAG[kind], x0 + w / 2, y0 + 7 / view.scale); context.textAlign = 'start'; context.textBaseline = 'top'; context.font = FONT;
    }
    context.fillStyle = node.depth === 0 ? tokens.canvas : tokens.ink;
    if (greek) { // far out, 16px text is under 3px tall and unreadable: draw each line as a thin bar (cheap) instead of shaping the words
      const ls = editor.measurement(node.id).lines, bar = 7; // all bars go into one path and are filled once after the loop
      for (let i = 0; i < ls.length; i++) bars.rect(node.x + 16, node.y + 14 + i * LINE_HEIGHT + 6, Math.max(8, (node.width - 32) * (i === ls.length - 1 && ls.length > 1 ? .6 : 1)), bar);
    } else if (node.depth === 0) {
      context.font = ROOT_FONT; context.textAlign = 'center';
      editor.measurement(node.id).lines.forEach((line, index) => context.fillText(line, node.x + node.width / 2, node.y + 22 + index * ROOT_LINE_HEIGHT));
      context.textAlign = 'start'; context.font = FONT;
    } else editor.measurement(node.id).lines.forEach((line, index) => context.fillText(line, node.x + 16, node.y + 14 + index * LINE_HEIGHT));
    if (progress !== undefined) context.restore();
  }
  flushBatch();
}
