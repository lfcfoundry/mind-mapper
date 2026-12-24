// Where a dotted line between two topics runs: around every topic in the way, never through or under one. Pure functions.
const PAD = 12, TURN = 24, MOST = 90, ROUTED = 40, STEPS = 24, HOP = 5; // clearance around topics, cost of a bend, most topics routed around (beyond it the line is straight)
function crosses(r, ax, ay, bx, by) { // does the segment pass through the inside of r?
  let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay;
  const p = [-dx, dx, -dy, dy], q = [ax - r.x0 - .5, r.x1 - .5 - ax, ay - r.y0 - .5, r.y1 - .5 - ay];
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) { if (q[i] <= 0) return false; continue; }
    const t = q[i] / p[i]; if (p[i] < 0) { if (t > t0) t0 = t; } else if (t < t1) t1 = t;
    if (t0 >= t1) return false;
  }
  return true;
}
const sides = (r) => { const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2; return [[r.x1, cy], [cx, r.y1], [cx, r.y0], [r.x0, cy]]; };
const grow = (n, by) => ({ x0: n.x - by, y0: n.y - by, x1: n.x + n.width + by, y1: n.y + n.height + by });
function search(a, b, boxes) {
  const rects = boxes.map((n) => grow(n, PAD)), from = grow(a, PAD), to = grow(b, PAD);
  const inside = ([x, y]) => rects.some((r) => x > r.x0 + .5 && x < r.x1 - .5 && y > r.y0 + .5 && y < r.y1 - .5);
  const points = [...sides(from), ...sides(to)]; for (const r of rects) points.push([r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1]);
  const free = points.map((p) => !inside(p)), goal = (i) => i >= 4 && i < 8, cost = points.map((_, i) => (i < 4 && free[i] ? 0 : Infinity)), prev = [], done = [];
  const rest = (p) => Math.max(0, Math.hypot(p[0] - (to.x0 + to.x1) / 2, p[1] - (to.y0 + to.y1) / 2) - Math.hypot(to.x1 - to.x0, to.y1 - to.y0) / 2);
  const guess = points.map(rest);
  for (;;) {
    let at = -1; for (let i = 0; i < points.length; i += 1) if (!done[i] && cost[i] < Infinity && (at < 0 || cost[i] + guess[i] < cost[at] + guess[at])) at = i;
    if (at < 0) return null;
    if (goal(at)) { const path = []; for (let i = at; i !== undefined; i = prev[i]) path.unshift(points[i]); return path; }
    done[at] = true; const [x, y] = points[at];
    for (let i = 4; i < points.length; i += 1) {
      if (done[i] || !free[i]) continue;
      const c = cost[at] + Math.hypot(points[i][0] - x, points[i][1] - y) + TURN;
      if (c < cost[i] && !rects.some((r) => crosses(r, x, y, points[i][0], points[i][1]))) { cost[i] = c; prev[i] = at; }
    }
  }
}
const pull = ([x, y], n) => [Math.max(n.x, Math.min(x, n.x + n.width)), Math.max(n.y, Math.min(y, n.y + n.height))]; // a port back onto its topic's edge
function plain(a, b) { return [[a.x + a.width / 2, a.y + a.height / 2], [b.x + b.width / 2, b.y + b.height / 2]]; }
const OUT = { R: [1, 0], L: [-1, 0], B: [0, 1], T: [0, -1] };
const port = (n, side, f) => (side === 'R' ? [n.x + n.width, n.y + n.height * f] : side === 'L' ? [n.x, n.y + n.height * f] : side === 'B' ? [n.x + n.width * f, n.y + n.height] : [n.x + n.width * f, n.y]);
function bracket(p, q, side, reach) {
  const axis = OUT[side][0] ? 0 : 1, way = OUT[side][0] + OUT[side][1], c1 = [...p], c2 = [...q];
  c1[axis] = c2[axis] = way * Math.max(way * p[axis], way * q[axis]) + way * reach;
  return dense([p, c1, c2, q]);
}
// A line that leaves and arrives square to its edges: a smooth S between facing sides, a bracket between like sides.
function curve(p, sa, q, sb, more = 0) {
  const [ux, uy] = OUT[sa], [vx, vy] = OUT[sb]; let c1, c2;
  if (sa === sb) return bracket(p, q, sa, 12 + more); // out, along and back: squared, so that it stays close to the cards
  {
    const h = Math.max(24, Math.abs(ux ? q[0] - p[0] : q[1] - p[1]) / 2);
    c1 = [p[0] + ux * h, p[1] + uy * h]; c2 = [q[0] + vx * h, q[1] + vy * h];
  }
  return sample(p, c1, c2, q, STEPS);
}
const clear = (path, rects) => path.every((p, i) => !i || !rects.some((r) => crosses(r, path[i - 1][0], path[i - 1][1], p[0], p[1])));
function facing(a, b) {
  const across = Math.max(b.x - a.x - a.width, a.x - b.x - b.width), down = Math.max(b.y - a.y - a.height, a.y - b.y - b.height);
  if (down >= across) return b.y > a.y ? ['B', 'T'] : ['T', 'B'];
  return b.x > a.x ? ['R', 'L'] : ['L', 'R'];
}
function around(nodes, a, b) { // the topics close enough to be in the way, or null when there are too many to route around
  const x0 = Math.min(a.x, b.x) - 200, y0 = Math.min(a.y, b.y) - 120, x1 = Math.max(a.x + a.width, b.x + b.width) + 200, y1 = Math.max(a.y + a.height, b.y + b.height) + 120, near = [];
  for (const id in nodes) { const n = nodes[id]; if (n.x < x1 && n.x + n.width > x0 && n.y < y1 && n.y + n.height > y0 && near.push(n) > MOST) return null; }
  return near;
}
// The map's own branch lines, as points, so that the other lines can steer away from them and hop over them.
const branches = new WeakMap();
export function know(layout, radial) {
  if (branches.has(layout.nodesById)) return;
  branches.set(layout.nodesById, layout.structuralEdges.map(({ from: a, to: b, route }) => {
    const dx = b.x - a.x, dy = b.y - a.y, how = route ?? (layout.direction === 'thread' ? 'thread' : null), ends = [[a.x, a.y], [b.x, b.y]];
    if (how === 'thread') return boxed(dx > 1 ? [ends[0], [a.x, b.y], ends[1]] : ends);
    if (how === 'bus') return boxed([ends[0], [a.x, a.y + 26], [b.x, a.y + 26], ends[1]]);
    if (how === 'spine') return boxed([ends[0], [b.x, a.y], ends[1]]);
    if (radial || Math.abs(dx) <= 1 || Math.abs(dy) <= 1) return boxed(ends);
    const wide = Math.abs(dx) >= Math.abs(dy);
    return boxed(sample(ends[0], wide ? [a.x + dx / 2, a.y] : [a.x, a.y + dy / 2], wide ? [a.x + dx / 2, b.y] : [b.x, a.y + dy / 2], ends[1], 12));
  }));
}
function sample(p, c1, c2, q, steps) {
  const path = [];
  for (let i = 0; i <= steps; i += 1) { const t = i / steps, m = 1 - t, a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t; path.push([a * p[0] + b * c1[0] + c * c2[0] + d * q[0], a * p[1] + b * c1[1] + c * c2[1] + d * q[1]]); }
  return path;
}
const dense = (corners) => corners.flatMap((p, i) => (i ? Array.from({ length: 8 }, (_, k) => [corners[i - 1][0] + (p[0] - corners[i - 1][0]) * (k + 1) / 8, corners[i - 1][1] + (p[1] - corners[i - 1][1]) * (k + 1) / 8]) : [p]));
function boxed(path) {
  const xs = path.map((p) => p[0]), ys = path.map((p) => p[1]);
  return { path, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
// How far along path it crosses any of the lines, leaving out the two ends where lines meet at a topic.
function crossings(path, lines, end = 16, most = Infinity) {
  const me = boxed(path), near = lines.filter((l) => l.x0 < me.x1 && l.x1 > me.x0 - 1 && l.y0 < me.y1 && l.y1 > me.y0 - 1), found = []; let gone = 0;
  for (let i = 1; i < path.length; i += 1) {
    const [ax, ay] = path[i - 1], dx = path[i][0] - ax, dy = path[i][1] - ay, len = Math.hypot(dx, dy);
    const bx = path[i][0], by = path[i][1], lx = Math.min(ax, bx), hx = Math.max(ax, bx), ly = Math.min(ay, by), hy = Math.max(ay, by);
    if (found.length > most) break;
    for (const { path: other, x0, y0, x1, y1 } of near) if (lx <= x1 && hx >= x0 && ly <= y1 && hy >= y0) for (let j = 1; j < other.length; j += 1) {
      const [cx, cy] = other[j - 1], ex = other[j][0] - cx, ey = other[j][1] - cy, turn = dx * ey - dy * ex; if (!turn) continue;
      const t = ((cx - ax) * ey - (cy - ay) * ex) / turn, u = ((cx - ax) * dy - (cy - ay) * dx) / turn;
      if (t >= 0 && t < 1 && u >= 0 && u < 1) found.push(gone + t * len);
    }
    gone += len;
  }
  return found.filter((s) => s > end && s < gone - end).sort((a, b) => a - b);
}
// The same path with a small bridge wherever it crosses another line, so that crossing does not read as joining. .hops lists the bridges.
function hop(path, at) {
  if (!at.length) return path;
  const spans = [];
  for (const s of at) { const last = spans[spans.length - 1]; if (last && s - HOP <= last[1] + 2) last[1] = s + HOP; else spans.push([s - HOP, s + HOP]); }
  const out = [], hops = []; let gone = 0, next = 0;
  for (let i = 0; i < path.length; i += 1) {
    const from = gone; if (i) gone += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    while (next < spans.length && spans[next][0] <= gone && i) {
      const [s0, s1] = spans[next], a = spot(path, s0), b = spot(path, s1), half = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 || 1, ux = (b[0] - a[0]) / half / 2, uy = (b[1] - a[1]) / half / 2;
      let nx = uy, ny = -ux; if (ny > .01 || (Math.abs(ny) <= .01 && nx < 0)) { nx = -nx; ny = -ny; }
      const arc = [];
      for (let k = 0; k <= 8; k += 1) { const w = Math.PI * k / 8, x = half * (1 - Math.cos(w)), y = HOP * Math.sin(w); arc.push([a[0] + ux * x + nx * y, a[1] + uy * x + ny * y]); }
      hops.push(arc); out.push(...arc); next += 1;
    }
    if (!spans.some(([s0, s1]) => gone >= s0 && gone <= s1) || !i) out.push(path[i]);
  }
  out.hops = hops; return out;
}
function spot(path, s) {
  for (let i = 1; i < path.length; i += 1) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); if (s <= l && l) return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * s / l, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * s / l]; s -= l; }
  return path[path.length - 1];
}
// Where along an edge lines may attach: all of it, or the half facing the other end when a branch line holds the middle.
function span(trunk, n, side, other) {
  const [x, y] = port(n, side, .5);
  if (!trunk.some(({ path }) => [path[0], path[path.length - 1]].some((p) => Math.abs(p[0] - x) < 1 && Math.abs(p[1] - y) < 1))) return [0, 1];
  const after = side === 'R' || side === 'L' ? other.y + other.height / 2 > y : other.x + other.width / 2 > x;
  return after ? [.55, 1] : [0, .45];
}
const within = ([lo, hi], share) => lo + (hi - lo) * share;
// Works out the first ROUTED lines together, so that lines sharing an edge of a topic get their own places along it.
function arrange(nodes, links) {
  const paths = new Map(), drawn = [], slots = new Map(), upright = new Map(), trunk = branches.get(nodes) ?? [], laid = [];
  for (const l of links) {
    const a = nodes[l.from], b = nodes[l.to]; if (!a || !b) continue;
    if (paths.size + drawn.length >= ROUTED) break;
    const near = around(nodes, a, b); if (!near) { paths.set(l.id, plain(a, b)); continue; }
    const rects = near.map((n) => grow(n, n === a || n === b ? -1 : n.depth === 0 ? 10 : 4)); // the center topic has an outer ring
    const straight = facing(a, b), tight = Math.max(b.y - a.y - a.height, a.y - b.y - b.height) < 40 && a.x < b.x + b.width && b.x < a.x + a.width; // stacked close: an arc leaves room for words
    let sides = null, mid = null, fewest = Infinity, chosen = null; // of the clear shapes, the one crossing the fewest lines
    for (const [sa, sb] of [...(tight ? [] : [straight]), ['R', 'R'], ['L', 'L'], ['B', 'B'], ['T', 'T'], straight]) {
      const at = [within(span(trunk, a, sa, b), .5), within(span(trunk, b, sb, a), .5)], shape = curve(port(a, sa, at[0]), sa, port(b, sb, at[1]), sb); if (!clear(shape, rects)) continue;
      const count = crossings(shape, trunk, 24, fewest).length + crossings(shape, laid, 24, fewest).length; // swinging wide is worth it only to save a crossing
      if (count < fewest) { fewest = count; sides = [sa, sb]; chosen = shape; mid = at; }
      if (!count) break;
    }
    if (chosen) laid.push(boxed(chosen));
    if (!sides) { const found = search(a, b, near); paths.set(l.id, found ? [pull(found[0], a), ...found, pull(found[found.length - 1], b)] : plain(a, b)); continue; }
    const line = { l, a, b, sides, rects, mid, f: [...mid] }; drawn.push(line);
    [[l.from, b], [l.to, a]].forEach(([id, other], end) => {
      const key = id + sides[end]; if (!slots.has(key)) slots.set(key, []);
      slots.get(key).push({ line, end, room: span(trunk, nodes[id], sides[end], other), at: sides[end] === 'R' || sides[end] === 'L' ? other.y + other.height / 2 : other.x + other.width / 2 });
    });
  }
  for (const list of slots.values()) list.sort((p, q) => p.at - q.at).forEach((s, i) => { s.line.f[s.end] = within(s.room, (i + 1) / (list.length + 1)); });
  // Lines between like sides run in lanes: the shorter inside, the longer (and those with words) further out, so no two share a stretch.
  const lanes = [], size = ({ l, a, b, sides: [sa, sb], f }) => Math.abs(port(a, sa, f[0])[OUT[sa][0] ? 1 : 0] - port(b, sb, f[1])[OUT[sa][0] ? 1 : 0]);
  const named = ({ l }) => (l.label && l.label !== l.type ? 1 : 0);
  for (const line of drawn.sort((x, y) => (x.sides[0] === x.sides[1]) - (y.sides[0] === y.sides[1]) || named(x) - named(y) || size(x) - size(y))) {
    const { l, a, b, sides: [sa, sb], rects, mid, f } = line, from = port(a, sa, f[0]), to = port(b, sb, f[1]);
    if (sa !== sb) { const spread = curve(from, sa, to, sb); paths.set(l.id, clear(spread, rects) ? spread : curve(port(a, sa, mid[0]), sa, port(b, sb, mid[1]), sb)); continue; }
    const axis = OUT[sa][0] ? 0 : 1, way = OUT[sa][0] + OUT[sa][1], lo = Math.min(from[1 - axis], to[1 - axis]), hi = Math.max(from[1 - axis], to[1 - axis]), edge = way * Math.max(way * from[axis], way * to[axis]);
    let reach = 12; // step outward past every lane already taken beside the same stretch
    for (let moved = true; moved;) { moved = false; for (const o of lanes) { const at = way * (edge - o.edge) + reach, gap = named(line) || o.named ? 16 : 8; if (o.side === sa && o.lo < hi + 6 && o.hi > lo - 6 && at > o.reach - gap && at < o.reach + gap) { reach += o.reach + gap - at; moved = true; } } }
    let path = bracket(from, to, sa, reach); if (!clear(path, rects)) { reach = 12; path = bracket(port(a, sa, mid[0]), port(b, sb, mid[1]), sa, reach); }
    paths.set(l.id, path); lanes.push({ side: sa, lo, hi, edge, reach, named: named(line) });
    if (axis === 0) upright.set(l.id, [edge + way * reach, lo, hi]); // words read up along its long side
  }
  const words = placeWords(nodes, links, paths, upright), over = [...trunk];
  for (const l of links) { const path = paths.get(l.id); if (!path) continue; paths.set(l.id, hop(path, crossings(path, over))); over.push(boxed(path)); }
  return { paths, words };
}
// Words get a spot on their own line, as free of other lines, topics and words as can be. Beside an upright bracket they read
// up along it, which hides no neighbor and needs no extra room.
function placeWords(nodes, links, paths, upright) {
  const words = new Map(), taken = [], cards = Object.values(nodes).map((n) => grow(n, 2));
  const length = (path) => path.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), 0);
  const named = links.filter((l) => paths.has(l.id) && l.label && l.label !== l.type).sort((p, q) => length(paths.get(p.id)) - length(paths.get(q.id)));
  for (const l of named) {
    const w = l.label.length * 9 + 14, path = paths.get(l.id), side = upright.get(l.id); let best = null;
    for (const t of [.5, .38, .62, .25, .75, .12, .88]) {
      const [x, y] = side ? [side[0], side[1] + (side[2] - side[1]) * t] : along(path, t), hw = side ? 13 : w / 2, hh = side ? w / 2 : 13, box = { x0: x - hw, y0: y - hh, x1: x + hw, y1: y + hh };
      const hits = (r) => r.x0 < box.x1 && r.x1 > box.x0 && r.y0 < box.y1 && r.y1 > box.y0;
      let score = Math.abs(t - .5) + 20 * (cards.filter(hits).length + taken.filter(hits).length);
      for (const [id, other] of paths) if (id !== l.id && !clear(other, [box])) score += 4;
      if (!best || score < best.score) best = { score, at: [x, y, !!side], box };
    }
    words.set(l.id, best.at); taken.push(best.box);
  }
  return words;
}
const cache = new WeakMap(); // per layout: routes are worked out once, not on every frame
/** Points [[x, y], ...] of a line {id, from, to}. nodes: the layout's nodesById; links: every line on the map. */
export function routeLink(nodes, link, links) {
  let known = cache.get(nodes);
  if (!known || known.links !== links) cache.set(nodes, known = { links, ...arrange(nodes, links) });
  let path = known.paths.get(link.id);
  if (!path) known.paths.set(link.id, path = plain(nodes[link.from], nodes[link.to]));
  return path;
}
/** Where a line's words go. */
export function wordsAt(nodes, link, links) {
  const path = routeLink(nodes, link, links);
  return cache.get(nodes).words.get(link.id) ?? along(path, .5);
}
/** The map's bounds, widened so that no line or words are cut off. */
export function withLines(layout, links, radial) {
  const { bounds: b, nodesById } = layout; know(layout, radial);
  let x0 = b.x, y0 = b.y, x1 = b.x + b.width, y1 = b.y + b.height, left = ROUTED;
  for (const l of links) {
    if (!nodesById[l.from] || !nodesById[l.to] || left-- <= 0) continue;
    const points = [...routeLink(nodesById, l, links)];
    if (l.label && l.label !== l.type) { const [x, y, up] = wordsAt(nodesById, l, links), half = l.label.length * 5.5 + 10, hw = up ? 14 : half, hh = up ? half : 14; points.push([x - hw, y - hh], [x + hw, y + hh]); }
    for (const [x, y] of points) { x0 = Math.min(x0, x - 8); y0 = Math.min(y0, y - 8); x1 = Math.max(x1, x + 8); y1 = Math.max(y1, y + 8); }
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}
/** The point a share t of the way along a route. */
export function along(path, t) {
  const len = (i) => Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  let total = 0; for (let i = 1; i < path.length; i += 1) total += len(i);
  let left = total * t;
  for (let i = 1; i < path.length; i += 1) { const l = len(i); if (left <= l && l) { const s = left / l; return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * s, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * s]; } left -= l; }
  return path[0];
}
/** Draws the route with rounded bends into a canvas path (or anything with moveTo, lineTo, quadraticCurveTo). */
export function trace(pen, path, radius = 28) {
  pen.moveTo(path[0][0], path[0][1]);
  for (let i = 1; i < path.length - 1; i += 1) {
    const [px, py] = path[i - 1], [x, y] = path[i], [nx, ny] = path[i + 1], l1 = Math.hypot(x - px, y - py) || 1, l2 = Math.hypot(nx - x, ny - y) || 1, r = Math.min(radius, l1 / 2, l2 / 2);
    pen.lineTo(x - (x - px) / l1 * r, y - (y - py) / l1 * r); pen.quadraticCurveTo(x, y, x + (nx - x) / l2 * r, y + (ny - y) / l2 * r);
  }
  const end = path[path.length - 1]; pen.lineTo(end[0], end[1]);
}
/** True when (x, y) is within reach of the route. */
export function nearRoute(path, x, y, reach) {
  for (let i = 1; i < path.length; i += 1) {
    const [ax, ay] = path[i - 1], dx = path[i][0] - ax, dy = path[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - ax - t * dx, y - ay - t * dy) <= reach) return true;
  }
  return false;
}
