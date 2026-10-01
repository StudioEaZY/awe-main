/**
 * Workspace reducer.
 *
 * One rule keeps this tractable: a panel exists in exactly one place — a leaf's
 * tab list, or a floating viewport's tab list. Every move is therefore
 * `detach` then `attach`, never a special-cased transition matrix.
 */

import { leaf, clone, findNode, allLeaves, insertPanel, removePanel, dockToEdge, resizeSplit, equalize, uid } from './tree.js';
import { getPanelDef } from './PanelRegistry.js';
import { MIN_FLOAT_W, MIN_FLOAT_H, OFFSCREEN_MARGIN } from './constants.js';

export function emptyWorkspace() {
  const l = leaf([]);
  return {
    version: 2,
    root: l,
    panels: {},
    floats: [],
    zTop: 20,
    focus: null,
    activeSurface: l.id,
  };
}

/* ------------------------------------------------------------------ helpers */

export function locatePanel(state, panelId) {
  const host = allLeaves(state.root).find((l) => l.tabs.includes(panelId));
  if (host) return { kind: 'dock', leafId: host.id, index: host.tabs.indexOf(panelId) };
  const f = state.floats.find((w) => w.tabs.includes(panelId));
  if (f) return { kind: 'float', floatId: f.id, index: f.tabs.indexOf(panelId) };
  return null;
}

function detach(draft, panelId) {
  const at = locatePanel(draft, panelId);
  if (!at) return null;
  if (at.kind === 'dock') {
    draft.root = removePanel(draft.root, panelId) || leaf([]);
  } else {
    const f = draft.floats.find((w) => w.id === at.floatId);
    f.tabs.splice(at.index, 1);
    f.active = Math.max(0, Math.min(f.active, f.tabs.length - 1));
    if (f.tabs.length === 0) draft.floats = draft.floats.filter((w) => w.id !== f.id);
  }
  return at;
}

function clampFloat(r) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const w = Math.max(MIN_FLOAT_W, Math.min(r.w, vw));
  const h = Math.max(MIN_FLOAT_H, Math.min(r.h, vh));
  return {
    ...r,
    w,
    h,
    // A window may hang off an edge, but never far enough to lose its header.
    x: Math.max(OFFSCREEN_MARGIN - w, Math.min(r.x, vw - OFFSCREEN_MARGIN)),
    y: Math.max(0, Math.min(r.y, vh - 34)),
  };
}

function makeFloat(draft, tabs, rect) {
  draft.zTop += 1;
  const f = clampFloat({
    id: uid('float'), tabs, active: 0, z: draft.zTop,
    collapsed: false, maximized: false, minimized: false, prev: null,
    ...rect,
  });
  draft.floats.push(f);
  return f;
}

function firstLeafId(draft) {
  const ls = allLeaves(draft.root);
  const active = ls.find((l) => l.id === draft.activeSurface);
  return (active || ls[0]).id;
}

/* ------------------------------------------------------------------ reducer */

export function workspaceReducer(state, action) {
  const draft = clone(state);
  draft.panels = { ...state.panels };
  draft.floats = state.floats.map((f) => ({ ...f, tabs: f.tabs.slice() }));

  switch (action.type) {
    /* ---------------------------------------------------------- lifecycle */
    case 'create-panel': {
      const def = getPanelDef(action.panelType);
      if (!def) return state;
      if (def.singleton) {
        const existing = Object.values(draft.panels).find((p) => p.type === action.panelType);
        if (existing) return workspaceReducer(state, { type: 'focus', panelId: existing.id });
      }
      const id = uid(`p-${action.panelType}`);
      draft.panels[id] = { id, type: action.panelType, title: action.title || def.title };
      const dest = action.dest || { kind: 'leaf', leafId: firstLeafId(draft), zone: 'center' };
      if (dest.kind === 'float') {
        const size = def.defaultFloatSize;
        makeFloat(draft, [id], {
          x: dest.x != null ? dest.x : 180 + (draft.floats.length * 26) % 220,
          y: dest.y != null ? dest.y : 140 + (draft.floats.length * 22) % 180,
          w: size.w, h: size.h,
        });
      } else {
        draft.root = insertPanel(draft.root, dest.leafId, id, dest.zone || 'center', dest.index);
      }
      draft.focus = id;
      return draft;
    }

    case 'close-panel': {
      detach(draft, action.panelId);
      delete draft.panels[action.panelId];
      if (draft.focus === action.panelId) draft.focus = null;
      return draft;
    }

    /* --------------------------------------------------------------- move */
    case 'move-panel': {
      const { panelId, dest } = action;
      const from = locatePanel(draft, panelId);
      if (!from) return state;

      // No-op guard: a lone panel cannot split the leaf it already owns.
      if (from.kind === 'dock' && dest.kind === 'leaf' && dest.leafId === from.leafId) {
        const host = findNode(draft.root, from.leafId);
        if (host && (host.tabs.length === 1 || dest.zone === 'center')) {
          if (dest.zone === 'center' && host.tabs.length > 1 && dest.index != null) {
            host.tabs.splice(from.index, 1);
            const at = Math.max(0, Math.min(dest.index > from.index ? dest.index - 1 : dest.index, host.tabs.length));
            host.tabs.splice(at, 0, panelId);
            host.active = at;
            return draft;
          }
          return state;
        }
      }

      detach(draft, panelId);

      if (dest.kind === 'float') {
        const def = getPanelDef(draft.panels[panelId].type) || { defaultFloatSize: { w: 420, h: 300 } };
        makeFloat(draft, [panelId], {
          x: dest.x - (dest.grabX || 60),
          y: dest.y - 14,
          w: dest.w || def.defaultFloatSize.w,
          h: dest.h || def.defaultFloatSize.h,
        });
      } else if (dest.kind === 'float-tab') {
        const f = draft.floats.find((w) => w.id === dest.floatId);
        if (!f) return state;
        const at = dest.index == null ? f.tabs.length : dest.index;
        f.tabs.splice(at, 0, panelId);
        f.active = at;
        draft.zTop += 1;
        f.z = draft.zTop;
      } else if (dest.kind === 'edge') {
        draft.root = dockToEdge(draft.root, panelId, dest.edge);
      } else {
        const target = findNode(draft.root, dest.leafId);
        if (target) {
          draft.root = insertPanel(draft.root, dest.leafId, panelId, dest.zone, dest.index);
        } else {
          // The source leaf vanished when we detached; fall back to a root dock.
          draft.root = dockToEdge(draft.root, panelId, dest.zone === 'center' ? 'right' : dest.zone);
        }
      }
      draft.focus = panelId;
      return draft;
    }

    /* ---------------------------------------------------------- selection */
    case 'activate-tab': {
      const node = findNode(draft.root, action.surfaceId);
      if (node && node.type === 'leaf') {
        node.active = action.index;
        draft.activeSurface = node.id;
        draft.focus = node.tabs[action.index];
        return draft;
      }
      const f = draft.floats.find((w) => w.id === action.surfaceId);
      if (f) {
        f.active = action.index;
        draft.zTop += 1;
        f.z = draft.zTop;
        draft.activeSurface = f.id;
        draft.focus = f.tabs[action.index];
      }
      return draft;
    }

    case 'focus': {
      const at = locatePanel(draft, action.panelId);
      if (!at) return state;
      draft.focus = action.panelId;
      if (at.kind === 'dock') {
        findNode(draft.root, at.leafId).active = at.index;
        draft.activeSurface = at.leafId;
      } else {
        const f = draft.floats.find((w) => w.id === at.floatId);
        f.active = at.index;
        f.minimized = false;
        draft.zTop += 1;
        f.z = draft.zTop;
        draft.activeSurface = f.id;
      }
      return draft;
    }

    /* ------------------------------------------------------------- tiling */
    case 'resize-split':
      draft.root = resizeSplit(draft.root, action.nodeId, action.index, action.delta, action.min);
      return draft;

    case 'equalize':
      draft.root = equalize(draft.root, action.nodeId);
      return draft;

    /* ------------------------------------------------------------ floats */
    case 'float-rect': {
      const f = draft.floats.find((w) => w.id === action.floatId);
      if (!f) return state;
      Object.assign(f, clampFloat({ ...f, ...action.rect }));
      return draft;
    }

    case 'float-raise': {
      const f = draft.floats.find((w) => w.id === action.floatId);
      if (!f || f.z === draft.zTop) return state;
      draft.zTop += 1;
      f.z = draft.zTop;
      draft.activeSurface = f.id;
      return draft;
    }

    case 'float-toggle': {
      const f = draft.floats.find((w) => w.id === action.floatId);
      if (!f) return state;
      if (action.mode === 'collapse') f.collapsed = !f.collapsed;
      if (action.mode === 'minimize') f.minimized = !f.minimized;
      if (action.mode === 'maximize') {
        if (f.maximized) {
          Object.assign(f, f.prev || {});
          f.maximized = false;
        } else {
          f.prev = { x: f.x, y: f.y, w: f.w, h: f.h };
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          Object.assign(f, { x: 8, y: 8, w: vw - 16, h: vh - 16, maximized: true, collapsed: false });
        }
      }
      return draft;
    }

    case 'dock-float': {
      // Re-dock every tab of a floating viewport back into the tiles, keeping
      // them grouped: the first tab lands, the rest join whatever leaf it made.
      const f = draft.floats.find((w) => w.id === action.floatId);
      if (!f) return state;
      const tabs = f.tabs.slice();
      draft.floats = draft.floats.filter((w) => w.id !== f.id);
      if (action.edge) {
        draft.root = dockToEdge(draft.root, tabs[0], action.edge);
      } else {
        draft.root = insertPanel(draft.root, action.leafId || firstLeafId(draft), tabs[0], action.zone || 'center');
      }
      tabs.slice(1).forEach((pid) => {
        const home = allLeaves(draft.root).find((l) => l.tabs.includes(tabs[0]));
        draft.root = insertPanel(draft.root, home.id, pid, 'center');
      });
      draft.focus = tabs[0];
      return draft;
    }

    /* ---------------------------------------------------------- workspace */
    case 'load':
      return { ...emptyWorkspace(), ...action.state };

    case 'reset':
      return emptyWorkspace();

    default:
      return state;
  }
}
