/**
 * Serialization
 * -------------
 * The whole workspace is already plain JSON: the tree, split weights, tab order,
 * float rects, z-order, collapsed flags. Nothing in state is a class instance or a
 * DOM reference, so save/restore is a stringify away — which is also what makes
 * preset profiles and cloud-synced layouts cheap.
 */

const KEY = 'awe.workspace.v2';
const SLOTS = 'awe.slots.v2';

export function serialize(state) {
  return JSON.stringify(
    {
      version: 2,
      savedAt: new Date().toISOString(),
      root: state.root,
      panels: state.panels,
      floats: state.floats,
      zTop: state.zTop,
      focus: state.focus,
      activeSurface: state.activeSurface,
    },
    null,
    2,
  );
}

export function deserialize(text) {
  const data = typeof text === 'string' ? JSON.parse(text) : text;
  if (!data || !data.root || !data.panels) throw new Error('Not a workspace file — expected root and panels.');
  return {
    version: 2,
    root: data.root,
    panels: data.panels,
    floats: data.floats || [],
    zTop: data.zTop || 20,
    focus: data.focus || null,
    activeSurface: data.activeSurface || data.root.id,
  };
}

/* localStorage is per-viewer and may be unavailable; never let it break a render. */

export function saveLocal(state, key) {
  try {
    localStorage.setItem(key || KEY, serialize(state));
    return true;
  } catch (e) {
    return false;
  }
}

export function loadLocal(key) {
  try {
    const raw = localStorage.getItem(key || KEY);
    return raw ? deserialize(raw) : null;
  } catch (e) {
    return null;
  }
}

export function clearLocal(key) {
  try { localStorage.removeItem(key || KEY); } catch (e) { /* ignore */ }
}

export function listSlots() {
  try { return JSON.parse(localStorage.getItem(SLOTS) || '{}'); } catch (e) { return {}; }
}

export function saveSlot(name, state) {
  try {
    const all = listSlots();
    all[name] = JSON.parse(serialize(state));
    localStorage.setItem(SLOTS, JSON.stringify(all));
    return true;
  } catch (e) { return false; }
}

export function deleteSlot(name) {
  try {
    const all = listSlots();
    delete all[name];
    localStorage.setItem(SLOTS, JSON.stringify(all));
  } catch (e) { /* ignore */ }
}
