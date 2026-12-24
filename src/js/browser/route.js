// Where a dotted line between two topics runs: around every topic in the way, never through or under one. Pure functions.
const PAD = 12, TURN = 24, MOST = 90, ROUTED = 40, STEPS = 24; // clearance around topics, cost of a bend, most topics routed around (beyond it the line is straight)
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
// A smooth curve that leaves and arrives square to its edges: an S between facing sides, an arc out and back between like sides.
function curve(p, sa, q, sb, more = 0) {
  const [ux, uy] = OUT[sa], [vx, vy] = OUT[sb]; let c1, c2;
  if (sa === sb) {
    const axis = ux ? 0 : 1, way = ux + uy, reach = more + 26 + Math.min(50, Math.hypot(q[0] - p[0], q[1] - p[1]) * .1), edge = way * Math.max(way * p[axis], way * q[axis]) + way * reach * 1.33;
    c1 = [...p]; c2 = [...q]; c1[axis] = c2[axis] = edge;
  } else {
    const h = Math.max(24, Math.abs(ux ? q[0] - p[0] : q[1] - p[1]) / 2);
    c1 = [p[0] + ux * h, p[1] + uy * h]; c2 = [q[0] + vx * h, q[1] + vy * h];
  }
  const path = [];
  for (let i = 0; i <= STEPS; i += 1) { const t = i / STEPS, m = 1 - t, a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t; path.push([a * p[0] + b * c1[0] + c * c2[0] + d * q[0], a * p[1] + b * c1[1] + c * c2[1] + d * q[1]]); }
  return path;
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
// Works out the first ROUTED lines together, so that lines sharing an edge of a topic get their own places along it.
function arrange(nodes, links) {
  const paths = new Map(), drawn = [], slots = new Map(), wider = new Map();
  for (const l of links) {
    const a = nodes[l.from], b = nodes[l.to]; if (!a || !b) continue;
    if (paths.size + drawn.length >= ROUTED) break;
    const near = around(nodes, a, b); if (!near) { paths.set(l.id, plain(a, b)); continue; }
    const rects = near.map((n) => grow(n, n === a || n === b ? -1 : 4));
    const straight = facing(a, b), tight = Math.max(b.y - a.y - a.height, a.y - b.y - b.height) < 40 && a.x < b.x + b.width && b.x < a.x + a.width; // stacked close: an arc leaves room for words
    const sides = [...(tight ? [] : [straight]), ['R', 'R'], ['L', 'L'], ['B', 'B'], ['T', 'T'], straight].find(([sa, sb]) => clear(curve(port(a, sa, .5), sa, port(b, sb, .5), sb), rects));
    if (!sides) { const found = search(a, b, near); paths.set(l.id, found ? [pull(found[0], a), ...found, pull(found[found.length - 1], b)] : plain(a, b)); continue; }
    const line = { l, a, b, sides, rects, f: [.5, .5] }; drawn.push(line);
    [[l.from, b], [l.to, a]].forEach(([id, other], end) => {
      const key = id + sides[end]; if (!slots.has(key)) slots.set(key, []);
      slots.get(key).push({ line, end, at: sides[end] === 'R' || sides[end] === 'L' ? other.y + other.height / 2 : other.x + other.width / 2 });
    });
  }
  for (const list of slots.values()) list.sort((p, q) => p.at - q.at).forEach((s, i) => { s.line.f[s.end] = (i + 1) / (list.length + 1); });
  for (const { l, a, b, sides: [sa, sb], rects, f } of drawn) {
    const spread = curve(port(a, sa, f[0]), sa, port(b, sb, f[1]), sb);
    const ok = clear(spread, rects), from = port(a, sa, ok ? f[0] : .5), to = port(b, sb, ok ? f[1] : .5);
    paths.set(l.id, ok ? spread : curve(from, sa, to, sb));
    if (sa === sb) wider.set(l.id, [35, 70, 105].map((more) => curve(from, sa, to, sb, more)).filter((p) => clear(p, rects)));
  }
  return { paths, words: placeWords(nodes, links, paths, wider) };
}
// Words get a spot on their own line, as free of other lines, topics and words as can be; an arc may swing out further to find one.
function placeWords(nodes, links, paths, wider) {
  const words = new Map(), taken = [], cards = Object.values(nodes).map((n) => grow(n, 2));
  const length = (path) => path.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), 0);
  const named = links.filter((l) => paths.has(l.id) && l.label && l.label !== l.type).sort((p, q) => length(paths.get(p.id)) - length(paths.get(q.id)));
  for (const l of named) {
    const w = l.label.length * 9 + 14; let best = null;
    [paths.get(l.id), ...(wider.get(l.id) ?? [])].forEach((path, out) => {
      for (const t of [.5, .38, .62, .25, .75, .12, .88]) for (const side of [0, .35, -.35]) {
        const [px, py] = along(path, t), x = px + side * w, box = { x0: x - w / 2, y0: py - 13, x1: x + w / 2, y1: py + 13 };
        const hits = (r) => r.x0 < box.x1 && r.x1 > box.x0 && r.y0 < box.y1 && r.y1 > box.y0;
        let score = out * 1.5 + Math.abs(t - .5) + Math.abs(side) + 20 * (cards.filter(hits).length + taken.filter(hits).length);
        for (const [id, other] of paths) if (id !== l.id && !clear(other, [box])) score += 4;
        if (!best || score < best.score) best = { score, path, at: [x, py], box };
      }
    });
    paths.set(l.id, best.path); words.set(l.id, best.at); taken.push(best.box);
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
export function withLines({ bounds: b, nodesById }, links) {
  let x0 = b.x, y0 = b.y, x1 = b.x + b.width, y1 = b.y + b.height, left = ROUTED;
  for (const l of links) {
    if (!nodesById[l.from] || !nodesById[l.to] || left-- <= 0) continue;
    const points = [...routeLink(nodesById, l, links)];
    if (l.label && l.label !== l.type) { const [x, y] = wordsAt(nodesById, l, links), half = l.label.length * 5.5 + 10; points.push([x - half, y - 14], [x + half, y + 14]); }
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
