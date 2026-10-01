/**
 * Engine-wide constants.
 * Kept in one place so host apps can re-tune the feel without hunting through modules.
 */

export const GUTTER = 6;              // px width of a splitter between two nodes
export const MIN_LEAF_PX = 140;       // smallest a tiled leaf may be squeezed to
export const MIN_FLOAT_W = 260;
export const MIN_FLOAT_H = 140;
export const TITLEBAR_H = 30;         // floating window header height (also collapse height)
export const EDGE_DOCK_PX = 26;       // proximity band along the workspace edge
export const CENTER_RATIO = 0.19;     // half-size of the "tab me" square, as a fraction of the leaf
export const COMPASS_R = 74;          // radius of the localized compass hit area
export const COMPASS_BTN = 34;        // compass button size in px
export const DRAG_THRESHOLD = 4;      // px before a pointerdown becomes a drag
export const OFFSCREEN_MARGIN = 48;   // how much of a float must stay inside the viewport

/** All eight resize directions of a floating viewport. */
export const RESIZE_DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

/** CSS cursor for each direction — desktop-grade affordances. */
export const RESIZE_CURSOR = {
  n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize',
  ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize',
};

export const ZONES = ['center', 'left', 'right', 'top', 'bottom'];
