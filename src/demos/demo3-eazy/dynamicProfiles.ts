import {
  createModifierBarProfile,
  createSelectionContextProfile,
  createToolCompanionProfile,
  globalDynamicProfileRegistry,
} from '../../../packages/awe-core/src/registries/DynamicContentEngine';

export interface DynamicActionItem {
  readonly id: string;
  readonly label: string;
  readonly activeWhenSignal?: { readonly key: string; readonly equals: unknown };
  readonly logMsg: string;
}

export interface DynamicCompanionPayload {
  readonly heading: string;
  readonly actions: readonly DynamicActionItem[];
}

export function registerDemoDynamicProfiles(): () => void {
  const unsubs: Array<() => void> = [];

  // 1. Sub-Tool Companion: empty by default, populates based on active Photoshop tool
  unsubs.push(
    globalDynamicProfileRegistry.register<DynamicCompanionPayload>(
      createToolCompanionProfile<DynamicCompanionPayload>({
        id: 'demo.subtool-companion',
        label: 'Sub-Tool Companion (Tools -> Sub-Tools)',
        description: 'Empty by default; shows sub-tools & tool options matching Graphic Tools.',
        toolSignal: 'activeTool',
        tools: {
          selectGroup: {
            heading: 'Selection Sub-Tools',
            actions: [
              { id: 'select', label: 'Marquee', activeWhenSignal: { key: 'activeSubTool', equals: 'select' }, logMsg: 'Activated Rectangular Marquee' },
              { id: 'lasso', label: 'Lasso', activeWhenSignal: { key: 'activeSubTool', equals: 'lasso' }, logMsg: 'Activated Lasso Tool' },
              { id: 'magic', label: 'Magic Wand', activeWhenSignal: { key: 'activeSubTool', equals: 'magic' }, logMsg: 'Activated Magic Wand' },
            ],
          },
          select: {
            heading: 'Selection Sub-Tools',
            actions: [
              { id: 'select', label: 'Marquee', logMsg: 'Activated Rectangular Marquee' },
              { id: 'lasso', label: 'Lasso', logMsg: 'Activated Lasso Tool' },
              { id: 'magic', label: 'Magic Wand', logMsg: 'Activated Magic Wand' },
            ],
          },
          lasso: {
            heading: 'Selection Sub-Tools',
            actions: [
              { id: 'select', label: 'Marquee', logMsg: 'Activated Rectangular Marquee' },
              { id: 'lasso', label: 'Lasso', logMsg: 'Activated Lasso Tool' },
              { id: 'magic', label: 'Magic Wand', logMsg: 'Activated Magic Wand' },
            ],
          },
          magic: {
            heading: 'Selection Sub-Tools',
            actions: [
              { id: 'select', label: 'Marquee', logMsg: 'Activated Rectangular Marquee' },
              { id: 'lasso', label: 'Lasso', logMsg: 'Activated Lasso Tool' },
              { id: 'magic', label: 'Magic Wand', logMsg: 'Activated Magic Wand' },
            ],
          },
          brushGroup: {
            heading: 'Brush Options',
            actions: [
              { id: 'brush', label: 'Soft Brush', logMsg: 'Soft Round Brush' },
              { id: 'pencil', label: 'Hard Pencil', logMsg: 'Hard Pixel Pencil' },
              { id: 'smooth', label: 'Smoothing 40%', logMsg: 'Toggled Stroke Smoothing' },
            ],
          },
          shapes: {
            heading: 'Shape Primitives',
            actions: [
              { id: 'rect', label: 'Rectangle', logMsg: 'Shape -> Rectangle' },
              { id: 'circle', label: 'Ellipse', logMsg: 'Shape -> Ellipse' },
              { id: 'triangle', label: 'Triangle', logMsg: 'Shape -> Triangle' },
            ],
          },
          move: {
            heading: 'Move Options',
            actions: [
              { id: 'auto-select', label: 'Auto-Select', logMsg: 'Toggled Auto-Select Layer' },
              { id: 'show-bounds', label: 'Transform Box', logMsg: 'Toggled Transform Controls' },
              { id: 'snap', label: 'Snap Guides', logMsg: 'Toggled Smart Snap Guides' },
            ],
          },
        },
        fallback: null,
      })
    )
  );

  // 2. Modifier-Key Align Bar: switches live when Ctrl or Shift is held
  unsubs.push(
    globalDynamicProfileRegistry.register<DynamicCompanionPayload>(
      createModifierBarProfile<DynamicCompanionPayload>({
        id: 'demo.modifier-align-bar',
        label: 'Modifier-Key Align Bar (Ctrl / Shift)',
        description: 'Switches alignment actions dynamically when Ctrl or Shift is held.',
        base: {
          heading: 'Align (Hold Ctrl / Shift)',
          actions: [
            { id: 'align-left', label: 'Align Left', logMsg: 'Aligned Left' },
            { id: 'align-center', label: 'Align Center', logMsg: 'Aligned Center' },
            { id: 'align-right', label: 'Align Right', logMsg: 'Aligned Right' },
          ],
        },
        modifiers: [
          {
            id: 'ctrl-distribute',
            label: 'Ctrl Held',
            when: { signal: 'modifier.ctrl', equals: true },
            payload: {
              heading: 'Distribute & Match [Ctrl]',
              actions: [
                { id: 'dist-h', label: 'Distribute H', logMsg: 'Distributed Horizontally' },
                { id: 'dist-v', label: 'Distribute V', logMsg: 'Distributed Vertically' },
                { id: 'match-w', label: 'Match Width', logMsg: 'Matched Selection Width' },
                { id: 'snap-grid', label: 'Snap to Grid', logMsg: 'Snapped Selection to Grid' },
              ],
            },
          },
          {
            id: 'shift-transform',
            label: 'Shift Held',
            when: { signal: 'modifier.shift', equals: true },
            payload: {
              heading: 'Transform [Shift]',
              actions: [
                { id: 'flip-h', label: 'Flip H', logMsg: 'Flipped Horizontally' },
                { id: 'flip-v', label: 'Flip V', logMsg: 'Flipped Vertically' },
                { id: 'rot-90', label: 'Rotate 90°', logMsg: 'Rotated 90 Degrees' },
              ],
            },
          },
        ],
      })
    )
  );

  // 3. Selection Context Strip: empty until canvas item selected
  unsubs.push(
    globalDynamicProfileRegistry.register<DynamicCompanionPayload>(
      createSelectionContextProfile<DynamicCompanionPayload>({
        id: 'demo.selection-context-strip',
        label: 'Selection Context Strip',
        description: 'Reacts to the selected canvas element type (empty when deselected).',
        selectionSignal: 'selectionType',
        types: {
          rectangle: {
            heading: 'Rectangle Properties',
            actions: [
              { id: 'radius', label: 'Corner Radius', logMsg: 'Adjusted Corner Radius' },
              { id: 'stroke', label: 'Stroke Weight', logMsg: 'Adjusted Stroke Weight' },
              { id: 'fill', label: 'Fill Tint', logMsg: 'Adjusted Fill Tint' },
            ],
          },
          circle: {
            heading: 'Ellipse Properties',
            actions: [
              { id: 'aspect', label: 'Lock 1:1', logMsg: 'Locked 1:1 Aspect' },
              { id: 'arc', label: 'Sweep Arc', logMsg: 'Adjusted Arc Sweep' },
            ],
          },
          text: {
            heading: 'Typography Strip',
            actions: [
              { id: 'bold', label: 'Bold', logMsg: 'Toggled Bold' },
              { id: 'italic', label: 'Italic', logMsg: 'Toggled Italic' },
              { id: 'tracking', label: 'Tracking', logMsg: 'Adjusted Letter Spacing' },
            ],
          },
        },
        fallback: null,
      })
    )
  );

  return () => {
    for (const unsub of unsubs) unsub();
  };
}
