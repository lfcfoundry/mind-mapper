import { createCommandHistory } from '../commands/history.js';
import { layoutValidatedDocument, prepareLayoutTree } from '../layout/layout.js';
import { measureLabel } from './measurement.js';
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
      if (measurements.get(node.id)?.label !== node.label) measurements.set(node.id, { label: node.label, ...measureLabel(node.label, measure) });
      if (!hidden?.has(node.id)) sizes.set(node.id, measurements.get(node.id));
    }
    for (const id of measurements.keys()) if (!ids.has(id)) measurements.delete(id);
    const shown = hidden ? { ...current, document: { ...current.document, nodes: current.document.nodes.filter((n) => !hidden.has(n.id)), relationships: current.document.relationships.filter((r) => !hidden.has(r.sourceId) && !hidden.has(r.targetId)) } } : current;
    if (structural || !treeCache) treeCache = prepareLayoutTree(shown);
    const result = layoutValidatedDocument(shown, mode === 'radial' ? { type: 'radial', trustedSizes: sizes, preparedTree: treeCache }
      : { type: 'tree', direction: mode, trustedSizes: sizes, preparedTree: treeCache });
    if (!result.ok) throw new Error(result.errors.map((e) => e.message).join(' '));
    layout = result.layout; generation += 1;
  }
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
  if (precomputed && precomputed.result.ok) { treeCache = precomputed.tree; layout = precomputed.result.layout; generation += 1; } else relayout(); // precomputed: a big file's layout already worked out in short steps
  return {
    get document() { return history.getDocument(); }, get model() { return fold(current, sidecar); }, get layout() { return layout; }, get sidecar() { return sidecar; }, get layoutMode() { return mode; }, get rootId() { return current.document.rootId; },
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
      if (!['left-to-right', 'right-to-left', 'top-to-bottom', 'bottom-to-top', 'radial', 'thread'].includes(value)) return false;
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
      const stack = [parentId]; let result = null, added = 0;
      for (const item of items) {
        const parent = stack[Math.min(item.depth, stack.length - 1)]; stack.length = Math.min(item.depth, stack.length - 1) + 1;
        const r = history.execute({ type: 'node.addChild', parentId: parent, label: item.label });
        if (!r.ok) { for (let i = 0; i < added; i += 1) history.undo(); return { ok: false, error: { message: r.error?.message ?? 'Could not paste.' } }; }
        result = r; added += 1; stack.push(r.document.document.nodes.at(-1).id);
      }
      folded.delete(parentId); order.push({ t: 'tree', n: added }); redoOrder.length = 0;
      const done = accept(result, true, true); selectedId = parentId; return { ...done, added };
    },
    moveTopic(nodeId, parentId, index) { // one Undo step; used by drag to move and the Alt+arrow keys
      folded.delete(parentId);
      const result = track(accept(history.execute({ type: 'node.reparent', nodeId, parentId, index }), true, true));
      if (result.ok) selectedId = nodeId;
      return result;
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
      if (top.t === 'tree') { for (let i = 1; i < (top.n ?? 1); i += 1) history.undo(); return accept(history.undo()); }
      top.after = snap(); restore(top.before); metaVersion += 1; return { ok: true, changed: true, document: history.getDocument() };
    },
    redo() {
      const top = redoOrder.pop(); if (!top) return { ok: true, changed: false, document: history.getDocument() };
      order.push(top);
      if (top.t === 'tree') { for (let i = 1; i < (top.n ?? 1); i += 1) history.redo(); return accept(history.redo()); }
      restore(top.after); metaVersion += 1; return { ok: true, changed: true, document: history.getDocument() };
    },
    kindOf(id) { return sidecar.items.get(id)?.kind ?? 'idea'; }, // no allocation: the map draw asks this for every visible topic
    itemInfo(id) { const s = sidecar.items.get(id); return { kind: s?.kind ?? 'idea', note: s?.note ?? '', status: s?.status ?? '' }; },
    get quotes() { return sidecar.quotes.filter((q) => current.document.nodes.some((n) => n.id === q.sourceId)); },
    // Typed links (everything except contains) as { id, from, to, type, label, directed }, in file order.
    get crossLinks() {
      if (linkCache && linkCache.epoch === linkEpoch && linkCache.meta === metaVersion) return linkCache.list;
      const list = current.document.relationships.map((r) => { const s = sidecar.links.get(r.id); return { id: r.id, from: r.sourceId, to: r.targetId, type: s ? s.type : (TYPED_LABEL.has(r.label) ? r.label : 'related'), label: r.label, directed: r.direction === 'directed' }; });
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
      const id = nextEditId('link'); const before = sidecar.links.get(id); sidecar.links.set(id, { type, label: label || type, direction: type === 'related' ? 'undirected' : 'directed' });
      const result = track(accept(history.execute({ type: 'relationship.add', id, sourceId: from, targetId: to, direction: type === 'related' ? 'undirected' : 'directed', label: label || type }), false));
      if (!result.ok) { sidecar.links.delete(id); return result; } return { ...result, id };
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
