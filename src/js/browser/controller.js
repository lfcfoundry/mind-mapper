import { createCommandHistory } from '../commands/history.js';
import { layoutValidatedDocument, prepareLayoutTree } from '../layout/layout.js';
import { measureLabel, measureRoot } from './measurement.js';
import { fold, ITEM_KINDS, LINK_TYPES } from '../model/v2.js';
// Outline order. A generator so a big map can build it in slices: it pauses (yield) when due() says the slice is used up; hierarchy() runs it to the end at once.
function* hierarchySteps(document, due) {
  const nodes = document.document.nodes, children = new Map();
  for (let i = 0; i < nodes.length; i += 1) { children.set(nodes[i].id, []); if ((i & 4095) === 4095 && due()) yield; }
  for (let i = 0; i < nodes.length; i += 1) { const node = nodes[i]; if (node.parentId !== null) children.get(node.parentId).push(node); if ((i & 4095) === 4095 && due()) yield; }
  let n = 0;
  for (const list of children.values()) { if (list.length > 1) list.sort((a, b) => a.order - b.order); if ((++n & 4095) === 0 && due()) yield; }
  const result = [], stack = [{ node: nodes.find((x) => x.id === document.document.rootId), depth: 0 }];
  while (stack.length) {
    const item = stack.pop(); result.push(item);
    const list = children.get(item.node.id);
    for (let i = list.length - 1; i >= 0; i -= 1) stack.push({ node: list[i], depth: item.depth + 1 });
    if ((result.length & 4095) === 0 && due()) yield;
  }
  return result;
}
export function hierarchy(document) { return hierarchySteps(document, () => false).next().value; }
export function hierarchyStepper(document, due) { return hierarchySteps(document, due); }
// Explicit paging stays possible; application selection updates reveal the selected item.
export function outlinePage(ordered, selectedId, page, pageSize, followSelection = false) {
  const index = ordered.findIndex(({ node }) => node.id === selectedId);
  const requested = followSelection && index >= 0 ? Math.floor(index / pageSize) : page;
  return Math.max(0, Math.min(requested, Math.ceil(ordered.length / pageSize) - 1));
}
const TYPED_LABEL = new Set(['supports', 'contradicts', 'causes']);
const SPOT = /~spot:(-?\d+),(-?\d+),(.*)$/s;
export function createEditor(document, measure, idFactory, historyOptions = {}, sidecar = { items: new Map(), links: new Map(), homes: new Map(), quotes: [] }, premeasured = null, precomputed = null) {
  sidecar.quotes ??= [];
  // One undo order for tree edits (kept in the command history) and studio edits (kind, note, status, quotes), which only touch the sidecar.
  const order = [], redoOrder = [];
  const snap = () => ({ items: new Map([...sidecar.items].map(([k, v]) => [k, { ...v }])), links: new Map([...sidecar.links].map(([k, v]) => [k, { ...v }])), quotes: sidecar.quotes.map((q) => ({ ...q })) });
  const restore = (z) => { sidecar.items = z.items; sidecar.links = z.links; sidecar.quotes = z.quotes; };
  const nextEditId = (prefix) => { let id; do id = idFactory(prefix); while (current.document.nodes.some((n) => n.id === id) || current.document.relationships.some((r) => r.id === id) || sidecar.quotes.some((q) => q.id === id)); return id; };
  const history = createCommandHistory(document, { idFactory, ...historyOptions });
  let current = history.getDocument(), selectedId = current.document.rootId, editing = null, mode = 'left-to-right';
  let layout, generation = 0;
  const pins = new Map(); // hand-placed topics: id -> {dx, dy} from the parent. Saved inside the id of the topic's "contains" link,
  // the one place in the file that every earlier version accepts, ignores and writes back unchanged.
  for (const n of document.document.nodes) {
    const at = SPOT.exec(sidecar.homes.get(n.id) ?? '');
    if (at && at[3] === n.parentId) pins.set(n.id, { dx: Number(at[1]), dy: Number(at[2]) });
  }
  function writeSpots() {
    for (const n of current.document.nodes) {
      if (n.parentId === null) continue;
      const had = sidecar.homes.get(n.id), pin = pins.get(n.id), base = had === undefined ? `contains-${n.id}` : had.replace(SPOT, '');
      const next = pin ? `${base}~spot:${Math.round(pin.dx)},${Math.round(pin.dy)},${n.parentId}` : base;
      if (next !== had && (pin || had !== undefined)) sidecar.homes.set(n.id, next);
    }
  }
  const folded = new Set(); let hidden = null; // folded topics hide their whole branch; this is view state only (not saved, not part of Undo)
  function computeHidden() {
    hidden = null; if (!folded.size) return;
    const kids = new Map(); for (const n of current.document.nodes) if (n.parentId != null) (kids.get(n.parentId) ?? kids.set(n.parentId, []).get(n.parentId)).push(n.id);
    for (const id of [...folded]) if (!kids.has(id) || !current.document.nodes.some((n) => n.id === id)) folded.delete(id);
    if (!folded.size) return; hidden = new Set(); const stack = [];
    for (const id of folded) stack.push(...kids.get(id));
    while (stack.length) { const id = stack.pop(); if (hidden.has(id)) continue; hidden.add(id); const k = kids.get(id); if (k) stack.push(...k); }
  }
  const measurements = premeasured || new Map(); // premeasured: label sizes a big file's open already worked out in short steps
  let treeCache = null; // tree shape is reused for renames and layout switches; any structural change drops it
  function relayout(structural = true) {
    computeHidden(); const sizes = new Map(), ids = new Set();
    for (const node of current.document.nodes) {
      ids.add(node.id);
      if (measurements.get(node.id)?.label !== node.label) measurements.set(node.id, { label: node.label, ...(node.parentId === null ? measureRoot : measureLabel)(node.label, measure) });
      if (!hidden?.has(node.id)) sizes.set(node.id, measurements.get(node.id));
    }
    for (const id of measurements.keys()) if (!ids.has(id)) measurements.delete(id);
    const shown = hidden ? { ...current, document: { ...current.document, nodes: current.document.nodes.filter((n) => !hidden.has(n.id)), relationships: current.document.relationships.filter((r) => !hidden.has(r.sourceId) && !hidden.has(r.targetId)) } } : current;
    if (structural || !treeCache) treeCache = prepareLayoutTree(shown);
    const auto = () => { // the whole map laid out tidily; with hand-placed topics it is only worked out if needed
      const result = layoutValidatedDocument(shown, mode === 'radial' ? { type: 'radial', trustedSizes: sizes, preparedTree: treeCache }
        : { type: 'tree', direction: mode, trustedSizes: sizes, preparedTree: treeCache });
      if (!result.ok) throw new Error(result.errors.map((e) => e.message).join(' '));
      return result.layout;
    };
    layout = pins.size ? placeByHand(auto, shown, sizes) : auto(); generation += 1;
  }
  // TRIAL: hand-placed topics. Kept in the page only, as a set distance from the parent; the branch travels along.
  function placeByHand(auto, shown, sizes) {
    const full = treeCache, live = new Set(current.document.nodes.map((n) => n.id));
    const held = new Map([...pins].filter(([id]) => live.has(id) && id !== current.document.rootId && !hidden?.has(id))); // a deleted topic keeps its spot for Undo
    if (!held.size) return auto();
    const byId = new Map(shown.document.nodes.map((n) => [n.id, n])), group = new Map(), members = new Map();
    for (const id of full.preorder) { const g = id === current.document.rootId || held.has(id) ? id : group.get(byId.get(id).parentId); group.set(id, g); if (!members.has(g)) members.set(g, []); members.get(g).push(byId.get(id)); }
    const horizontal = mode !== 'top-to-bottom' && mode !== 'bottom-to-top', threaded = ['thread', 'columns', 'timeline'].includes(mode), nodesById = {}, edges = new Map();
    let base = null; // the center group's layout: same type, direction and options as the whole map's
    for (const [rootId, list] of members) {
      const pin = held.get(rootId), orders = new Map();
      const nodes = [...list].sort((a, b) => a.order - b.order).map((n) => { if (n.id === rootId) return { ...n, parentId: null, order: 0 }; const order = orders.get(n.parentId) ?? 0; orders.set(n.parentId, order + 1); return { ...n, order }; });
      const doc = { ...shown, document: { ...shown.document, rootId, nodes, relationships: [] } };
      const side = !pin ? mode : mode === 'radial' || mode === 'both' ? (pin.dx < 0 ? 'right-to-left' : 'left-to-right') : mode === 'columns' || mode === 'timeline' ? 'thread' : mode;
      const trusted = new Map(nodes.map((n) => [n.id, sizes.get(n.id)]));
      const r = layoutValidatedDocument(doc, side === 'radial' ? { type: 'radial', trustedSizes: trusted } : { type: 'tree', direction: side, trustedSizes: trusted });
      if (!r.ok) return auto();
      if (!pin) base = r.layout;
      let sx = 0, sy = 0;
      if (pin) { const parent = nodesById[byId.get(rootId).parentId], own = r.layout.nodesById[rootId]; sx = parent.x + pin.dx - own.x; sy = parent.y + pin.dy - own.y; }
      for (const n of nodes) { const p = r.layout.nodesById[n.id]; nodesById[n.id] = { ...p, x: p.x + sx, y: p.y + sy, depth: full.depthById.get(n.id) }; }
      for (const e of r.layout.structuralEdges) edges.set(e.childId, { ...e, ...(side === 'thread' && mode !== 'thread' ? { route: 'thread' } : {}), from: { x: e.from.x + sx, y: e.from.y + sy }, to: { x: e.to.x + sx, y: e.to.y + sy } });
      if (pin) {
        const parentId = byId.get(rootId).parentId, a = nodesById[parentId], b = nodesById[rootId];
        let from, to;
        if (threaded) { from = { x: a.x + 14, y: a.y + a.height }; to = b.x === a.x ? { x: b.x + 14, y: b.y } : { x: b.x, y: b.y + b.height / 2 }; if (b.y < a.y + a.height) { from = { x: a.x + (b.x < a.x ? 0 : a.width), y: a.y + a.height / 2 }; to = { x: b.x + (b.x < a.x ? b.width : 0), y: b.y + b.height / 2 }; } }
        else if (horizontal) { const left = b.x + b.width / 2 < a.x + a.width / 2; from = { x: a.x + (left ? 0 : a.width), y: a.y + a.height / 2 }; to = { x: b.x + (left ? b.width : 0), y: b.y + b.height / 2 }; }
        else { const up = b.y < a.y; from = { x: a.x + a.width / 2, y: a.y + (up ? 0 : a.height) }; to = { x: b.x + b.width / 2, y: b.y + (up ? b.height : 0) }; }
        edges.set(rootId, { parentId, childId: rootId, from, to, ...(threaded && mode !== 'thread' && b.y >= a.y + a.height ? { route: 'thread' } : {}) });
      }
    }
    const all = Object.values(nodesById), m = 24, minX = Math.min(...all.map((n) => n.x)) - m, minY = Math.min(...all.map((n) => n.y)) - m;
    const bounds = { x: minX, y: minY, width: Math.max(...all.map((n) => n.x + n.width)) + m - minX, height: Math.max(...all.map((n) => n.y + n.height)) + m - minY };
    return { ...base, nodesById, structuralEdges: full.preorder.filter((id) => edges.has(id)).map((id) => edges.get(id)), bounds };
  }
  function setPins(next) { pins.clear(); for (const [id, at] of next) pins.set(id, at); relayout(false); }
  let metaVersion = 0, linkCache = null, linkEpoch = 0;
  function track(result) { if (result.ok && result.changed) { order.push({ t: 'tree' }); redoOrder.length = 0; } return result; }
  function meta(mutate) { const before = snap(); mutate(); order.push({ t: 'meta', before }); redoOrder.length = 0; metaVersion += 1; return { ok: true, changed: true }; }
  function setField(id, field, text, max) {
    if (!current.document.nodes.some((n) => n.id === id)) return { ok: false, error: { message: 'That topic does not exist.' } };
    if (typeof text !== 'string' || [...text].length > max) return { ok: false, error: { message: field + ' is too long.' } };
    return meta(() => { const cur = { ...(sidecar.items.get(id) ?? { kind: 'idea' }) }; if (text.trim() === '') delete cur[field]; else cur[field] = text; sidecar.items.set(id, cur); });
  }
  function accept(result, structural = true, keepLinks = false) {
    if (result.ok && result.changed) {
      if (!keepLinks) linkEpoch += 1; // renames and new topics never touch links, so the typed-link list is kept for them
      current = result.document;
      if (!current.document.nodes.some((n) => n.id === selectedId)) selectedId = current.document.rootId;
      relayout(structural);
    }
    return result;
  }
  if (precomputed && precomputed.result.ok && !pins.size) { treeCache = precomputed.tree; layout = precomputed.result.layout; generation += 1; } else relayout(); // precomputed: a big file's layout already worked out in short steps
  return {
    get document() { return history.getDocument(); }, get model() { writeSpots(); return fold(current, sidecar); }, get layout() { return layout; }, get sidecar() { return sidecar; }, get layoutMode() { return mode; }, get rootId() { return current.document.rootId; },
    get selectedId() { return selectedId; }, get editing() { return editing && { ...editing }; },
    get mode() { return mode; }, get generation() { return generation; },
    
    measurement(id) { return measurements.get(id); },
    select(id) {
      selectedId = current.document.nodes.some((n) => n.id === id) ? id : null;
      if (selectedId && hidden?.has(selectedId)) { // a hidden topic (found by Find, or picked in a list) opens the branches above it
        const byId = new Map(current.document.nodes.map((n) => [n.id, n])); for (let p = byId.get(selectedId).parentId; p != null; p = byId.get(p)?.parentId) folded.delete(p);
        relayout(true);
      }
    },
    isHidden(id) { return !!hidden && hidden.has(id); },
    isFolded(id) { return folded.has(id); },
    get foldedIds() { return [...folded]; },
    hiddenCount(id) { // topics hidden under a folded topic
      if (!folded.has(id)) return 0; const kids = new Map(); for (const n of current.document.nodes) if (n.parentId != null) (kids.get(n.parentId) ?? kids.set(n.parentId, []).get(n.parentId)).push(n.id);
      let count = 0; const stack = [...(kids.get(id) ?? [])]; while (stack.length) { const k = stack.pop(); count += 1; stack.push(...(kids.get(k) ?? [])); } return count;
    },
    toggleFold(id = selectedId) { // Space on the map, or the +N mark
      if (!current.document.nodes.some((n) => n.id === id)) return { ok: false, error: { message: 'Select a topic first.' } };
      if (folded.has(id)) folded.delete(id);
      else { if (!current.document.nodes.some((n) => n.parentId === id)) return { ok: false, error: { message: 'That topic has no branches to fold.' } }; folded.add(id); }
      relayout(true); if (hidden?.has(selectedId)) selectedId = id;
      return { ok: true, folded: folded.has(id) };
    },
    unfoldAll() { folded.clear(); relayout(true); },
    setLayout(value) {
      if (!['left-to-right', 'right-to-left', 'top-to-bottom', 'bottom-to-top', 'radial', 'thread', 'both', 'columns', 'timeline'].includes(value)) return false;
      mode = value; relayout(false); return true;
    },
    beginEdit() {
      const node = current.document.nodes.find((n) => n.id === selectedId);
      if (!node) return null;
      editing = { id: node.id, label: node.label }; return { ...editing };
    },
    commitEdit(label) {
      if (!editing) return { ok: false, error: { message: 'No label is being edited.' } };
      const result = track(accept(history.execute({ type: 'node.rename', nodeId: editing.id, label }), false, true));
      if (result.ok) editing = null;
      return result;
    },
    cancelEdit() { editing = null; },
    addChild(label = 'New idea') {
      if (!selectedId) return { ok: false, error: { message: 'Select a parent node first.' } };
      if (folded.has(selectedId)) { folded.delete(selectedId); }
      const result = track(accept(history.execute({ type: 'node.addChild', parentId: selectedId, label }), true, true));
      if (result.ok) selectedId = result.document.document.nodes.at(-1).id;
      return result;
    },
    addSibling() { // a new topic right after the selected one; the center topic has no neighbors, so it gets a child instead
      if (!selectedId) return { ok: false, error: { message: 'Select a topic first.' } };
      const node = current.document.nodes.find((n) => n.id === selectedId);
      if (!node || node.parentId === null || node.parentId === undefined) return this.addChild();
      const index = current.document.nodes.filter((n) => n.parentId === node.parentId && n.order < node.order).length + 1;
      const result = track(accept(history.execute({ type: 'node.addChild', parentId: node.parentId, index, label: 'New idea' }), true, true));
      if (result.ok) selectedId = result.document.document.nodes.at(-1).id;
      return result;
    },
    pasteList(parentId, items) { // a pasted outline: [{ depth, label }]; depth 0 = child of parentId; one Undo step for the whole paste
      if (!current.document.nodes.some((n) => n.id === parentId)) return { ok: false, error: { message: 'Select a topic to paste under.' } };
      if (!items.length) return { ok: false, error: { message: 'There is nothing to paste.' } };
      const stack = [parentId], commands = [];
      for (const item of items) {
        const parent = stack[Math.min(item.depth, stack.length - 1)], id = idFactory('node'); stack.length = Math.min(item.depth, stack.length - 1) + 1;
        commands.push({ type: 'node.addChild', id, parentId: parent, label: item.label }); stack.push(id);
      }
      const result = history.executeAll(commands), added = commands.length;
      if (!result.ok) return { ok: false, error: { message: result.error?.message ?? 'Could not paste.' } };
      folded.delete(parentId); order.push({ t: 'tree', n: added }); redoOrder.length = 0;
      const done = accept(result, true, true); selectedId = parentId; return { ...done, added };
    },
    get placedIds() { return [...pins.keys()].filter((id) => layout.nodesById[id]); },
    isPlaced(id) { return pins.has(id); },
    get placements() { return [...pins]; },
    place(id, x, y) { // one Undo step
      const node = current.document.nodes.find((n) => n.id === id), parent = node && layout.nodesById[node.parentId];
      if (!parent) return;
      const before = new Map(pins); pins.set(id, { dx: x - parent.x, dy: y - parent.y }); order.push({ t: 'pins', before }); redoOrder.length = 0; selectedId = id; relayout(false);
      // The parent can shift once this topic leaves the tidy layout; measure again so it lands exactly where it was let go.
      const after = layout.nodesById[node.parentId];
      if (after.x !== parent.x || after.y !== parent.y) { pins.set(id, { dx: x - after.x, dy: y - after.y }); relayout(false); }
    },
    unplace(id) { // tidy one topic, or all of them; one Undo step
      if (id ? !pins.has(id) : !pins.size) return;
      const before = new Map(pins); if (id) pins.delete(id); else pins.clear(); order.push({ t: 'pins', before }); redoOrder.length = 0; relayout(false);
    },
    moveTopic(nodeId, parentId, index) { // one Undo step; used by drag to move and the Alt+arrow keys
      folded.delete(parentId); const spot = pins.get(nodeId); pins.delete(nodeId);
      const result = track(accept(history.execute({ type: 'node.reparent', nodeId, parentId, index }), true, true));
      if (spot) { if (result.ok && result.changed) order[order.length - 1].spot = [nodeId, spot]; else { pins.set(nodeId, spot); relayout(true); } }
      if (result.ok) selectedId = nodeId;
      return result;
    },
    // Several picked topics at once. A topic under another picked one travels with it, so only the tops move.
    tops(ids) {
      const parent = new Map(current.document.nodes.map((n) => [n.id, n.parentId])), picked = new Set(ids);
      return [...picked].filter((id) => { let at = parent.get(id); if (at === undefined || at === null) return false; while (at !== null && at !== undefined) { if (picked.has(at)) return false; at = parent.get(at); } return true; });
    },
    moveTopics(ids, parentId) { // one Undo step; they land under parentId in map order
      const parentOf = new Map(current.document.nodes.map((n) => [n.id, n.parentId])), list = this.tops(ids).filter((id) => parentOf.get(id) !== parentId);
      if (!list.length) return { ok: true, changed: false };
      folded.delete(parentId); const spots = [], moving = new Set(list);
      const result = history.executeAll(hierarchy(current).filter((h) => moving.has(h.node.id)).map((h) => ({ type: 'node.reparent', nodeId: h.node.id, parentId }))); // each goes to the end of the list
      if (!result.ok) return { ok: false, error: { message: result.error?.message ?? 'Those topics cannot go there.' } };
      for (const id of list) if (pins.has(id)) { spots.push([id, pins.get(id)]); pins.delete(id); }
      order.push({ t: 'tree', n: result.steps, spots }); redoOrder.length = 0; accept(result, true, true); return { ok: true, changed: true, moved: list };
    },
    placeMany(spots) { // [[id, x, y]] in map units; one Undo step
      const before = new Map(pins), want = new Map(spots.map(([id, x, y]) => [id, { x, y }])), parentOf = new Map(current.document.nodes.map((n) => [n.id, n.parentId]));
      for (let pass = 0; pass < 2; pass += 1) {
        for (const [id, at] of want) { const parent = layout.nodesById[parentOf.get(id)]; if (parent) pins.set(id, { dx: at.x - parent.x, dy: at.y - parent.y }); }
        relayout(false);
      }
      order.push({ t: 'pins', before }); redoOrder.length = 0;
    },
    addLinks(pairs) { // several dotted lines as one Undo step
      const used = new Set([...current.document.nodes.map((n) => n.id), ...current.document.relationships.map((r) => r.id), ...sidecar.quotes.map((q) => q.id)]);
      const ids = pairs.map(() => { let id; do id = idFactory('link'); while (used.has(id)); used.add(id); return id; });
      const result = history.executeAll(pairs.map(([from, to], i) => ({ type: 'relationship.add', id: ids[i], sourceId: from, targetId: to, direction: 'undirected', label: 'related' })), { skipFailures: true });
      let added = 0;
      if (!result.ok) { // the map as a whole was refused (say, it is at its limit for links): one at a time, as many as fit
        for (const [from, to] of pairs) if (this.addLink(from, to, 'related').ok) added += 1;
        if (added > 1) order.splice(-added, added, { t: 'tree', n: added });
        return added;
      }
      const like = this.crossLinks.find((l) => l.type === 'related' && l.style?.all); // "every dotted line on this map" covers new ones too
      result.results.forEach((r, i) => { if (r.ok) { added += 1; sidecar.links.set(ids[i], { type: 'related', label: like?.label || 'related', direction: 'undirected', ...(like ? { style: { ...like.style } } : {}) }); } });
      if (added) { order.push(added > 1 ? { t: 'tree', n: added } : { t: 'tree' }); redoOrder.length = 0; accept(result, false); }
      return added;
    },
    deleteSelected() {
      const node = current.document.nodes.find((n) => n.id === selectedId);
      const result = track(accept(history.execute({ type: 'node.deleteSubtree', nodeId: selectedId })));
      if (result.ok) selectedId = node.parentId;
      return result;
    },
    get canUndo() { return order.length > 0; }, get canRedo() { return redoOrder.length > 0; },
    undo() {
      const top = order.pop(); if (!top) return { ok: true, changed: false, document: history.getDocument() };
      redoOrder.push(top);
      if (top.t === 'pins') { top.after = new Map(pins); setPins(top.before); return { ok: true, changed: true, document: history.getDocument() }; }
      if (top.t === 'tree') { if (top.spot) pins.set(...top.spot); for (const s of top.spots ?? []) pins.set(...s); return accept(history.undo(top.n ?? 1)); }
      top.after = snap(); restore(top.before); metaVersion += 1; return { ok: true, changed: true, document: history.getDocument() };
    },
    redo() {
      const top = redoOrder.pop(); if (!top) return { ok: true, changed: false, document: history.getDocument() };
      order.push(top);
      if (top.t === 'pins') { setPins(top.after); return { ok: true, changed: true, document: history.getDocument() }; }
      if (top.t === 'tree') { if (top.spot) pins.delete(top.spot[0]); for (const s of top.spots ?? []) pins.delete(s[0]); return accept(history.redo(top.n ?? 1)); }
      restore(top.after); metaVersion += 1; return { ok: true, changed: true, document: history.getDocument() };
    },
    kindOf(id) { return sidecar.items.get(id)?.kind ?? 'idea'; }, // no allocation: the map draw asks this for every visible topic
    itemInfo(id) { const s = sidecar.items.get(id); return { kind: s?.kind ?? 'idea', note: s?.note ?? '', status: s?.status ?? '' }; },
    get quotes() { return sidecar.quotes.filter((q) => current.document.nodes.some((n) => n.id === q.sourceId)); },
    // Typed links (everything except contains) as { id, from, to, type, label, directed }, in file order.
    get crossLinks() {
      if (linkCache && linkCache.epoch === linkEpoch && linkCache.meta === metaVersion) return linkCache.list;
      const list = current.document.relationships.map((r) => { const s = sidecar.links.get(r.id); return { id: r.id, from: r.sourceId, to: r.targetId, type: s ? s.type : (TYPED_LABEL.has(r.label) ? r.label : 'related'), label: s?.label ?? r.label, style: s?.style, directed: r.direction === 'directed' }; });
      linkCache = { epoch: linkEpoch, meta: metaVersion, list }; return list;
    },
    get studioVersion() { return generation * 100000 + metaVersion; },
    // Studio edits (kinds, notes, statuses, quotes, typed links). Each returns { ok, ... } and is one undo step.
    setKind(id, kind) {
      if (!ITEM_KINDS.includes(kind)) return { ok: false, error: { message: 'Kind must be idea, claim, question or source.' } };
      if (!current.document.nodes.some((n) => n.id === id)) return { ok: false, error: { message: 'That topic does not exist.' } };
      if (kind !== 'source' && sidecar.quotes.some((q) => q.sourceId === id)) return { ok: false, error: { message: 'This source has quotes; remove them before changing its kind.' } };
      return meta(() => { const cur = sidecar.items.get(id) ?? { kind: 'idea' }; sidecar.items.set(id, { ...cur, kind }); });
    },
    setNote(id, text) { return setField(id, 'note', text, 10000); },
    setStatus(id, text) { return setField(id, 'status', text, 64); },
    addQuote(sourceId, text, where) {
      if ((sidecar.items.get(sourceId)?.kind) !== 'source') return { ok: false, error: { message: 'Quotes can only be added to a source.' } };
      if (typeof text !== 'string' || !text.trim() || [...text].length > 10000) return { ok: false, error: { message: 'Type the quote text first.' } };
      const q = { id: nextEditId('quote'), sourceId, text }; if (where && where.trim()) q.where = where.trim().slice(0, 64);
      const r = meta(() => { sidecar.quotes.push(q); }); return r.ok ? { ...r, id: q.id } : r;
    },
    removeQuote(id) { if (!sidecar.quotes.some((q) => q.id === id)) return { ok: false, error: { message: 'That quote does not exist.' } }; return meta(() => { sidecar.quotes = sidecar.quotes.filter((q) => q.id !== id); }); },
    addLink(from, to, type, label) {
      if (!LINK_TYPES.includes(type) || type === 'contains') return { ok: false, error: { message: 'Link type must be related, supports, contradicts or causes.' } };
      const id = nextEditId('link'); const before = sidecar.links.get(id);
      const like = type === 'related' && !label ? this.crossLinks.find((l) => l.type === 'related' && l.style?.all) : null; // "every dotted line on this map" covers new ones too
      sidecar.links.set(id, { type, label: like?.label || label || type, direction: type === 'related' ? 'undirected' : 'directed', ...(like ? { style: { ...like.style } } : {}) });
      const result = track(accept(history.execute({ type: 'relationship.add', id, sourceId: from, targetId: to, direction: type === 'related' ? 'undirected' : 'directed', label: label || type }), false));
      if (!result.ok) { sidecar.links.delete(id); return result; } return { ...result, id };
    },
    // The words on a line and its look. everywhere: every dotted (related) line on the map, and the ones added later.
    setLine(id, { text = '', dash = 0, weight = 0, color = 0 }, everywhere = false) {
      const list = this.crossLinks, one = list.find((l) => l.id === id);
      if (!one) return { ok: false, error: { message: 'That line does not exist.' } };
      const targets = everywhere && one.type === 'related' ? list.filter((l) => l.type === 'related') : [one], words = text.trim().slice(0, 60);
      const same = (a, b) => a.directed === b.directed && ((a.from === b.from && a.to === b.to) || (!a.directed && a.from === b.to && a.to === b.from));
      for (const t of targets) if (list.some((o) => o.id !== t.id && same(o, t) && (targets.includes(o) || (o.label ?? o.type).toLowerCase() === (words || t.type).toLowerCase()))) return { ok: false, error: { message: 'Those two topics already have a line with these words.' } };
      return meta(() => { for (const t of targets) { const cur = sidecar.links.get(t.id) ?? { type: t.type, direction: t.directed ? 'directed' : 'undirected' }; sidecar.links.set(t.id, { ...cur, label: words || t.type, style: { dash, weight, color, all: everywhere ? 1 : 0 } }); } });
    },
    removeLink(id) { const result = track(accept(history.execute({ type: 'relationship.remove', relationshipId: id }), false)); return result; },
    navigate(key) {
      const ordered = hierarchy(current).filter(({ node }) => !hidden?.has(node.id)), index = ordered.findIndex(({ node }) => node.id === selectedId);
      const item = ordered[index];
      if (key === 'Home' || !item) selectedId = current.document.rootId;
      else if (key === 'ArrowUp') selectedId = ordered[Math.max(0, index - 1)].node.id;
      else if (key === 'ArrowDown') selectedId = ordered[Math.min(ordered.length - 1, index + 1)].node.id;
      else if (key === 'ArrowLeft') selectedId = item.node.parentId ?? item.node.id;
      else if (key === 'ArrowRight') selectedId = ordered[index + 1]?.depth > item.depth ? ordered[index + 1].node.id : item.node.id;
      return selectedId;
    },
  };
}
