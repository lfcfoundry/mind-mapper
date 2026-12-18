// Pasting a list: one topic per line, indentation (tabs or spaces) makes sub-topics. Bullets (-, *, •, 1., 1)) are dropped. Pure functions.
export const PASTE_MAX_LINES = 500;
export const PASTE_MAX_LABEL = 500;
export function parseOutline(text) {
  const rows = [];
  for (const raw of String(text).replace(/\r\n?/g, '\n').split('\n')) {
    if (!raw.trim()) continue;
    const lead = /^[ \t]*/.exec(raw)[0], width = [...lead].reduce((w, c) => w + (c === '\t' ? 4 : 1), 0);
    const label = raw.trim().replace(/^(?:[-*•–]|\d{1,3}[.)])\s+/, '').trim();
    if (label) rows.push({ width, label: [...label].slice(0, PASTE_MAX_LABEL).join('') });
  }
  const cut = rows.length > PASTE_MAX_LINES; if (cut) rows.length = PASTE_MAX_LINES;
  const stack = [], items = []; // stack of indentation widths, one per open level
  for (const r of rows) {
    while (stack.length && stack[stack.length - 1] >= r.width) stack.pop();
    const depth = stack.length; stack.push(r.width); items.push({ depth, label: r.label });
  }
  return { items, cut };
}
