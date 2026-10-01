/**
 * Drop inference
 * --------------
 * Replaces fixed CSS hitboxes (w-[15%], h-4 strips) with continuous geometry.
 *
 * A hovered leaf is partitioned into a centre square plus four triangles fanning
 * out to the edges — a Voronoi partition over {top, right, bottom, left, centre}
 * measured in *normalised* space, so a 200px palette and a 1400px editor feel
 * identical. There are no dead zones: every point inside the leaf resolves to
 * exactly one intent, so a drop can never silently cancel.
 *
 *        ┌───────────────────────────┐
 *        │ ╲           top         ╱ │
 *        │   ╲                   ╱   │
 *        │     ┌───────────────┐     │
 *        │ left│    centre     │right│
 *        │     └───────────────┘     │
 *        │   ╱                   ╲   │
 *        │ ╱          bottom       ╲ │
 *        └───────────────────────────┘
 *
 * The compass is drawn on top of that partition at the leaf's centre. It is not a
 * second, competing system: it is a *visible readout* of the same math, with a
 * magnetic override so a deliberate click on an arrow always wins over inference.
 */

import { CENTER_RATIO, COMPASS_R, COMPASS_BTN, EDGE_DOCK_PX } from './constants.js';

/** Where does this point land inside this rect? @returns 'center'|'left'|'right'|'top'|'bottom' */
export function inferZone(rect, x, y) {
  const nx = (x - rect.left) / Math.max(1, rect.width) - 0.5;   // -0.5 … 0.5
  const ny = (y - rect.top) / Math.max(1, rect.height) - 0.5;
  if (Math.abs(nx) <= CENTER_RATIO && Math.abs(ny) <= CENTER_RATIO) return 'center';
  return Math.abs(nx) > Math.abs(ny)
    ? (nx < 0 ? 'left' : 'right')
    : (ny < 0 ? 'top' : 'bottom');
}

/** Confidence 0–1: how far past the centre square the cursor has committed. */
export function zoneConfidence(rect, x, y) {
  const nx = Math.abs((x - rect.left) / Math.max(1, rect.width) - 0.5);
  const ny = Math.abs((y - rect.top) / Math.max(1, rect.height) - 0.5);
  const d = Math.max(nx, ny);
  if (d <= CENTER_RATIO) return 1 - d / CENTER_RATIO;
  return Math.min(1, (d - CENTER_RATIO) / (0.5 - CENTER_RATIO));
}

/** Magnetic override: a cursor inside a compass arrow forces that zone. */
export function compassHit(rect, x, y) {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = x - cx;
  const dy = y - cy;
  const scale = Math.min(1, Math.min(rect.width, rect.height) / (COMPASS_R * 2.6));
  const b = (COMPASS_BTN * scale) / 2;
  const gap = COMPASS_BTN * scale * 1.05;
  const near = (ox, oy) => Math.abs(dx - ox) <= b && Math.abs(dy - oy) <= b;
  if (near(0, 0)) return 'center';
  if (near(-gap, 0)) return 'left';
  if (near(gap, 0)) return 'right';
  if (near(0, -gap)) return 'top';
  if (near(0, gap)) return 'bottom';
  return null;
}

/** Outer edge bands of the workspace: dock against the whole layout, not a leaf. */
export function edgeDock(rootRect, x, y) {
  if (!rootRect) return null;
  const inside = x >= rootRect.left && x <= rootRect.right
    && y >= rootRect.top && y <= rootRect.bottom;
  if (!inside) return null;
  const d = {
    left: x - rootRect.left,
    right: rootRect.right - x,
    top: y - rootRect.top,
    bottom: rootRect.bottom - y,
  };
  const best = Object.keys(d).reduce((a, k) => (d[k] < d[a] ? k : a), 'left');
  return d[best] <= EDGE_DOCK_PX ? best : null;
}

/** Geometry of the ghost preview — exactly what the layout will become. */
export function previewRect(rect, zone) {
  const { left: l, top: t, width: w, height: h } = rect;
  switch (zone) {
    case 'left':   return { left: l, top: t, width: w / 2, height: h };
    case 'right':  return { left: l + w / 2, top: t, width: w / 2, height: h };
    case 'top':    return { left: l, top: t, width: w, height: h / 2 };
    case 'bottom': return { left: l, top: t + h / 2, width: w, height: h / 2 };
    default:       return { left: l, top: t, width: w, height: h };
  }
}

export function edgePreviewRect(rootRect, edge) {
  const { left: l, top: t, width: w, height: h } = rootRect;
  const sw = Math.max(200, w * 0.24);
  const sh = Math.max(140, h * 0.28);
  switch (edge) {
    case 'left':   return { left: l, top: t, width: sw, height: h };
    case 'right':  return { left: l + w - sw, top: t, width: sw, height: h };
    case 'top':    return { left: l, top: t, width: w, height: sh };
    default:       return { left: l, top: t + h - sh, width: w, height: sh };
  }
}

/**
 * Full resolution pass, run on every pointermove during a drag.
 * Order matters: outer edges beat leaves, compass beats inference.
 */
export function resolveDrop(tracker, rootRect, x, y) {
  const edge = edgeDock(rootRect, x, y);
  if (edge) {
    return { kind: 'edge', edge, rect: edgePreviewRect(rootRect, edge), confidence: 1 };
  }
  const hit = tracker.hitTest(x, y);
  if (!hit) return { kind: 'float', x, y, confidence: 1 };

  if (hit.kind === 'float') {
    return {
      kind: 'float-tab', floatId: hit.id, rect: hit.rect, zone: 'center', confidence: 1,
    };
  }
  const forced = compassHit(hit.rect, x, y);
  const zone = forced || inferZone(hit.rect, x, y);
  return {
    kind: 'leaf',
    leafId: hit.id,
    zone,
    magnetic: !!forced,
    rect: previewRect(hit.rect, zone),
    hostRect: hit.rect,
    confidence: forced ? 1 : zoneConfidence(hit.rect, x, y),
  };
}
