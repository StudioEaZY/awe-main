import React, { useEffect, useRef, useState } from 'react';
import { useWorkspace } from './WorkspaceContext.jsx';
import { spatialTracker } from './SpatialTracker.js';
import { getPanelDef } from './PanelRegistry.js';
import { edgeDock, edgePreviewRect } from './dropMath.js';
import TabStrip from './TabStrip.jsx';
import { PanelBody } from './PanelWrapper.jsx';
import { RESIZE_DIRS, RESIZE_CURSOR, MIN_FLOAT_W, MIN_FLOAT_H, TITLEBAR_H, OFFSCREEN_MARGIN } from './constants.js';

/**
 * 8-way dynamic resizing
 * ----------------------
 *            nw ─── n ─── ne
 *             │             │
 *             w   window    e
 *             │             │
 *            sw ─── s ─── se
 *
 * The four cardinal handles move one edge. The four corners move two at once.
 * Dragging n/w/nw/ne/sw is not a width change: the window's origin is absolute, so
 * the engine applies an inverse offset to x/y for every unit of width or height it
 * takes off, which is what keeps the opposite edge visually pinned. Hold Shift on a
 * corner to lock the current aspect ratio.
 *
 * Geometry is written directly to the element during the gesture and committed to
 * the reducer once on release.
 */
export default function FloatingWindow({ win }) {
  const { state, api, dispatch } = useWorkspace();
  const ref = useRef(null);
  const [snap, setSnap] = useState(null);

  useEffect(
    () => spatialTracker.register(win.id, ref.current, 'float', { z: win.z }),
    [win.id, win.z, win.x, win.y, win.w, win.h, win.collapsed],
  );

  if (win.minimized) return null;

  const mins = win.tabs.reduce((acc, pid) => {
    const p = state.panels[pid];
    const def = p ? getPanelDef(p.type) : null;
    return def ? { w: Math.max(acc.w, def.minW), h: Math.max(acc.h, def.minH) } : acc;
  }, { w: MIN_FLOAT_W, h: MIN_FLOAT_H });

  const raise = () => dispatch({ type: 'float-raise', floatId: win.id });

  /* ------------------------------------------------------------ moving */
  const startMove = (e) => {
    if (e.button !== 0 || win.maximized) return;
    raise();
    const el = ref.current;
    const ox = e.clientX - win.x;
    const oy = e.clientY - win.y;
    el.classList.add('is-interacting');

    const onMove = (ev) => {
      const x = Math.max(OFFSCREEN_MARGIN - win.w, Math.min(ev.clientX - ox, window.innerWidth - OFFSCREEN_MARGIN));
      const y = Math.max(0, Math.min(ev.clientY - oy, window.innerHeight - TITLEBAR_H));
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      el.dataset.x = x;
      el.dataset.y = y;
      const rootRect = document.querySelector('.awe-dock-root')?.getBoundingClientRect();
      const edge = edgeDock(rootRect, ev.clientX, ev.clientY);
      setSnap(edge && rootRect ? { edge, rect: edgePreviewRect(rootRect, edge) } : null);
    };
    const onUp = (ev) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.classList.remove('is-interacting');
      const rootRect = document.querySelector('.awe-dock-root')?.getBoundingClientRect();
      const edge = edgeDock(rootRect, ev.clientX, ev.clientY);
      setSnap(null);
      if (edge) { api.dockFloat(win.id, edge); return; }
      dispatch({
        type: 'float-rect',
        floatId: win.id,
        rect: { x: Number(el.dataset.x || win.x), y: Number(el.dataset.y || win.y) },
      });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  /* ---------------------------------------------------------- resizing */
  const startResize = (dir) => (e) => {
    e.stopPropagation();
    if (win.maximized) return;
    raise();
    const el = ref.current;
    const s = { x: win.x, y: win.y, w: win.w, h: win.h };
    const sx = e.clientX;
    const sy = e.clientY;
    const ratio = s.w / s.h;
    el.classList.add('is-interacting');

    const onMove = (ev) => {
      let { x, y, w, h } = s;
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;

      if (dir.includes('e')) w = s.w + dx;
      if (dir.includes('s')) h = s.h + dy;
      if (dir.includes('w')) { w = s.w - dx; x = s.x + dx; }   // inverse origin offset
      if (dir.includes('n')) { h = s.h - dy; y = s.y + dy; }

      if (w < mins.w) { if (dir.includes('w')) x -= mins.w - w; w = mins.w; }
      if (h < mins.h) { if (dir.includes('n')) y -= mins.h - h; h = mins.h; }

      if (ev.shiftKey && dir.length === 2) {                    // aspect lock
        if (Math.abs(dx) > Math.abs(dy)) h = w / ratio; else w = h * ratio;
        if (dir.includes('w')) x = s.x + (s.w - w);
        if (dir.includes('n')) y = s.y + (s.h - h);
      }

      Object.assign(el.dataset, { x, y, w, h });
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.classList.remove('is-interacting');
      dispatch({
        type: 'float-rect',
        floatId: win.id,
        rect: {
          x: Number(el.dataset.x ?? win.x), y: Number(el.dataset.y ?? win.y),
          w: Number(el.dataset.w ?? win.w), h: Number(el.dataset.h ?? win.h),
        },
      });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const focused = state.focus && win.tabs.includes(state.focus);

  return (
    <>
      {snap && (
        <div className="awe-ghost is-edge awe-snap-ghost"
          style={{ left: snap.rect.left, top: snap.rect.top, width: snap.rect.width, height: snap.rect.height }}>
          <span className="awe-ghost-size">Dock {snap.edge}</span>
        </div>
      )}
      <section
        ref={ref}
        className={`awe-float${focused ? ' is-focused' : ''}${win.collapsed ? ' is-collapsed' : ''}`}
        style={{
          transform: `translate3d(${win.x}px, ${win.y}px, 0)`,
          width: win.w,
          height: win.collapsed ? TITLEBAR_H : win.h,
          zIndex: win.z,
        }}
        onPointerDown={raise}
        aria-label={`Floating window: ${win.tabs.map((t) => (state.panels[t] || {}).title).join(', ')}`}
      >
        <header className="awe-float-bar" onPointerDown={startMove} onDoubleClick={() => dispatch({ type: 'float-toggle', floatId: win.id, mode: 'maximize' })}>
          <TabStrip surfaceId={win.id} tabs={win.tabs} active={win.active} />
          <div className="awe-win-controls" onPointerDown={(e) => e.stopPropagation()}>
            <button type="button" className="awe-icon-btn" title="Dock back into the layout" onClick={() => api.dockFloat(win.id)}>⤓</button>
            <button type="button" className="awe-icon-btn" title="Collapse to title bar" onClick={() => dispatch({ type: 'float-toggle', floatId: win.id, mode: 'collapse' })}>{win.collapsed ? '▽' : '△'}</button>
            <button type="button" className="awe-icon-btn" title="Minimise to tray" onClick={() => dispatch({ type: 'float-toggle', floatId: win.id, mode: 'minimize' })}>▁</button>
            <button type="button" className="awe-icon-btn" title={win.maximized ? 'Restore' : 'Fill screen'} onClick={() => dispatch({ type: 'float-toggle', floatId: win.id, mode: 'maximize' })}>{win.maximized ? '❐' : '□'}</button>
            <button type="button" className="awe-icon-btn is-danger" title="Close window" onClick={() => win.tabs.slice().forEach(api.closePanel)}>✕</button>
          </div>
        </header>

        {!win.collapsed && (
          <div className="awe-float-content">
            {win.tabs.map((pid, i) => {
              const panel = state.panels[pid];
              return panel ? <PanelBody key={pid} panel={panel} isActive={i === win.active} /> : null;
            })}
          </div>
        )}

        {!win.collapsed && !win.maximized && RESIZE_DIRS.map((dir) => (
          <span
            key={dir}
            className={`awe-handle awe-handle-${dir}`}
            style={{ cursor: RESIZE_CURSOR[dir] }}
            onPointerDown={startResize(dir)}
            data-dir={dir}
          />
        ))}
      </section>
    </>
  );
}
