// Drag to move: where would a dragged topic land? Pure functions, no page needed.
// Anywhere on a topic = becomes its child (last). The narrow gap just before or after it, along the sibling direction = lands beside it.
const GAP = 9;
function subtreeIds(nodes, id) {
  const kids = new Map();
  for (const n of nodes) if (n.parentId != null) (kids.get(n.parentId) ?? kids.set(n.parentId, []).get(n.parentId)).push(n.id);
  const out = new Set([id]), stack = [id];
  while (stack.length) for (const k of kids.get(stack.pop()) ?? []) if (!out.has(k)) { out.add(k); stack.push(k); }
  return out;
}
export function dropTarget(layout, nodes, draggedId, world, vertical = false) {
  const dragged = nodes.find((n) => n.id === draggedId);
  if (!dragged || dragged.parentId == null) return null;
  const banned = subtreeIds(nodes, draggedId);
  const upright = (n) => (typeof vertical === 'function' ? vertical(n) : vertical);
  let hit = null, beside = null;
  for (const n of nodes) {
    if (banned.has(n.id)) continue;
    const r = layout.nodesById[n.id]; if (!r) continue;
    const dx = Math.max(r.x - world.x, 0, world.x - r.x - r.width), dy = Math.max(r.y - world.y, 0, world.y - r.y - r.height);
    if (!dx && !dy) hit = n;
    else if (n.parentId != null && (upright(n) ? !dy && dx <= GAP : !dx && dy <= GAP)) beside = n;
  }
  if (!hit && !beside) return null;
  const onto = !!hit; hit ??= beside;
  const r = layout.nodesById[hit.id];
  const rect = { x: r.x, y: r.y, width: r.width, height: r.height };
  const siblingsOf = (pid) => nodes.filter((n) => n.parentId === pid && n.id !== draggedId).sort((a, b) => a.order - b.order);
  if (onto) return { kind: 'child', targetId: hit.id, parentId: hit.id, index: siblingsOf(hit.id).length, noop: dragged.parentId === hit.id, rect };
  vertical = upright(hit);
  const before = vertical ? world.x < r.x : world.y < r.y, list = siblingsOf(hit.parentId), pos = list.findIndex((n) => n.id === hit.id);
  const index = before ? pos : pos + 1;
  const line = vertical
    ? { x1: before ? r.x - 6 : r.x + r.width + 6, y1: r.y - 4, x2: before ? r.x - 6 : r.x + r.width + 6, y2: r.y + r.height + 4 }
    : { x1: r.x - 4, y1: before ? r.y - 6 : r.y + r.height + 6, x2: r.x + r.width + 4, y2: before ? r.y - 6 : r.y + r.height + 6 };
  return { kind: before ? 'before' : 'after', targetId: hit.id, parentId: hit.parentId, index, noop: dragged.parentId === hit.parentId && dragged.order === index, rect, line };
}
// Keyboard moves (Alt + arrow keys): up/down = earlier/later among siblings, out = beside its parent, in = under the sibling above.
export function keyboardMove(nodes, id, step) {
  const n = nodes.find((x) => x.id === id);
  if (!n || n.parentId == null) return null;
  const sibs = nodes.filter((x) => x.parentId === n.parentId).sort((a, b) => a.order - b.order), pos = sibs.findIndex((x) => x.id === id);
  if (step === 'earlier') return pos > 0 ? { parentId: n.parentId, index: pos - 1 } : null;
  if (step === 'later') return pos < sibs.length - 1 ? { parentId: n.parentId, index: pos + 1 } : null;
  if (step === 'out') {
    const parent = nodes.find((x) => x.id === n.parentId);
    if (!parent || parent.parentId == null) return null;
    const pSibs = nodes.filter((x) => x.parentId === parent.parentId).sort((a, b) => a.order - b.order);
    return { parentId: parent.parentId, index: pSibs.findIndex((x) => x.id === parent.id) + 1 };
  }
  if (step === 'in') {
    if (pos === 0) return null;
    const above = sibs[pos - 1];
    return { parentId: above.id, index: nodes.filter((x) => x.parentId === above.id).length };
  }
  return null;
}
