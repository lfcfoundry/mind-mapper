// Where a dotted line between two topics runs: around every topic in the way, never through or under one. Pure functions.
const PAD = 12, TURN = 24, MOST = 90; // clearance around topics, cost of a bend, most topics routed around (beyond it the line is a simple curve)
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
const cache = new WeakMap(); // per layout: routes are worked out once, not on every frame
/** Points [[x, y], ...] from topic a to topic b. nodes: the layout's nodesById. */
export function routeLink(nodes, fromId, toId) {
  let known = cache.get(nodes); if (!known) cache.set(nodes, known = new Map());
  const key = fromId + '\u0000' + toId; let path = known.get(key);
  if (path) return path;
  const a = nodes[fromId], b = nodes[toId];
  const x0 = Math.min(a.x, b.x) - 200, y0 = Math.min(a.y, b.y) - 120, x1 = Math.max(a.x + a.width, b.x + b.width) + 200, y1 = Math.max(a.y + a.height, b.y + b.height) + 120, near = [];
  if (known.size < 40) for (const id in nodes) { const n = nodes[id]; if (n.x < x1 && n.x + n.width > x0 && n.y < y1 && n.y + n.height > y0 && near.push(n) > MOST) break; }
  const found = near.length && near.length <= MOST ? search(a, b, near) : null;
  path = found ? [pull(found[0], a), ...found, pull(found[found.length - 1], b)] : plain(a, b);
  known.set(key, path); return path;
}
/** The point halfway along a route, for its words. */
export function halfway(path) {
  const len = (i) => Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  let total = 0; for (let i = 1; i < path.length; i += 1) total += len(i);
  let left = total / 2;
  for (let i = 1; i < path.length; i += 1) { const l = len(i); if (left <= l && l) { const t = left / l; return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t]; } left -= l; }
  return path[0];
}
/** Draws the route with rounded bends into a canvas path (or anything with moveTo, lineTo, quadraticCurveTo). */
export function trace(pen, path, radius = 14) {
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
