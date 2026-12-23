// Pasting a list: turns typed or copied text into topics with levels. Pure functions.
// Understood without any setting: indentation, bullets, check boxes, numbering such as 1.2.3, markdown headings,
// repeated marks (-, --, ---), paths (Food > Fruit > Apple, or spreadsheet columns), "Food: apples, pears"
// and "Food:" followed by lines. The person can instead name the mark that means "one level deeper".
export const PASTE_MAX_LINES = 500;
export const PASTE_MAX_LABEL = 500;
const BULLET = /^(?:[-*+\u2022\u2013\u2014\u25e6\u25aa\u00b7]\s+|\d{1,3}[.)]\s+|[A-Za-z][)]\s+)/;
const CHECK = /^\[[ xX]?\]\s*/;
const NUMBERED = /^(\d{1,3}(?:\.\d{1,3})+)[.)]?\s+/;
const PATH = /\s+(?:>|->|=>|\u2192)\s+/;
const clean = (s) => s.trim().replace(BULLET, '').replace(CHECK, '').replace(/^(\*\*|__)(.+?)\1(:?)$/, '$2$3').replace(/\s*[,;]$/, '').trim();
const widthOf = (lead) => [...lead].reduce((w, c) => w + (c === '\t' ? 4 : 1), 0);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// options.mark: '' works it out; otherwise the text that means one level deeper, at the start of a line or between words.
export function parseOutline(text, options = {}) {
  // Exact: our own copied list. Tabs are the levels and nothing in a line is read as anything but words.
  if (options.exact) {
    const items = [];
    for (const raw of String(text).replace(/\r\n?/g, '\n').split('\n')) {
      const tabs = /^\t*/.exec(raw)[0].length, label = raw.slice(tabs).replace(/\u2028/g, '\n');
      if (label.trim()) items.push({ depth: Math.min(tabs, items.length ? items[items.length - 1].depth + 1 : 0), label: [...label].slice(0, PASTE_MAX_LABEL).join('') });
    }
    const cut = items.length > PASTE_MAX_LINES; if (cut) items.length = PASTE_MAX_LINES;
    return { items, cut };
  }
  const mark = (options.mark ?? '').trim();
  let lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const filled = lines.filter((l) => l.trim());
  // One long line of commas or semicolons is a list.
  if (!mark && filled.length === 1 && !PATH.test(filled[0]) && !/:\s/.test(filled[0])) {
    const parts = filled[0].split(filled[0].includes(';') ? ';' : ',');
    if (parts.length >= 3 && parts.every((p) => p.trim().split(/\s+/).length <= 6)) lines = parts.map((p) => p.trim());
  }
  const leading = mark ? new RegExp(`^(?:${escape(mark)}[ \\t]*)+`) : null;
  const between = mark ? new RegExp(/^[,:;/|>\\]+$|^->$|^=>$/.test(mark) ? `\\s*${escape(mark)}\\s*` : `\\s+${escape(mark)}\\s+`) : PATH;
  const rows = []; // { depth, label, path: true when it came from a path and may share its first levels with the line above }
  const stack = []; // indentation widths, one per open level
  let heading = 0, group = null, last = null;
  const SYMBOL = /^[-*+\u2022\u25e6\u25aa]\s+/;
  let dashed = null; // { width }: a plain line directly followed by bulleted lines is their heading
  for (let at = 0; at < lines.length; at += 1) {
    const raw = lines[at];
    if (!raw.trim()) { group = null; dashed = null; continue; }
    const lead = /^[ \t]*/.exec(raw)[0];
    let body = raw.slice(lead.length).trimEnd(), extra = 0;
    const head = !mark && /^(#{1,6})\s+(.*)$/.exec(body);
    if (head) { heading = head[1].length; stack.length = 0; group = null; rows.push({ depth: heading - 1, label: clean(head[2]) }); continue; }
    if (leading) {
      const found = leading.exec(body);
      if (found) { extra = found[0].split(mark).length - 1; body = body.slice(found[0].length); }
    } else {
      const repeated = /^([-*>+])\1*(?:\s+\1+)*(?=\s)/.exec(body);
      if (repeated) { extra = repeated[0].replace(/\s/g, '').length - 1; body = body.slice(repeated[0].length).trimStart(); }
      const numbered = NUMBERED.exec(body);
      if (numbered) { extra = numbered[1].split('.').length - 1; body = body.slice(numbered[0].length); }
    }
    const width = widthOf(lead), bulleted = SYMBOL.test(raw.slice(lead.length));
    if (dashed && (width < dashed.width || (width === dashed.width && !bulleted))) dashed = null;
    while (stack.length && stack[stack.length - 1] >= width) stack.pop();
    let depth = stack.length + extra + heading;
    stack.push(width);
    if (group && width <= group.width) depth += 1;
    else if (dashed && bulleted && width === dashed.width) depth += 1;
    const next = lines[at + 1] ?? '', nextLead = /^[ \t]*/.exec(next)[0];
    if (!mark && !group && !bulleted && !/^[-*+>]/.test(raw.slice(lead.length)) && widthOf(nextLead) === width && SYMBOL.test(next.slice(nextLead.length))) dashed = { width };
    // Columns copied from a spreadsheet, or a written path.
    const columns = body.includes('\t') ? body.split(/\t+/) : body.split(between);
    const parts = columns.map(clean).filter(Boolean);
    if (!parts.length) continue;
    if (parts.length > 1) {
      parts.forEach((label, i) => rows.push({ depth: depth + i, label, path: i < parts.length - 1 }));
      continue;
    }
    let label = parts[0];
    const keyed = !mark && /^([^:]{1,60}):\s+(.+)$/.exec(label);
    if (keyed && /[,;]/.test(keyed[2])) {
      const items = keyed[2].split(/[,;]/).map(clean).filter(Boolean);
      if (items.length > 1 && items.every((p) => p.split(/\s+/).length <= 8)) {
        rows.push({ depth, label: keyed[1].trim() });
        for (const item of items) rows.push({ depth: depth + 1, label: item });
        continue;
      }
    }
    if (!mark && /[^:]:$/.test(label)) { // "Food:" then lines: they belong to it until a blank line or the next such heading
      if (group && width <= group.width) depth -= 1;
      group = { width }; label = label.slice(0, -1);
    }
    last = { depth, label };
    rows.push(last);
  }
  // Paths that start the same way share those topics; a level can be at most one deeper than the line above.
  const items = [], open = [];
  for (const r of rows) {
    if (!r.label) continue;
    const depth = Math.min(r.depth, open.length);
    if (r.path && open[depth]?.toLowerCase() === r.label.toLowerCase()) continue;
    open.length = depth; open.push(r.label);
    items.push({ depth, label: [...r.label].slice(0, PASTE_MAX_LABEL).join('') });
  }
  const cut = items.length > PASTE_MAX_LINES; if (cut) items.length = PASTE_MAX_LINES;
  return { items, cut };
}

// Move the chosen lines of the box in or out by one level. Returns the new text and selection.
export function shiftLines(text, start, end, by) {
  const from = text.lastIndexOf('\n', start - 1) + 1, stop = text.indexOf('\n', Math.max(start, end - 1)), to = stop < 0 ? text.length : stop;
  const block = text.slice(from, to).split('\n').map((l) => by > 0 ? '\t' + l : l.replace(/^(\t| {1,4})/, '')).join('\n');
  return { text: text.slice(0, from) + block + text.slice(to), start: from, end: from + block.length };
}
