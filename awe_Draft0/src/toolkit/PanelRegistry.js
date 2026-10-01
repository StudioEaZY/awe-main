/**
 * PanelRegistry
 * -------------
 * The single table of panel *types*. Sidebars, inspectors, toolbars and floating
 * palettes are all registered here, so each one inherits docking, tear-off,
 * persistence and window state for free. Nothing in the engine special-cases a
 * "sidebar" — there is no such thing, only a panel that happens to be docked left.
 *
 * A registration is:
 *   { type, title, glyph, render, minW, minH, singleton, defaultFloatSize }
 */

const registry = new Map();

export function registerPanel(def) {
  if (!def || !def.type) throw new Error('registerPanel: a type is required');
  registry.set(def.type, {
    minW: 180,
    minH: 120,
    singleton: false,
    glyph: '▣',
    defaultFloatSize: { w: 420, h: 300 },
    ...def,
  });
  return def.type;
}

export function getPanelDef(type) {
  return registry.get(type) || null;
}

export function listPanelDefs() {
  return Array.from(registry.values());
}

export function panelTitle(type) {
  const d = registry.get(type);
  return d ? d.title : type;
}

export function clearRegistry() {
  registry.clear();
}
