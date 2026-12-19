// A version 2 map as flat number arrays plus ONE text pile, so a background worker can read, check and lay out a big file and hand back
// buffers (transferred, not copied) instead of 50,000 objects. unflattenV2(flattenV2(map)) is the same map, key order included.
// Every text field is a (start, length) pair into `text`; a missing optional field has start NONE.
const KINDS = ['idea', 'claim', 'question', 'source'], TYPES = ['contains', 'related', 'supports', 'contradicts', 'causes'], DIRS = ['directed', 'undirected'];
export const NONE = 0xffffffff;

export function flattenV2(map) {
  const d = map.document, items = d.items, links = d.links, quotes = d.quotes;
  const nq = quotes ? quotes.length : 0, fields = 4 * items.length + 4 * links.length + 4 * nq;
  const start = new Uint32Array(fields), length = new Uint32Array(fields); let k = 0, text = '';
  const str = (s) => { if (s === undefined) { start[k] = NONE; length[k] = 0; } else { start[k] = text.length; length[k] = s.length; text += s; } k += 1; };
  const kind = new Uint8Array(items.length), index = new Map();
  for (let i = 0; i < items.length; i++) { const it = items[i]; str(it.id); str(it.text); str(it.note); str(it.status); kind[i] = KINDS.indexOf(it.kind); index.set(it.id, i); }
  const from = new Int32Array(links.length), to = new Int32Array(links.length), type = new Uint8Array(links.length), order = new Int32Array(links.length).fill(-1), dir = new Uint8Array(links.length).fill(255);
  for (let i = 0; i < links.length; i++) {
    const l = links[i]; str(l.id); str(l.label); str(l.from); str(l.to);
    from[i] = index.get(l.from) ?? -1; to[i] = index.get(l.to) ?? -1; type[i] = TYPES.indexOf(l.type);
    if (l.order !== undefined) order[i] = l.order; if (l.direction !== undefined) dir[i] = DIRS.indexOf(l.direction);
  }
  // link ends also keep their own text (an id that is not an item is reported by the check, so it must survive)
  for (const q of quotes ?? []) { str(q.id); str(q.sourceId); str(q.text); str(q.where); }
  if (k !== fields) throw new Error('flat map: field count mismatch'); // never let a short array silently drop text
  return { head: { format: map.format, schemaVersion: map.schemaVersion, id: d.id, title: d.title, rootId: d.rootId, hasQuotes: quotes !== undefined },
    counts: [items.length, links.length, nq], text, start: start.subarray(0, k), length: length.subarray(0, k), kind, from, to, type, order, dir };
}

export function unflattenV2(f) {
  const [ni, nl, nq] = f.counts; let k = 0;
  const str = () => { const s = f.start[k], n = f.length[k]; k += 1; return s === NONE ? undefined : f.text.slice(s, s + n); };
  const items = [];
  for (let i = 0; i < ni; i++) { const o = { id: str(), kind: KINDS[f.kind[i]], text: str() }; const note = str(), status = str(); if (note !== undefined) o.note = note; if (status !== undefined) o.status = status; items.push(o); }
  const links = [];
  for (let i = 0; i < nl; i++) {
    const id = str(), label = str(), rawFrom = str(), rawTo = str(); const l = { id, from: rawFrom, to: rawTo, type: TYPES[f.type[i]] };
    if (f.order[i] !== -1) l.order = f.order[i]; if (label !== undefined) l.label = label; if (f.dir[i] !== 255) l.direction = DIRS[f.dir[i]];
    links.push(l);
  }
  const document = { id: f.head.id, title: f.head.title, rootId: f.head.rootId, items, links };
  if (f.head.hasQuotes) { document.quotes = []; for (let i = 0; i < nq; i++) { const q = { id: str(), sourceId: str(), text: str() }; const where = str(); if (where !== undefined) q.where = where; document.quotes.push(q); } }
  return { format: f.head.format, schemaVersion: f.head.schemaVersion, document };
}
