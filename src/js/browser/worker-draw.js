// First picture of a big, zoomed-out map drawn in a background worker on an OffscreenCanvas, so the page stays responsive.
// The page copies the positions into number arrays (in short steps) and the worker draws the same far-out picture as renderMap
// (branch-colored curves, typed links, one fill per surface color, bars for text, badges and rings for the few special topics),
// then hands back one ImageBitmap. Where the browser has no OffscreenCanvas or Worker, the caller keeps the usual drawing.
import { LINE_HEIGHT } from './measurement.js';

const TYPES = ['supports', 'contradicts', 'causes', 'related'];

// Runs inside the worker (serialized with toString): no outside names may be used here.
function workerBody() {
  const EDGE = [0, 0];
  function edgePoint(x, y, w, h, tx, ty) {
    const cx = x + w / 2, cy = y + h / 2, dx = tx - cx, dy = ty - cy;
    if (dx === 0 && dy === 0) { EDGE[0] = cx; EDGE[1] = cy; return; }
    const k = Math.min(dx === 0 ? Infinity : (w / 2) / Math.abs(dx), dy === 0 ? Infinity : (h / 2) / Math.abs(dy));
    EDGE[0] = cx + dx * k; EDGE[1] = cy + dy * k;
  }
  onmessage = (ev) => {
    const m = ev.data, t = m.tokens, S = m.scale;
    const c = new OffscreenCanvas(m.pixelWidth, m.pixelHeight), g = c.getContext('2d');
    g.setTransform(m.dpr, 0, 0, m.dpr, 0, 0); g.clearRect(0, 0, m.width, m.height); g.fillStyle = t.canvas; g.fillRect(0, 0, m.width, m.height);
    g.translate(m.x, m.y); g.scale(S, S);
    // Structural curves, one stroke per branch color.
    const E = m.edges, EB = m.edgeBranch, colors = m.colors, byColor = new Map();
    for (let i = 0, e = 0; i < E.length; i += 4, e += 1) {
      const key = EB[e] % colors.length; let p = byColor.get(key); if (!p) byColor.set(key, p = new Path2D());
      const ax = E[i], ay = E[i + 1], bx = E[i + 2], by = E[i + 3], dx = bx - ax, dy = by - ay;
      p.moveTo(ax, ay);
      if (!m.radial && Math.abs(dx) > 1 && Math.abs(dy) > 1) {
        if (Math.abs(dx) >= Math.abs(dy)) p.bezierCurveTo(ax + dx / 2, ay, ax + dx / 2, by, bx, by); else p.bezierCurveTo(ax, ay + dy / 2, bx, ay + dy / 2, bx, by);
      } else p.lineTo(bx, by);
    }
    g.lineWidth = 2.5 / S;
    for (const [key, p] of byColor) { g.strokeStyle = colors[key]; g.stroke(p); }
    const N = m.nodes, top = m.top, bot = m.bottom;
    // Typed links (zoomed out: plain thin curves, no words or arrows).
    const L = m.links;
    if (L.length) {
      const groups = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], used = [false, false, false, false];
      for (let i = 0; i < L.length; i += 3) {
        const a = L[i] * 6, b = L[i + 1] * 6;
        const ax = N[a], ay = N[a + 1], aw = N[a + 2], ah = N[a + 3], bx = N[b], by = N[b + 1], bw = N[b + 2], bh = N[b + 3];
        if (Math.max(ax + aw, bx + bw) < top.x || Math.min(ax, bx) > bot.x || Math.max(ay + ah, by + bh) < top.y || Math.min(ay, by) > bot.y) continue;
        const cax = ax + aw / 2, cay = ay + ah / 2, cbx = bx + bw / 2, cby = by + bh / 2;
        edgePoint(ax, ay, aw, ah, cbx, cby); const x0 = EDGE[0], y0 = EDGE[1]; edgePoint(bx, by, bw, bh, cax, cay); const x1 = EDGE[0], y1 = EDGE[1];
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, ex = x1 - x0, ey = y1 - y0, len = Math.sqrt(ex * ex + ey * ey) || 1, bend = Math.min(60, len * .25);
        const p = groups[L[i + 2]]; used[L[i + 2]] = true;
        p.moveTo(x0, y0); p.quadraticCurveTo(mx - ey / len * bend, my + ex / len * bend, x1, y1);
      }
      g.lineWidth = 1.5 / S; g.strokeStyle = t.ink; g.setLineDash([]);
      for (let k = 0; k < 4; k++) if (used[k]) g.stroke(groups[k]);
    }
    // Topics: far-out boxes are batched (one fill per surface color, one stroke per outline color and width); the few special ones are drawn singly.
    const fills = new Map(), strokes = new Map(), bars = new Path2D(), BR = m.nodeBranch;
    const lineH = m.lineHeight;
    for (let i = 0, n = 0; i < N.length; i += 6, n += 1) {
      const x = N[i], y = N[i + 1], w = N[i + 2], h = N[i + 3], d = N[i + 4], flags = N[i + 5];
      if (x + w < top.x || y + h < top.y || x > bot.x || y > bot.y) continue;
      const lines = flags >> 1, selected = (flags & 1) === 1, r = Math.min(d === 0 ? 34 : 8, h / 2);
      const tint = BR[n] >= 0 ? colors[BR[n] % colors.length] : null;
      const fillColor = t.surface;
      if (d === 0) {
        // The center: a pill in a ring of the branch colors, as the page draws it.
        let arms = 0; for (let k = 0; k < BR.length; k++) if (BR[k] >= arms) arms = BR[k] + 1;
        const parts = Math.min(colors.length, arms), around = 2 * (w - 2 * r) + 2 * (h - 2 * r) + 2 * Math.PI * r;
        g.fillStyle = fillColor; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.lineWidth = Math.max(6, 2 / S);
        for (let k = 0; k < Math.max(1, parts); k++) {
          g.strokeStyle = parts ? colors[k] : t.ink; g.setLineDash(parts > 1 ? [around / parts - 4, around - around / parts + 4] : []); g.lineDashOffset = -k * around / parts;
          g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
        }
        g.setLineDash([]); g.lineDashOffset = 0;
        if (selected) { const off = 3 + 5 / S; g.strokeStyle = t.accent; g.lineWidth = 2 / S; g.beginPath(); g.roundRect(x - off, y - off, w + 2 * off, h + 2 * off, r + off); g.stroke(); }
      } else if (!selected && !(tint && d === 1)) {
        const strokeColor = tint || t.border, lw = (d === 0 ? 2 : tint ? 2 : 1) / S, key = strokeColor + '|' + lw;
        let f = fills.get(fillColor); if (!f) fills.set(fillColor, f = new Path2D());
        let st = strokes.get(key); if (!st) strokes.set(key, st = { color: strokeColor, width: lw, path: new Path2D() });
        f.roundRect(x, y, w, h, r); st.path.roundRect(x, y, w, h, r);
      } else {
        g.fillStyle = fillColor; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
        g.setLineDash([]); g.strokeStyle = tint || t.border; g.lineWidth = (d === 0 ? 2 : tint ? 2 : 1) / S; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
        if (selected) {
          const inset = Math.min(4 / S, w / 4, h / 4);
          g.strokeStyle = t.accent; g.lineWidth = 2 / S; g.beginPath(); g.roundRect(x + inset, y + inset, w - inset * 2, h - inset * 2, Math.max(0, r - inset)); g.stroke();
        }
        if (tint && d === 1) {
          g.fillStyle = tint; g.beginPath(); g.arc(x, y, 11 / S, 0, Math.PI * 2); g.fill();
        }
      }
      for (let j = 0; j < lines; j++) bars.rect(x + 16, y + 14 + j * lineH + 6, Math.max(8, (w - 32) * (j === lines - 1 && lines > 1 ? .6 : 1)), 7);
    }
    g.setLineDash([]);
    for (const [color, p] of fills) { g.fillStyle = color; g.fill(p); }
    for (const st of strokes.values()) { g.strokeStyle = st.color; g.lineWidth = st.width; g.stroke(st.path); }
    g.fillStyle = t.border; g.fill(bars);
    const bitmap = c.transferToImageBitmap(); postMessage(bitmap, [bitmap]);
  };
}

let worker = null;
export function workerDrawSupported() {
  return typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined' && typeof URL !== 'undefined' && typeof Blob !== 'undefined'
    && typeof Path2D !== 'undefined' && typeof Path2D.prototype.roundRect === 'function';
}

// The numbers inside the round branch badges are written by the page itself (onDone gets their places), so the text looks exactly as before in every browser.
// Builds the arrays in steps of about 3 ms (nextTask() gives the page a turn between them), then sends them to the worker.
// onDone(bitmap) gets the finished picture; the returned object's cancel() drops it (a newer request came first).
export function startWorkerDraw({ editor, view, size, tokens, colors, pixelWidth, pixelHeight, top, bottom, nextTask, onDone, onFail }) {
  const job = { cancelled: false, cancel() { this.cancelled = true; } };
  (async () => {
    try {
      const nodeList = Object.values(editor.layout.nodesById), edgeList = editor.layout.structuralEdges, linkList = editor.crossLinks;
      const index = new Map(), nodes = new Float32Array(nodeList.length * 6), branch = new Int16Array(nodeList.length).fill(-1);
      let t0 = performance.now();
      const turn = async () => { if (performance.now() - t0 > 3) { await nextTask(); t0 = performance.now(); return job.cancelled; } return false; };
      for (let j = 0; j < nodeList.length; j += 1) {
        const n = nodeList[j]; index.set(n.id, j);
        const o = j * 6; nodes[o] = n.x; nodes[o + 1] = n.y; nodes[o + 2] = n.width; nodes[o + 3] = n.height; nodes[o + 4] = n.depth;
        nodes[o + 5] = (editor.measurement(n.id).lines.length << 1) | (n.id === editor.selectedId ? 1 : 0);
        if ((j & 255) === 255 && await turn()) return;
      }
      const edges = new Float32Array(edgeList.length * 4), edgeBranch = new Int16Array(edgeList.length);
      let next = 0;
      for (let i = 0; i < edgeList.length; i += 1) {
        const e = edgeList[i], p = index.get(e.parentId), c = index.get(e.childId);
        const b = p !== undefined && branch[p] >= 0 ? branch[p] : next++;
        if (c !== undefined) branch[c] = b; edgeBranch[i] = b;
        const o = i * 4; edges[o] = e.from.x; edges[o + 1] = e.from.y; edges[o + 2] = e.to.x; edges[o + 3] = e.to.y;
        if ((i & 255) === 255 && await turn()) return;
      }
      const badges = []; // x, y, branch number of the round badges on top-level topics
      for (let j = 0; j < nodeList.length; j += 1) { const n = nodeList[j]; if (n.depth === 1 && branch[j] >= 0 && n.x >= top.x - 20 && n.x <= bottom.x + 20 && n.y >= top.y - 20 && n.y <= bottom.y + 20) badges.push(n.x, n.y, branch[j] + 1); }
      const links = []; // from index, to index, type index
      for (let i = 0; i < linkList.length; i += 1) {
        const l = linkList[i], a = index.get(l.from), b = index.get(l.to);
        if (a !== undefined && b !== undefined) links.push(a, b, TYPES.indexOf(l.type));
        if ((i & 511) === 511 && await turn()) return;
      }
      if (job.cancelled) return;
      if (!worker) {
        worker = new Worker(URL.createObjectURL(new Blob(['(' + workerBody.toString() + ')()'], { type: 'text/javascript' })));
      }
      const w = worker;
      w.onmessage = (ev) => { if (job.cancelled) { ev.data.close?.(); return; } onDone(ev.data, badges); };
      w.onerror = () => { if (!job.cancelled) onFail?.(); };
      const linkArray = new Int32Array(links);
      w.postMessage({
        pixelWidth, pixelHeight, dpr: size.dpr, width: size.width, height: size.height, x: view.x, y: view.y, scale: view.scale,
        tokens, colors: Array.from(colors), radial: editor.layoutMode === 'radial', edges, edgeBranch, nodes, nodeBranch: branch, links: linkArray,
        top, bottom, lineHeight: LINE_HEIGHT,
      }, [edges.buffer, edgeBranch.buffer, nodes.buffer, branch.buffer, linkArray.buffer]);
    } catch (error) { if (!job.cancelled) onFail?.(error); }
  })();
  return job;
}
