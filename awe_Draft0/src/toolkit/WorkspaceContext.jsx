import React, { createContext, useContext, useReducer, useRef, useState, useMemo, useCallback, useEffect } from 'react';
import { workspaceReducer, emptyWorkspace, locatePanel } from './reducer.js';
import { spatialTracker } from './SpatialTracker.js';
import { resolveDrop } from './dropMath.js';
import { zoneMap } from './zoning.js';
import { telemetryBus } from './bus.js';
import { DRAG_THRESHOLD } from './constants.js';

/**
 * Two contexts on purpose.
 *
 * WorkspaceCtx changes when the layout changes — a handful of times per session.
 * DragCtx changes while a drag is in flight, a few times per drag. Splitting them
 * means resolving a new drop target re-renders the overlay, not every panel.
 */
const WorkspaceCtx = createContext(null);
const DragCtx = createContext(null);

export function useWorkspace() { return useContext(WorkspaceCtx); }
export function useDragState() { return useContext(DragCtx); }

function dropKey(d) {
  if (!d) return 'none';
  return [d.kind, d.leafId || d.floatId || d.edge || '', d.zone || ''].join(':');
}

export function WorkspaceProvider({ initial, children }) {
  const [state, dispatch] = useReducer(workspaceReducer, initial || emptyWorkspace());
  const [drag, setDrag] = useState(null);          // { panelId, title, drop }
  const rootRef = useRef(null);
  const session = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const zones = useMemo(() => zoneMap(state.root), [state.root]);

  /* ------------------------------------------------------- drag controller */

  const endDrag = useCallback((commit, ev) => {
    const s = session.current;
    if (!s) return;
    window.removeEventListener('pointermove', s.onMove);
    window.removeEventListener('pointerup', s.onUp);
    window.removeEventListener('pointercancel', s.onCancel);
    window.removeEventListener('keydown', s.onKey);
    document.body.classList.remove('awe-dragging');
    session.current = null;
    telemetryBus.emit(null);

    if (commit && s.started && s.drop) {
      const d = s.drop;
      const dest =
        d.kind === 'leaf' ? { kind: 'leaf', leafId: d.leafId, zone: d.zone }
        : d.kind === 'edge' ? { kind: 'edge', edge: d.edge }
        : d.kind === 'float-tab' ? { kind: 'float-tab', floatId: d.floatId }
        : { kind: 'float', x: ev ? ev.clientX : d.x, y: ev ? ev.clientY : d.y, grabX: s.grabX };
      dispatch({ type: 'move-panel', panelId: s.panelId, dest });
    }
    setDrag(null);
  }, []);

  const beginDrag = useCallback((ev, opts) => {
    if (session.current || ev.button === 2) return;
    const startX = ev.clientX;
    const startY = ev.clientY;

    const s = {
      panelId: opts.panelId,
      title: opts.title,
      grabX: opts.grabX == null ? 60 : opts.grabX,
      started: false,
      drop: null,
      key: 'none',
    };

    s.onMove = (e) => {
      const x = e.clientX;
      const y = e.clientY;
      if (!s.started) {
        if (Math.hypot(x - startX, y - startY) < DRAG_THRESHOLD) return;
        s.started = true;
        spatialTracker.refresh();                 // measure once, then read numbers
        document.body.classList.add('awe-dragging');
        setDrag({ panelId: s.panelId, title: s.title, drop: null, pointer: { x, y } });
      }
      const rootRect = rootRef.current ? rootRef.current.getBoundingClientRect() : null;
      const drop = resolveDrop(spatialTracker, rootRect, x, y);
      s.drop = drop;
      telemetryBus.emit({ x, y, drop, panelId: s.panelId });
      const k = dropKey(drop);
      if (k !== s.key) {
        s.key = k;
        setDrag((prev) => (prev ? { ...prev, drop } : prev));
      }
      const proxy = document.getElementById('awe-drag-proxy');
      if (proxy) proxy.style.transform = `translate3d(${x + 14}px, ${y + 12}px, 0)`;
    };
    s.onUp = (e) => endDrag(true, e);
    s.onCancel = () => endDrag(false);
    s.onKey = (e) => { if (e.key === 'Escape') endDrag(false); };

    session.current = s;
    window.addEventListener('pointermove', s.onMove);
    window.addEventListener('pointerup', s.onUp);
    window.addEventListener('pointercancel', s.onCancel);
    window.addEventListener('keydown', s.onKey);
  }, [endDrag]);

  useEffect(() => () => { if (session.current) endDrag(false); }, [endDrag]);

  /* ------------------------------------------------------------------ api */

  const api = useMemo(() => ({
    createPanel: (panelType, dest) => dispatch({ type: 'create-panel', panelType, dest }),
    closePanel: (panelId) => dispatch({ type: 'close-panel', panelId }),
    focusPanel: (panelId) => dispatch({ type: 'focus', panelId }),
    activateTab: (surfaceId, index) => dispatch({ type: 'activate-tab', surfaceId, index }),
    splitWith: (leafId, panelType, zone) => dispatch({ type: 'create-panel', panelType, dest: { kind: 'leaf', leafId, zone } }),
    tearOff: (panelId, rect) => dispatch({ type: 'move-panel', panelId, dest: { kind: 'float', x: rect.x, y: rect.y, w: rect.w, h: rect.h, grabX: 0 } }),
    movePanelTo: (panelId, leafId, zone) => dispatch({ type: 'move-panel', panelId, dest: { kind: 'leaf', leafId, zone: zone || 'center' } }),
    dockFloat: (floatId, edge) => dispatch({ type: 'dock-float', floatId, edge }),
    load: (next) => dispatch({ type: 'load', state: next }),
    reset: () => dispatch({ type: 'reset' }),
    where: (panelId) => locatePanel(stateRef.current, panelId),
    snapshot: () => stateRef.current,
  }), []);

  const wsValue = useMemo(() => ({ state, dispatch, api, zones, rootRef }), [state, api, zones]);
  const dragValue = useMemo(() => ({ drag, beginDrag }), [drag, beginDrag]);

  return (
    <WorkspaceCtx.Provider value={wsValue}>
      <DragCtx.Provider value={dragValue}>{children}</DragCtx.Provider>
    </WorkspaceCtx.Provider>
  );
}
