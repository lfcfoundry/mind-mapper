import { FONT, LINE_HEIGHT } from './measurement.js';
import { VISUAL_TOKENS } from './visual-tokens.js';
import { viewportToWorld } from './viewport.js';
// Rounded boxes where the Canvas supports them; plain rectangles otherwise (older browsers, test doubles).
function box(context, mode, x, y, w, h, r) {
  if (typeof context.roundRect === 'function') { context.beginPath(); context.roundRect(x, y, w, h, r); context[mode](); }
  else context[mode === 'fill' ? 'fillRect' : 'strokeRect'](x, y, w, h);
}
export function renderMap(context, editor, view, size, palette = VISUAL_TOKENS) {
  const tokens = palette;
  context.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  context.clearRect(0, 0, size.width, size.height);
  context.fillStyle = tokens.canvas;
  context.fillRect(0, 0, size.width, size.height);
  context.translate(view.x, view.y); context.scale(view.scale, view.scale);
  context.lineWidth = 1.5 / view.scale; context.strokeStyle = tokens.connector;
  context.beginPath();
  for (const edge of editor.layout.structuralEdges) {
    const a = edge.from, b = edge.to, dx = b.x - a.x, dy = b.y - a.y;
    context.moveTo(a.x, a.y);
    // Gentle S-curves for axis-aligned layouts; straight spokes stay straight in the radial layout.
    if (editor.layoutMode !== 'radial' && Math.abs(dx) > 1 && Math.abs(dy) > 1) {
      if (Math.abs(dx) >= Math.abs(dy)) context.bezierCurveTo(a.x + dx / 2, a.y, a.x + dx / 2, b.y, b.x, b.y);
      else context.bezierCurveTo(a.x, a.y + dy / 2, b.x, a.y + dy / 2, b.x, b.y);
    } else context.lineTo(b.x, b.y);
  }
  context.stroke();
  const top = viewportToWorld({ x: 0, y: 0 }, view), bottom = viewportToWorld({ x: size.width, y: size.height }, view);
  context.font = FONT; context.textBaseline = 'top';
  for (const node of Object.values(editor.layout.nodesById)) {
    if (node.x + node.width < top.x || node.y + node.height < top.y || node.x > bottom.x || node.y > bottom.y) continue;
    const selected = node.id === editor.selectedId, editing = node.id === editor.editing?.id;
    context.fillStyle = node.depth === 0 ? tokens.rootSurface : tokens.surface;
    const radius = Math.min(8, node.height / 2);
    box(context, 'fill', node.x, node.y, node.width, node.height, radius);
    context.setLineDash([]);
    context.strokeStyle = tokens.border;
    context.lineWidth = (node.depth === 0 ? 2 : 1) / view.scale;
    box(context, 'stroke', node.x, node.y, node.width, node.height, radius);
    if (selected || editing) {
      const inset = Math.min(4 / view.scale, node.width / 4, node.height / 4);
      context.strokeStyle = tokens.accent;
      context.lineWidth = 2 / view.scale;
      context.setLineDash(editing ? [5 / view.scale, 3 / view.scale] : []);
      box(context, 'stroke', node.x + inset, node.y + inset, node.width - inset * 2, node.height - inset * 2, Math.max(0, radius - inset));
      context.setLineDash([]);
    }
    context.fillStyle = tokens.ink;
    editor.measurement(node.id).lines.forEach((line, index) => context.fillText(line, node.x + 16, node.y + 14 + index * LINE_HEIGHT));
  }
}
