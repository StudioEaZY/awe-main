import { leaf, split, uid } from '../toolkit/tree.js';
import { panelTitle, getPanelDef } from '../toolkit/PanelRegistry.js';

/* A tiny declarative shorthand so presets read like layouts, not like JSON dumps. */
export const tabs = (types, active) => ({ tabs: types, active: active || 0 });
export const row = (children, sizes) => ({ dir: 'row', children, sizes });
export const col = (children, sizes) => ({ dir: 'col', children, sizes });

export function buildWorkspace(spec, floatSpecs) {
  const panels = {};
  const make = (node) => {
    if (node.tabs) {
      const ids = node.tabs.map((type) => {
        const id = uid(`p-${type}`);
        panels[id] = { id, type, title: panelTitle(type) };
        return id;
      });
      return leaf(ids, node.active);
    }
    return split(node.dir, node.children.map(make), node.sizes);
  };
  const root = make(spec);

  const floats = (floatSpecs || []).map((f, i) => {
    const ids = f.tabs.map((type) => {
      const id = uid(`p-${type}`);
      panels[id] = { id, type, title: panelTitle(type) };
      return id;
    });
    const def = getPanelDef(f.tabs[0]) || { defaultFloatSize: { w: 420, h: 300 } };
    return {
      id: uid('float'),
      tabs: ids,
      active: 0,
      x: f.x, y: f.y,
      w: f.w || def.defaultFloatSize.w,
      h: f.h || def.defaultFloatSize.h,
      z: 21 + i,
      collapsed: false, maximized: false, minimized: false, prev: null,
    };
  });

  return {
    version: 2,
    root,
    panels,
    floats,
    zTop: 21 + floats.length,
    focus: null,
    activeSurface: root.id,
  };
}

export const PRESETS = [
  {
    id: 'docking',
    name: 'Docking demo',
    blurb: 'Start here — every surface shape the engine has to handle at once',
    build: () => buildWorkspace(
      col([
        row([
          col([tabs(['outliner']), tabs(['assets'])], [0.52, 0.48]),
          col([tabs(['viewport']), tabs(['timeline'])], [0.72, 0.28]),
          tabs(['docs', 'tour'], 0),
        ], [0.18, 0.52, 0.3]),
        tabs(['terminal']),
      ], [0.74, 0.26]),
    ),
  },
  {
    id: 'code',
    name: 'Code',
    blurb: 'Explorer, editor, terminal — the familiar three-pane shape',
    build: () => buildWorkspace(
      row([
        tabs(['outliner']),
        col([tabs(['code', 'docs'], 0), tabs(['terminal'])], [0.68, 0.32]),
        tabs(['inspector']),
      ], [0.2, 0.58, 0.22]),
    ),
  },
  {
    id: 'sculpt',
    name: '3D sculpting',
    blurb: 'Quad viewport with a floating tool palette',
    build: () => buildWorkspace(
      row([
        tabs(['outliner', 'assets'], 0),
        col([
          row([tabs(['viewport']), tabs(['viewport'])], [0.5, 0.5]),
          row([tabs(['viewport']), tabs(['viewport'])], [0.5, 0.5]),
        ], [0.5, 0.5]),
      ], [0.18, 0.82]),
      [{ tabs: ['inspector'], x: 300, y: 220, w: 300, h: 380 }],
    ),
  },
  {
    id: 'audio',
    name: 'Audio production',
    blurb: 'Wide transport under a tall rack — tests min-size clamping',
    build: () => buildWorkspace(
      col([
        row([tabs(['assets']), tabs(['viewport']), tabs(['inspector'])], [0.24, 0.5, 0.26]),
        tabs(['timeline']),
        tabs(['terminal']),
      ], [0.52, 0.24, 0.24]),
    ),
  },
  {
    id: 'blank',
    name: 'Blank',
    blurb: 'One empty zone — build a layout from nothing',
    build: () => buildWorkspace(tabs([])),
  },
];
