// Gliding: when the map re-arranges (a move, a fold, a new topic), topics slide from their old place to the new one instead of jumping.
// Pure functions; the page asks for an in-between layout at progress p (0 to 1) and draws it like any other layout.
export const GLIDE_MS = 200;
export const GLIDE_MAX_TOPICS = 400;
export const ease = (p) => 1 - (1 - p) * (1 - p) * (1 - p);
export const easeInOut = (p) => p < .5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2; // slow start, slow finish: for whole layout changes
const mix = (a, b, t) => a + (b - a) * t;
export function glideLayout(from, to, p, curve = ease) {
  const t = curve(Math.max(0, Math.min(1, p)));
  if (t >= 1) return to;
  const nodesById = {};
  for (const id in to.nodesById) {
    const b = to.nodesById[id], a = from.nodesById[id];
    nodesById[id] = a ? { ...b, x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), width: mix(a.width, b.width, t), height: mix(a.height, b.height, t) } : b;
  }
  const before = new Map(); for (const e of from.structuralEdges) before.set(e.childId, e);
  const structuralEdges = to.structuralEdges.map((e) => {
    const o = before.get(e.childId); if (!o || !e.from || !o.from) return e;
    return { ...e, from: { x: mix(o.from.x, e.from.x, t), y: mix(o.from.y, e.from.y, t) }, to: { x: mix(o.to.x, e.to.x, t), y: mix(o.to.y, e.to.y, t) } };
  });
  return { ...to, moving: true, nodesById, structuralEdges };
}
// True when a glide is worth drawing: something actually moved.
export function layoutMoved(from, to) {
  for (const id in to.nodesById) { const a = from.nodesById[id], b = to.nodesById[id]; if (a && (Math.abs(a.x - b.x) > .5 || Math.abs(a.y - b.y) > .5)) return true; }
  return false;
}
