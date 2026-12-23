// Thinking-studio screens (0.5.0): topic details, the Claims view, the Sources view and the Open questions view.
// All of them read and edit the one map through the editor; nothing here keeps its own copy of the content.
export const KIND_WORD = { idea: 'Idea', claim: 'Claim', question: 'Question', source: 'Source' };
const LINK_WORD = { related: 'Related to', supports: 'Supports', contradicts: 'Contradicts', causes: 'Causes' };

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el[k] = v; else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v); }
  for (const kid of kids.flat()) if (kid != null) el.append(kid);
  return el;
}
// O(1): the editor keeps each topic's measured label; reading editor.document would copy the whole map every time.
const labelOf = (editor, id) => editor.measurement(id)?.label ?? id;

/** Plain text for a kind-tagged topic, for the outline and for screen readers. */
export function taggedLabel(kind, label) { return kind === 'idea' ? label : `${KIND_WORD[kind]} · ${label}`; }

/** Quick-add syntax: "+ text" supports the selected topic, "- text" contradicts it, "? text" is a question under it, plain text is an idea. */
export function parseQuickAdd(line) {
  if (/^[+\-?]$/.test(line.trim())) return null;
  const m = /^([+\-?])\s+(\S[\s\S]*)$/.exec(line.trim());
  if (!m) return line.trim() ? { kind: 'idea', link: null, text: line.trim() } : null;
  if (m[1] === '+') return { kind: 'claim', link: 'supports', text: m[2].trim() };
  if (m[1] === '-') return { kind: 'claim', link: 'contradicts', text: m[2].trim() };
  return { kind: 'question', link: null, text: m[2].trim() };
}

/** Everything the views list, from the editor: items with kind, links by item, quotes. Pure of the DOM, so Node tests can use it. */
export function studioIndex(editor) {
  const nodes = editor.document.document.nodes, info = new Map(), label = new Map();
  for (const n of nodes) { info.set(n.id, editor.itemInfo(n.id)); label.set(n.id, n.label); }
  const into = new Map(), out = new Map();
  for (const l of editor.crossLinks) { (into.get(l.to) ?? into.set(l.to, []).get(l.to)).push(l); (out.get(l.from) ?? out.set(l.from, []).get(l.from)).push(l); }
  const ofKind = (k) => nodes.filter((n) => info.get(n.id).kind === k).map((n) => n.id);
  const supportsOf = (id) => (into.get(id) ?? []).filter((l) => l.type === 'supports');
  return {
    info, label, into, out, ofKind,
    claims: ofKind('claim'), sources: ofKind('source'), questions: ofKind('question'),
    unsupportedClaims: ofKind('claim').filter((id) => supportsOf(id).length === 0),
    unansweredQuestions: ofKind('question').filter((id) => supportsOf(id).length === 0),
    quotesOf: (id) => editor.quotes.filter((q) => q.sourceId === id),
  };
}

/** The topics one step away from a topic: its parent, its children and the far end of each typed link. Pure of the DOM. */
export function neighborsOf(editor, id) {
  let parent = null; const children = [];
  for (const e of editor.layout.structuralEdges) { if (e.childId === id) parent = e.parentId; else if (e.parentId === id) children.push(e.childId); }
  const linked = editor.crossLinks.filter((l) => l.from === id || l.to === id).map((l) => ({ id: l.from === id ? l.to : l.from, type: l.type, outgoing: l.from === id }));
  return { parent, children, linked };
}

/** Find topics: every word typed must appear in the topic's label, its note or its kind word. Label matches come first, then note matches. Pure of the DOM. */
export function searchTopics(editor, query, limit = 30) {
  const words = String(query).toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return { hits: [], total: 0 };
  const hits = []; let total = 0;
  for (const { id } of editor.document.document.nodes) {
    const label = (editor.measurement(id)?.label ?? '').toLowerCase(), info = editor.itemInfo(id), note = info.note.toLowerCase(), kind = KIND_WORD[info.kind].toLowerCase();
    let rank = 0, ok = true;
    for (const w of words) {
      if (label.startsWith(w)) rank += 3; else if (label.includes(w)) rank += 2; else if (note.includes(w)) rank += 1; else if (kind.startsWith(w) && info.kind !== 'idea') rank += 1; else { ok = false; break; }
    }
    if (!ok) continue; total += 1;
    hits.push({ id, kind: info.kind, label: editor.measurement(id)?.label ?? id, rank });
  }
  hits.sort((a, b) => b.rank - a.rank || a.label.localeCompare(b.label));
  return { hits: hits.slice(0, limit), total };
}

export function createStudio(ctx) {
  const { $, getEditor, afterEdit, announce, showMap } = ctx;
  let view = 'map', claimId = null, pending = null; // pending: { from, type } while a link target is being picked
  const ed = () => getEditor();
  const run = (result, message) => { if (!result.ok) { announce(result.error.message); return result; } afterEdit(); if (message) announce(message); return result; };

  let detailsKey = null;
  function renderDetails(force = false) {
    const editor = ed(), box = $('details'), id = editor.selectedId;
    const key = `${editor.generation}|${editor.studioVersion}|${id}|${pending ? pending.from : ''}`;
    if (!force && key === detailsKey && box.firstChild) return; // nothing it shows has changed: keep the controls (and what is typed in them)
    detailsKey = key;
    if (!id) { box.replaceChildren(h('p', { class: 'muted', text: 'Select a topic to set its kind, status, note and links.' })); return; }
    const info = editor.itemInfo(id), links = editor.crossLinks.filter((l) => l.from === id || l.to === id);
    const kind = h('select', { id: 'kind-pick', 'aria-label': 'Kind of the selected topic', onchange: () => run(editor.setKind(id, kind.value), `Kind set to ${KIND_WORD[kind.value]}.`) },
      ...Object.entries(KIND_WORD).map(([v, w]) => h('option', { value: v, text: w, selected: v === info.kind })));
    const status = h('input', { id: 'status-input', type: 'text', maxlength: 64, value: info.status, 'aria-label': 'Status of the selected topic', placeholder: 'e.g. open, checked', onchange: () => run(editor.setStatus(id, status.value), 'Status saved.') });
    const note = h('textarea', { id: 'note-input', rows: 3, maxlength: 10000, 'aria-label': 'Note on the selected topic', onchange: () => run(editor.setNote(id, note.value), 'Note saved.') }); note.value = info.note;
    const linkType = h('select', { id: 'link-type', 'aria-label': 'Link type' }, ...Object.entries(LINK_WORD).map(([v, w]) => h('option', { value: v, text: w })));
    const linkBtn = h('button', { id: 'link-go', type: 'button', onclick: () => {
      if (!pending) { pending = { from: id, type: linkType.value }; announce('Select the other topic, then press Link here. Escape cancels.'); renderDetails(true); return; }
      if (pending.from === id) { announce('Select a different topic to link to.'); return; }
      const r = editor.addLink(pending.from, id, pending.type); pending = null; run(r, 'Link added.'); renderDetails(true);
    }, text: pending ? `Link here (from “${labelOf(editor, pending.from)}”)` : 'Link to…' });
    const quick = h('input', { id: 'quick-add', type: 'text', maxlength: 500, 'aria-label': 'Quick add under the selected topic', placeholder: '+ supports, - objects, ? question' });
    const quickGo = h('button', { id: 'quick-go', type: 'button', text: 'Add', onclick: () => {
      const spec = parseQuickAdd(quick.value); if (!spec) { announce('Type a line first.'); return; }
      const made = editor.addChild(); if (!made.ok) { run(made); return; }
      const newId = editor.selectedId; editor.beginEdit(); editor.commitEdit(spec.text);
      if (spec.kind !== 'idea') editor.setKind(newId, spec.kind);
      if (spec.link) editor.addLink(newId, id, spec.link);
      quick.value = ''; afterEdit(); announce('Added.'); renderDetails(true);
    } });
    const list = h('ul', { class: 'link-list', 'aria-label': 'Links of the selected topic' }, ...links.map((l) => {
      const other = l.from === id ? l.to : l.from, dir = l.from === id ? '→' : '←';
      return h('li', {}, h('span', { text: `${LINK_WORD[l.type]} ${dir} ${labelOf(editor, other)}` }), h('button', { type: 'button', class: 'mini', text: 'Words and style', onclick: () => ctx.editLine(l.id) }), h('button', { type: 'button', class: 'mini', text: 'Remove', 'aria-label': `Remove link ${LINK_WORD[l.type]} ${labelOf(editor, other)}`, onclick: () => { run(editor.removeLink(l.id), 'Link removed.'); renderDetails(true); } }));
    }));
    const nb = neighborsOf(editor, id), goto = (to, text) => h('li', {}, h('button', { type: 'button', class: 'mini', text, onclick: () => { editor.select(to); showMap(); } }));
    const around = h('div', { class: 'around' }, h('p', { class: 'muted', text: 'Around this topic' }), h('ul', { class: 'link-list', 'aria-label': 'Topics one step from the selected topic' },
      nb.parent ? goto(nb.parent, `Parent: ${labelOf(editor, nb.parent)}`) : null,
      ...nb.children.slice(0, 12).map((c) => goto(c, `Child: ${labelOf(editor, c)}`)), nb.children.length > 12 ? h('li', { class: 'muted', text: `and ${nb.children.length - 12} more children (use the outline)` }) : null,
      ...nb.linked.slice(0, 12).map((l) => goto(l.id, `${LINK_WORD[l.type]} ${l.outgoing ? '→' : '←'} ${labelOf(editor, l.id)}`))));
    // Move to...: pick a new parent from a list; the topic goes to the end of that parent's children (one Undo step). Needs no dragging, so it works with keyboard, touch and tiny screens.
    const moveField = (() => {
      const all = editor.document.document.nodes; if (id === editor.rootId || all.length < 2 || all.length > 400) return null;
      const self = all.find((n) => n.id === id); const below = new Set([id]); let grew = true;
      while (grew) { grew = false; for (const n of all) if (!below.has(n.id) && below.has(n.parentId)) { below.add(n.id); grew = true; } }
      const targets = all.filter((n) => !below.has(n.id) && n.id !== self.parentId); if (!targets.length) return null;
      const pick = h('select', { id: 'move-pick', 'aria-label': 'Move the selected topic under another topic', onchange: () => {
        if (!pick.value) return; const to = pick.value, name = labelOf(editor, to); const r = editor.moveTopic(id, to, all.filter((n) => n.parentId === to).length);
        if (!r.ok) { announce(r.error.message); return; } afterEdit(); renderDetails(true); showMap(); announce(`Moved under “${name}”. Ctrl+Z undoes it.`);
      } }, h('option', { value: '', text: 'Choose a topic…' }), ...targets.map((n) => h('option', { value: n.id, text: labelOf(editor, n.id).slice(0, 48) })));
      return h('div', { class: 'field' }, h('label', { for: 'move-pick', text: 'Move under' }), pick);
    })();
    box.replaceChildren(
      h('div', { class: 'field' }, h('label', { for: 'kind-pick', text: 'Kind' }), kind),
      h('div', { class: 'field' }, h('label', { for: 'status-input', text: 'Status' }), status),
      h('div', { class: 'field' }, h('label', { for: 'note-input', text: 'Note' }), note),
      h('div', { class: 'field' }, h('label', { for: 'link-type', text: 'Link' }), linkType, linkBtn),
      links.length ? list : h('p', { class: 'muted', text: 'No links yet.' }),
      around,
      h('div', { class: 'field' }, h('label', { for: 'quick-add', text: 'Quick add' }), quick, quickGo), moveField);
  }

  const entry = (editor, ix, id, extra) => h('li', {}, h('button', { type: 'button', class: 'pick', onclick: () => { editor.select(id); showMap(); } },
    h('span', { class: 'tag', text: KIND_WORD[ix.info.get(id).kind] }), ' ', ix.label.get(id)), extra);
  // Empty tabs would otherwise be a dead end: give them a button back to the map.
  const emptyNote = (text) => h('div', { class: 'empty-tab' }, h('p', { text }), h('button', { type: 'button', class: 'show-map', text: 'Show the map', onclick: () => showMap() }));
  function renderClaims(root) {
    const editor = ed(), ix = studioIndex(editor);
    if (!ix.claims.length) { root.replaceChildren(h('h2', { text: 'Claims' }), emptyNote('No claims yet. Select a topic, set its Kind to Claim, then add supporting and objecting topics with Link or Quick add.')); return; }
    if (!claimId || !ix.claims.includes(claimId)) claimId = ix.claims.includes(editor.selectedId) ? editor.selectedId : ix.claims[0];
    const pick = h('select', { id: 'claim-pick', 'aria-label': 'Claim to examine', onchange: () => { claimId = pick.value; renderStudio(); } }, ...ix.claims.slice(0, 500).map((id) => h('option', { value: id, text: ix.label.get(id), selected: id === claimId })));
    const side = (type) => {
      const own = (ix.into.get(claimId) ?? []).filter((l) => l.type === type);
      return h('div', { class: 'side', role: 'group', 'aria-label': `${type === 'supports' ? 'Supporting' : 'Objecting'} topics` }, h('h3', { text: `${type === 'supports' ? 'Supports' : 'Contradicts'} (${own.length})` }),
        own.length ? h('ul', {}, ...own.map((l) => entry(editor, ix, l.from, h('ul', { class: 'sub' },
          ...(ix.into.get(l.from) ?? []).filter((m) => m.type === 'supports' || m.type === 'contradicts').map((m) => h('li', { class: 'subitem' }, h('span', { class: 'tag', text: m.type === 'supports' ? 'Supports' : 'Contradicts' }), ` ${ix.label.get(m.from)}`)))))) : h('p', { class: 'muted', text: 'Nothing yet.' }));
    };
    root.replaceChildren(h('h2', { text: 'Claims' }), h('div', { class: 'field' }, h('label', { for: 'claim-pick', text: 'Claim' }), pick), h('p', { class: 'claim-title', text: ix.label.get(claimId) }), h('div', { class: 'two' }, side('supports'), side('contradicts')));
  }
  function renderSources(root) {
    const editor = ed(), ix = studioIndex(editor);
    if (!ix.sources.length) { root.replaceChildren(h('h2', { text: 'Sources' }), emptyNote('No sources yet. Select a topic and set its Kind to Source, then add quotes here.')); return; }
    root.replaceChildren(h('h2', { text: 'Sources' }), ...ix.sources.slice(0, 500).map((sid) => {
      const quotes = ix.quotesOf(sid), linked = [...(ix.out.get(sid) ?? []).map((l) => ({ l, other: l.to })), ...(ix.into.get(sid) ?? []).map((l) => ({ l, other: l.from }))];
      const text = h('textarea', { rows: 2, maxlength: 10000, 'aria-label': `New quote from ${ix.label.get(sid)}` }), where = h('input', { type: 'text', maxlength: 64, placeholder: 'page or line', 'aria-label': 'Where in the source' });
      return h('section', { class: 'source', 'aria-label': `Source: ${ix.label.get(sid)}` }, h('h3', {}, h('button', { type: 'button', class: 'pick', text: ix.label.get(sid), onclick: () => { editor.select(sid); showMap(); } })),
        ix.info.get(sid).status ? h('p', { class: 'muted', text: `Status: ${ix.info.get(sid).status}` }) : null,
        h('ul', { class: 'quotes' }, ...quotes.map((q) => h('li', {}, h('blockquote', { text: q.text }), q.where ? h('span', { class: 'muted', text: ` (${q.where})` }) : null, h('button', { type: 'button', class: 'mini', text: 'Remove', 'aria-label': 'Remove this quote', onclick: () => { run(editor.removeQuote(q.id), 'Quote removed.'); renderStudio(); } })))),
        quotes.length ? null : h('p', { class: 'muted', text: 'No quotes yet.' }),
        h('div', { class: 'field' }, text, where, h('button', { type: 'button', text: 'Add quote', onclick: () => { const r = editor.addQuote(sid, text.value, where.value); run(r, 'Quote added.'); if (r.ok) renderStudio(); } })),
        linked.length ? h('p', {}, 'Linked: ', linked.map(({ l, other }, i) => [i ? '; ' : '', `${LINK_WORD[l.type]} ${ix.label.get(other)}`]).flat()) : null);
    }));
  }
  function renderQuestions(root) {
    const editor = ed(), ix = studioIndex(editor);
    const sec = (title, ids, none) => h('section', { class: 'open-list', 'aria-label': title }, h('h3', { text: `${title} (${ids.length})` }), ids.length ? h('ul', {}, ...ids.slice(0, 500).map((id) => entry(editor, ix, id))) : h('p', { class: 'muted', text: none }));
    root.replaceChildren(h('h2', { text: 'Open questions' }), sec('Claims with no support', ix.unsupportedClaims, 'Every claim has at least one supporting topic.'), sec('Questions with no answer', ix.unansweredQuestions, 'Every question has an answer (a topic that supports it).'), ix.unsupportedClaims.length || ix.unansweredQuestions.length ? null : emptyNote('Nothing is open. Mark a topic as a Claim or Question in Topic details to see it here.'));
  }
  function renderStudio() {
    const root = $('studio-view'); if (view === 'map') return;
    ({ claims: renderClaims, sources: renderSources, questions: renderQuestions })[view](root);
  }
  function setView(next) {
    view = next; $('studio-view').hidden = next === 'map'; document.querySelector('.workspace').hidden = next !== 'map';
    for (const b of $('view-tabs').children) b.setAttribute('aria-pressed', String(b.dataset.view === next));
    if (next !== 'map') renderStudio(); else ctx.redraw();
    announce(next === 'map' ? 'Map view.' : `${$('view-tabs').querySelector(`[data-view=${next}]`).textContent} view.`);
  }
  for (const b of $('view-tabs').children) b.onclick = () => setView(b.dataset.view);
  // Find a topic: results are plain text buttons; choosing one selects it and shows it on the map.
  const findInput = $('find-input'), findList = $('find-results'), findNote = $('find-status');
  function renderFind() {
    const q = findInput.value, { hits, total } = searchTopics(ed(), q);
    findList.replaceChildren(...hits.map((h0) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = taggedLabel(h0.kind, h0.label);
      b.onclick = () => { ed().select(h0.id); showMap(); }; li.append(b); return li; }));
    findNote.textContent = !q.trim() ? '' : total === 0 ? 'No topic matches.' : total > hits.length ? `${total} topics match; showing the first ${hits.length}. Type more words to narrow.` : `${total} topic${total === 1 ? '' : 's'} match.`;
  }
  findInput.oninput = renderFind;
  findInput.onkeydown = (e) => { if (e.key === 'Escape') { findInput.value = ''; renderFind(); e.stopPropagation(); } else if (e.key === 'Enter') { const first = findList.querySelector('button'); if (first) { e.preventDefault(); first.click(); } } };
  return {
    get view() { return view; }, setView, cancelLink() { if (pending) { pending = null; renderDetails(true); announce('Link cancelled.'); return true; } return false; },
    refresh() { renderDetails(); renderStudio(); },
  };
}
