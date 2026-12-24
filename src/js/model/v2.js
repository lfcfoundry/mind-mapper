// Mind Mapper file version 2 (schemaVersion 2 of format lfcfoundry.mindmap).
// A map is one set of items (idea, claim, question, source) joined by typed links.
// "contains" links are the mind map's tree (one home branch per item); every other link type is drawn on top.
// The tree rules, limits and tree commands are the proven 0.3.0 ones: this file projects the tree and the cross-links
// into the v1 shape for them, and folds the result back. Old version 1 files convert on open, without asking.
import { DOCUMENT_FORMAT } from "./schema.js";
import { validateDocument, validateDocumentAsync } from "./validate.js";

export const SCHEMA_VERSION_2 = 2;
export const ITEM_KINDS = Object.freeze(["idea", "claim", "question", "source"]);
export const LINK_TYPES = Object.freeze(["contains", "related", "supports", "contradicts", "causes"]);
const TYPED_WORDS = ["supports", "contradicts", "causes"];
const DOC_FIELDS = ["id", "title", "rootId", "items", "links", "quotes"];
const QUOTE_FIELDS = ["id", "sourceId", "text", "where"];
const ITEM_FIELDS = ["id", "kind", "text", "note", "status"];
const LINK_FIELDS = ["id", "from", "to", "type", "order", "label", "direction"];
const NOTE_MAX = 10_000, STATUS_MAX = 64;
// How a dotted line looks travels at the end of its id, the one place every earlier version accepts, ignores and writes back unchanged.
const LINE = /~line:([0-3]),([0-2]),([0-4]),([01])$/;
const lineSuffix = (s) => (s && (s.dash || s.weight || s.color || s.all) ? `~line:${s.dash},${s.weight},${s.color},${s.all}` : "");

const isRecord = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const cpLength = (s) => { let n = 0; for (const _c of s) n += 1; return n; };
const err = (code, path, message) => ({ code, path, message });

/** Validate a version 2 document. Returns { valid, errors }. Nothing is repaired. */
export function validateV2(value) { const r = checkV2(value); return { valid: r.valid, errors: r.errors }; }

// Same as validateV2, and hands back the projection it had to build so callers need not build it twice.
function checkV2(value) {
  const errors = [];
  if (!isRecord(value)) return { valid: false, errors: [err("DOCUMENT_NOT_OBJECT", "$", "Document must be an object.")] };
  if (value.format !== DOCUMENT_FORMAT) errors.push(err("FORMAT_INVALID", "$.format", "Format must be lfcfoundry.mindmap."));
  if (value.schemaVersion !== SCHEMA_VERSION_2) errors.push(err("SCHEMA_VERSION_UNSUPPORTED", "$.schemaVersion", "Schema version must be 2."));
  for (const key of Object.keys(value)) if (!["format", "schemaVersion", "document"].includes(key)) errors.push(err("FIELD_UNKNOWN", "$." + key, "Unknown field."));
  const doc = value.document;
  if (!isRecord(doc)) { errors.push(err("DOCUMENT_BODY_INVALID", "$.document", "Document body must be an object.")); return { valid: false, errors }; }
  for (const key of Object.keys(doc)) if (!DOC_FIELDS.includes(key)) errors.push(err("FIELD_UNKNOWN", "$.document." + key, "Unknown field."));
  if (!Array.isArray(doc.items) || !Array.isArray(doc.links)) { errors.push(err("LIST_INVALID", "$.document", "items and links must be lists.")); return { valid: false, errors }; }
  doc.items.forEach((it, i) => {
    const path = `$.document.items[${i}]`;
    if (!isRecord(it)) { errors.push(err("ITEM_INVALID", path, "Item must be an object.")); return; }
    for (const key of Object.keys(it)) if (!ITEM_FIELDS.includes(key)) errors.push(err("FIELD_UNKNOWN", path + "." + key, "Unknown field."));
    if (!ITEM_KINDS.includes(it.kind)) errors.push(err("ITEM_KIND_INVALID", path + ".kind", "Item kind must be idea, claim, question or source."));
    if (it.note !== undefined && (typeof it.note !== "string" || cpLength(it.note) > NOTE_MAX)) errors.push(err("ITEM_NOTE_INVALID", path + ".note", "Note must be text of at most 10,000 characters."));
    if (it.status !== undefined && (typeof it.status !== "string" || it.status.trim() === "" || cpLength(it.status) > STATUS_MAX)) errors.push(err("ITEM_STATUS_INVALID", path + ".status", "Status must be short non-blank text."));
  });
  const itemIds = new Set(doc.items.filter(isRecord).map((it) => it.id));
  const inbound = new Map();
  doc.links.forEach((lk, i) => {
    const path = `$.document.links[${i}]`;
    if (!isRecord(lk)) { errors.push(err("LINK_INVALID", path, "Link must be an object.")); return; }
    for (const key of Object.keys(lk)) if (!LINK_FIELDS.includes(key)) errors.push(err("FIELD_UNKNOWN", path + "." + key, "Unknown field."));
    if (!LINK_TYPES.includes(lk.type)) { errors.push(err("LINK_TYPE_INVALID", path + ".type", "Link type is not supported.")); return; }
    if (!itemIds.has(lk.from) || !itemIds.has(lk.to)) errors.push(err("LINK_END_MISSING", path, "Link must join two existing items."));
    if (lk.type === "contains") {
      if (!Number.isInteger(lk.order) || lk.order < 0) errors.push(err("LINK_ORDER_INVALID", path + ".order", "A contains link needs a whole-number order."));
      if (lk.label !== undefined || lk.direction !== undefined) errors.push(err("LINK_FIELD_NOT_ALLOWED", path, "A contains link has no label or direction."));
      inbound.set(lk.to, (inbound.get(lk.to) ?? 0) + 1);
    } else if (lk.order !== undefined) errors.push(err("LINK_FIELD_NOT_ALLOWED", path + ".order", "Only contains links have an order."));
  });
  if (doc.quotes !== undefined) {
    const used = new Set([...itemIds, ...doc.links.filter(isRecord).map((l) => l.id)]), kindOf = new Map(doc.items.filter(isRecord).map((it) => [it.id, it.kind]));
    if (!Array.isArray(doc.quotes)) errors.push(err("LIST_INVALID", "$.document.quotes", "quotes must be a list."));
    else doc.quotes.forEach((q, i) => {
      const path = `$.document.quotes[${i}]`;
      if (!isRecord(q)) { errors.push(err("QUOTE_INVALID", path, "Quote must be an object.")); return; }
      for (const key of Object.keys(q)) if (!QUOTE_FIELDS.includes(key)) errors.push(err("FIELD_UNKNOWN", path + "." + key, "Unknown field."));
      if (typeof q.id !== "string" || used.has(q.id)) errors.push(err("QUOTE_ID_INVALID", path + ".id", "Quote ID must be new text.")); else used.add(q.id);
      if (kindOf.get(q.sourceId) !== "source") errors.push(err("QUOTE_SOURCE_INVALID", path + ".sourceId", "A quote must come from a source item."));
      if (typeof q.text !== "string" || q.text.trim() === "" || cpLength(q.text) > NOTE_MAX) errors.push(err("QUOTE_TEXT_INVALID", path + ".text", "Quote text must be non-blank and at most 10,000 characters."));
      if (q.where !== undefined && (typeof q.where !== "string" || q.where.trim() === "" || cpLength(q.where) > STATUS_MAX)) errors.push(err("QUOTE_WHERE_INVALID", path + ".where", "Where must be short non-blank text."));
    });
  }
  for (const it of doc.items) if (isRecord(it) && it.id !== doc.rootId && inbound.get(it.id) !== 1) errors.push(err("HOME_BRANCH_INVALID", "$.document.items", "Every item except the center needs exactly one contains link into it."));
  if (inbound.get(doc.rootId)) errors.push(err("ROOT_HAS_PARENT", "$.document.rootId", "The center item cannot be contained by another item."));
  if (errors.length) return { valid: false, errors };
  // Tree rules (cycles, reachability, sibling order, limits, ids, label sizes) are the 0.3.0 checks on the projection.
  const projected = project(value), v1 = validateDocument(projected.document);
  return v1.valid ? { valid: true, errors: [], projected } : { valid: false, errors: v1.errors };
}

/** Version 2 document -> { document: v1 shape for the tree engine, sidecar: what v1 cannot hold }. */
function* projectSteps(model, due) {
  const d = model.document, parent = new Map(), order = new Map(), homeLink = new Map();
  const side = { items: new Map(), links: new Map(), homes: new Map(), quotes: (d.quotes ?? []).map((q) => ({ ...q })) };
  const tick = (k) => (k & 4095) === 4095 && due();
  for (let k = 0; k < d.links.length; k += 1) { const lk = d.links[k]; if (lk.type === "contains") { parent.set(lk.to, lk.from); order.set(lk.to, lk.order); homeLink.set(lk.to, lk.id); } if (tick(k)) yield; }
  const nodes = [];
  for (let k = 0; k < d.items.length; k += 1) {
    const it = d.items[k];
    const extra = {}; if (it.note !== undefined) extra.note = it.note; if (it.status !== undefined) extra.status = it.status;
    side.items.set(it.id, { kind: it.kind, ...extra });
    nodes.push({ id: it.id, parentId: it.id === d.rootId ? null : (parent.get(it.id) ?? null), order: it.id === d.rootId ? 0 : (order.get(it.id) ?? 0), label: it.text });
    if (tick(k)) yield;
  }
  const relationships = [], linkIds = new Set(d.links.map((l) => l.id));
  for (let k = 0; k < d.links.length; k += 1) {
    const lk = d.links[k];
    if (lk.type !== "contains") {
      const look = LINE.exec(lk.id), bare = look && !linkIds.has(lk.id.slice(0, look.index)), id = bare ? lk.id.slice(0, look.index) : lk.id;
      side.links.set(id, { type: lk.type, label: lk.label, direction: lk.direction, ...(bare ? { style: { dash: +look[1], weight: +look[2], color: +look[3], all: +look[4] } } : {}) });
      relationships.push({ id, sourceId: lk.from, targetId: lk.to, direction: lk.direction ?? "directed", label: lk.label ?? lk.type });
    }
    if (tick(k)) yield;
  }
  for (const [child, id] of homeLink) side.homes.set(child, id);
  return { document: { format: DOCUMENT_FORMAT, schemaVersion: 1, document: { id: d.id, title: d.title, rootId: d.rootId, nodes, relationships } }, sidecar: side };
}
export function project(model) { return projectSteps(model, () => false).next().value; }

function* fromV1Steps(v1, due) {
  const d = v1.document, taken = new Set([d.id]);
  const tick = (k) => (k & 4095) === 4095 && due();
  for (let k = 0; k < d.nodes.length; k += 1) { taken.add(d.nodes[k].id); if (tick(k)) yield; }
  for (let k = 0; k < d.relationships.length; k += 1) { taken.add(d.relationships[k].id); if (tick(k)) yield; }
  const homeId = (child) => { let id = "contains-" + child; while (taken.has(id)) id += "-"; taken.add(id); return id; };
  const items = [], links = [];
  for (let k = 0; k < d.nodes.length; k += 1) { const n = d.nodes[k]; items.push({ id: n.id, kind: "idea", text: n.label }); if (tick(k)) yield; }
  for (let k = 0; k < d.nodes.length; k += 1) { const n = d.nodes[k]; if (n.parentId !== null) links.push({ id: homeId(n.id), from: n.parentId, to: n.id, type: "contains", order: n.order }); if (tick(k)) yield; }
  for (let k = 0; k < d.relationships.length; k += 1) {
    const r = d.relationships[k];
    const type = TYPED_WORDS.includes(r.label) ? r.label : "related";
    links.push({ id: r.id, from: r.sourceId, to: r.targetId, type, label: r.label, direction: r.direction });
    if (tick(k)) yield;
  }
  return { format: DOCUMENT_FORMAT, schemaVersion: SCHEMA_VERSION_2, document: { id: d.id, title: d.title, rootId: d.rootId, items, links } };
}
export function fromV1(v1) { return fromV1Steps(v1, () => false).next().value; }

/** Fold a (possibly edited) v1 tree document back into version 2, keeping kinds, notes, statuses and link types by id. */
export function fold(v1, sidecar) {
  const d = v1.document, taken = new Set([d.id, ...d.nodes.map((n) => n.id), ...d.relationships.map((r) => r.id)]);
  const items = d.nodes.map((n) => { const s = sidecar.items.get(n.id); const it = { id: n.id, kind: s ? s.kind : "idea", text: n.label }; if (s?.note !== undefined) it.note = s.note; if (s?.status !== undefined) it.status = s.status; return it; });
  const used = new Set([...sidecar.homes.values()].filter((id) => taken.has(id) === false));
  const links = [];
  for (const n of d.nodes) {
    if (n.parentId === null) continue;
    let id = sidecar.homes.get(n.id);
    if (!id || taken.has(id)) { id = "contains-" + n.id; while (taken.has(id) || used.has(id)) id += "-"; }
    used.add(id); sidecar.homes.set(n.id, id);
    links.push({ id, from: n.parentId, to: n.id, type: "contains", order: n.order });
  }
  for (const r of d.relationships) {
    const s = sidecar.links.get(r.id); const lk = { id: r.id + lineSuffix(s?.style), from: r.sourceId, to: r.targetId, type: s ? s.type : (TYPED_WORDS.includes(r.label) ? r.label : "related") };
    const label = s ? s.label : r.label; if (label !== undefined) lk.label = label;
    const direction = s ? s.direction : r.direction; if (direction !== undefined) lk.direction = direction;
    links.push(lk);
  }
  return withQuotes({ format: DOCUMENT_FORMAT, schemaVersion: SCHEMA_VERSION_2, document: { id: d.id, title: d.title, rootId: d.rootId, items, links } }, sidecar.quotes, new Set(items.map((i) => i.id)));
}

// Quotes follow their source: a quote whose source item is gone is left out (it returns if the delete is undone).
function withQuotes(model, quotes, ids) {
  const kept = (quotes ?? []).filter((q) => ids.has(q.sourceId)).map((q) => { const o = { id: q.id, sourceId: q.sourceId, text: q.text }; if (q.where !== undefined) o.where = q.where; return o; });
  if (kept.length) model.document.quotes = kept; return model;
}

export function newMapV2(options = {}) {
  const rootId = options.rootId ?? "root";
  return { format: DOCUMENT_FORMAT, schemaVersion: SCHEMA_VERSION_2, document: { id: options.id ?? "map", title: options.title ?? "Untitled map", rootId, items: [{ id: rootId, kind: "idea", text: options.rootLabel ?? "Central topic" }], links: [] } };
}

/** Read file text of either version. Returns { ok, model, document (v1 tree shape), sidecar, converted } or { ok:false, errors }. */
export function parseAnyMap(json) {
  if (typeof json !== "string") return { ok: false, errors: [err("JSON_INPUT_INVALID", "$", "JSON input must be a string.")] };
  let value; try { value = JSON.parse(json); } catch (e) { return { ok: false, errors: [err("MALFORMED_JSON", "$", e instanceof Error ? e.message : "JSON could not be parsed.")] }; }
  let model = value, converted = false;
  if (isRecord(value) && value.schemaVersion === 1) {
    const v1 = validateDocument(value); if (!v1.valid) return { ok: false, errors: v1.errors };
    // fromV1 builds a valid version 2 document from a valid version 1 one, so the version 1 check above is the whole check.
    model = fromV1(value); converted = true;
    const { document, sidecar } = project(model);
    return { ok: true, model, document, sidecar, converted };
  }
  const v = checkV2(model); if (!v.valid) return { ok: false, errors: v.errors };
  return { ok: true, model, document: v.projected.document, sidecar: v.projected.sidecar, converted };
}

/** Same result as parseAnyMap, but a big version 1 file is checked in separate tasks (yieldTask is awaited between steps) so the page is never held for the whole check. */
export function parseAnyMapAsync(json, yieldTask) {
  return (async () => {
  if (typeof json !== "string") return parseAnyMap(json);
  let value; try { value = JSON.parse(json); } catch { return parseAnyMap(json); }
  if (!(isRecord(value) && value.schemaVersion === 1)) return parseAnyMap(json);
  await yieldTask();
  const v1 = await validateDocumentAsync(value, yieldTask); if (!v1.valid) return { ok: false, errors: v1.errors };
  await yieldTask();
  const run = async (gen) => { let t = performance.now(); const g = gen(() => performance.now() - t > 6); let r = g.next(); while (!r.done) { await yieldTask(); t = performance.now(); r = g.next(); } return r.value; };
  const model = await run((due) => fromV1Steps(value, due));
  await yieldTask();
  const { document, sidecar } = await run((due) => projectSteps(model, due));
  return { ok: true, model, document, sidecar, converted: true };
  })();
}

/** Version 2 text. Always canonical: items, then contains links, then other links. */
export function serializeV2(model, trusted = false) {
  // trusted: the model came from an editor whose every change was already checked (autosave); Save file still checks everything.
  if (!trusted) { const v = validateV2(model); if (!v.valid) return { ok: false, json: null, errors: v.errors }; }
  const d = model.document;
  const items = d.items.map((it) => { const o = { id: it.id, kind: it.kind, text: it.text }; if (it.note !== undefined) o.note = it.note; if (it.status !== undefined) o.status = it.status; return o; });
  const links = d.links.map((lk) => { const o = { id: lk.id, from: lk.from, to: lk.to, type: lk.type }; if (lk.order !== undefined) o.order = lk.order; if (lk.label !== undefined) o.label = lk.label; if (lk.direction !== undefined) o.direction = lk.direction; return o; });
  const out = { format: DOCUMENT_FORMAT, schemaVersion: SCHEMA_VERSION_2, document: { id: d.id, title: d.title, rootId: d.rootId, items, links } };
  if (d.quotes?.length) out.document.quotes = d.quotes.map((q) => { const o = { id: q.id, sourceId: q.sourceId, text: q.text }; if (q.where !== undefined) o.where = q.where; return o; });
  return { ok: true, json: JSON.stringify(out, null, 2), errors: [] };
}

/** Autosave text for a big map, built in slices (yieldTask is awaited between them). Compact JSON with the same fields and order as serializeV2; readers parse it the same way. */
export function serializeAutosaveAsync(model, yieldTask) {
  return (async () => {
    const d = model.document;
    const pick = (list, make) => list.map(make);
    const parts = [];
    const chunked = async (list, make) => { const out = []; for (let i = 0; i < list.length; i += 4000) { out.push(JSON.stringify(list.slice(i, i + 4000).map(make)).slice(1, -1)); if (i + 4000 < list.length) await yieldTask(); } return out.filter(Boolean).join(","); };
    const items = await chunked(d.items, (it) => { const o = { id: it.id, kind: it.kind, text: it.text }; if (it.note !== undefined) o.note = it.note; if (it.status !== undefined) o.status = it.status; return o; });
    await yieldTask();
    const links = await chunked(d.links, (lk) => { const o = { id: lk.id, from: lk.from, to: lk.to, type: lk.type }; if (lk.order !== undefined) o.order = lk.order; if (lk.label !== undefined) o.label = lk.label; if (lk.direction !== undefined) o.direction = lk.direction; return o; });
    const head = JSON.stringify({ format: DOCUMENT_FORMAT, schemaVersion: SCHEMA_VERSION_2, document: { id: d.id, title: d.title, rootId: d.rootId, items: [], links: [] } });
    let text = head.replace('"items":[],"links":[]', () => '"items":[' + items + '],"links":[' + links + ']');
    if (d.quotes?.length) { const q = JSON.stringify(d.quotes.map((x) => { const o = { id: x.id, sourceId: x.sourceId, text: x.text }; if (x.where !== undefined) o.where = x.where; return o; })); text = text.slice(0, -2) + ',"quotes":' + q + '}}'; }
    return text;
  })();
}

/** Write a version 1 file when nothing would be lost (only ideas; contains and related links). */
export function toV1IfLossless(model) {
  const { document, sidecar } = project(model);
  if (sidecar.quotes.length) return { ok: false, reason: "this map has quotes" };
  for (const s of sidecar.items.values()) if (s.kind !== "idea" || s.note !== undefined || s.status !== undefined) return { ok: false, reason: "this map has claims, questions, sources, notes or statuses" };
  for (const s of sidecar.links.values()) if (s.type === "related" ? TYPED_WORDS.includes(s.label) : s.label !== s.type) return { ok: false, reason: "this map has typed links" };
  return { ok: true, document };
}
