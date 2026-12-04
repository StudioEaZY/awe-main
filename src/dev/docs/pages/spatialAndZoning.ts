import { DocPage } from '../types';

export const SPATIAL_AND_ZONING_PAGES: DocPage[] = [
  {
    id: 'docking-engine',
    slug: 'docking-engine',
    title: 'The Unified Zoning & Docking System',
    category: 'Spatial & Zoning',
    description: '1-Core + 5-Extended zoning architecture, spatial drop locators, and Zig-style explicit flow.',
    content: `
# Unified Zoning & Docking System

AWE implements a strict **1-in-Core + 5-in-Extended** zoning model separating baremetal spatial primitives from extended developer workflows.

## 1. The 6 Zoning Architectures

### Baremetal Core (1 Main Engine Primitive)
- **\`EaZYZoning\`** (\`/src/toolkit/zoning/EaZYZoning.tsx\`): Engine default addressable node-based layout rooted in an App Frame or container, with inward docking active on Core panel bodies.

### Toolkit Extended Operational Engines (2 Production Engines)
1. **\`ClassicIdeZoning\`** (\`/src/toolkit-extended/zoning/ClassicIdeZoning.tsx\`): Deterministic 4-zone peripheral layout (Left/Right sidebars, Bottom panel rack, Center Deck) with splitter math.
2. **\`TabbedStackZoning\`** (\`/src/toolkit-extended/zoning/TabbedStackZoning.tsx\`): Tab-first spatial layout where docked panels stack into responsive tab groups with auto-strip management.

### Toolkit Extended Recipe Templates (3 Customizable Boilerplates)
3. **\`QuadrantZoningTemplate\`** (\`/src/toolkit-extended/zoning/templates/QuadrantZoningTemplate.tsx\`): 2x2 grid split layout with 4-corner drop targets (NW, NE, SW, SE). Ideal for CAD / 3D quad-viewports.
4. **\`HorizontalStripZoningTemplate\`** (\`/src/toolkit-extended/zoning/templates/HorizontalStripZoningTemplate.tsx\`): Multi-tier horizontal strip model with top stage and stacked horizontal lanes. Ideal for DAWs and video timelines.
5. **\`FloatingCanvasZoningTemplate\`** (\`/src/toolkit-extended/zoning/templates/FloatingCanvasZoningTemplate.tsx\`): Spatial unconstrained canvas layout with perimeter magnetic docking pins and snap guides. Ideal for node graphs and whiteboards.

## 2. Central Zoning Registry

All 6 zoning architectures are registered in \`globalZoningRegistry\` (\`/src/toolkit-extended/zoning/ZoningRegistry.ts\`), allowing dynamic switching, inspection in the Dev Hub (\`Alt+Shift+M\`), and third-party extension registration.

## 3. Zero-Tax Engine Inversion, SeamGrid Spatial Profiles & Pluggable Visualizers

- **Tree-Shakeable \`LayoutEngineAdapter\`**: Core UI shells (\`useWorkspaceState\`, \`PanelWrapper\`, \`FloatingWindow\`, \`AppFrame\`) never import SeamGrid at runtime (enforced by Check 7). Inject \`createSeamLayoutEngine\` or swap in a standalone engine like \`createClassicIdeLayoutEngine\` (\`src/toolkit-extended/engines/classicIdeEngine.tsx\`) with zero SeamGrid bundle tax.
- **5 SeamGrid Spatial Profiles + Composable Rules (\`seamProfiles.ts\` / \`seamRules.ts\`)**: Simulate \`SeamGrid Mosaic\` (default), \`Split Tree + Compass\`, \`Strict Guillotine (FlexLayout)\`, \`Alternating H/V BSP\`, and \`Static 2x2 Grid\` via pure \`SeamZoneRule[]\` predicates (\`omit\` / \`flag\` / \`allow\`), plus per-panel rules on \`panel.state.seamRules\`.
- **Non-Guillotine 2D Track-Grid (\`SeamGridRenderer\`)**: Role-aware topology (5-zone OS-adaptive \`app-frame\`/\`core\` vs. 4-zone \`standard\`/\`window\`), symmetric flex-vs-flex interior seams on both sides of dividers, default protected panel subheaders (\`awe.rule.protect-panel-subheader\`) for identical 4-side Core body docking, 7-step & pinwheel hole collapse, Divider Pushing (\`minSize\` cascade across fixed subheaders), and Single-JSON \`v2\` serialization.
- **Explicit Grip-Handle Docking & Policy (\`SeamDropPolicy\`)**: Titlebar drags move floating windows without activating drop visualizers; docking activates only from \`PanelHandle\`. Dropping in open space respects \`emptySpaceBehavior\` (\`'auto-float'\` vs. \`'cancel-to-origin'\`), while Floating SeamClusters auto-dissolve on extraction.
- **Decoupled View Lifetime (\`PersistentViewHost\`)**: Views mount once per \`viewId\` in \`geometry-overlay\` (default, zero DOM reparenting) or \`portal-pool\` mode with deferred settled resize notifications.
- **Classic IDE Top/Side/Bottom Rails (\`ClassicIdeZoning\`)**: Full 5-zone perimeter rails (\`top\`, \`left\`, \`right\`, \`bottom\`, \`center\`).
- **Contextual Handle / Header Tab Stacking**: Hovering any panel's \`PanelHeader\` tab strip or \`PanelHandle\` takes strict priority over split bands, hides other previews, auto-promotes single panels to tabs with permanent \`autoPromotedTabStrip\` auto-revert memory on float/close, and preserves open-space auto-floating.
- **Pluggable Interactive Visualizers (\`globalVisualizerRegistry\`) & Zero-Cost Viz Debug**: Visualizers are 100% decoupled from spatial profiles and engines and can define \`resolvePointerTarget\`. Production visualizers include \`SeamBandsVisualizer\` (default — viewport-clamped \`z-[890]\` helper pill), interactive \`CompassDockVisualizer\` (5-way rose + perimeter paddles), and \`FlexSplitVisualizer\` (30% edge projection + axis guide rails). Telemetry \`Recorder\` in **Viz Debug** (\`Alt+Shift+V\`) defaults to OFF (0 drag overhead), while **\`F8\`** pulls a one-shot Markdown snapshot on demand.
- **Desktop Mode vs. Touch Mode Parity**: Interaction is governed strictly by workspace mode rather than device pointer type.
- **Zero-Latency Drag Handoff**: Grip gestures hand off to docking drag with \`startImmediate = true\`, bypassing the secondary window deadzone gate for immediate 1-to-1 movement tracking.
    `
  },
  {
    id: 'resize-system',
    slug: 'resize-system',
    title: 'Multi-Pane Splitters & Divider Resizing',
    category: 'Spatial & Zoning',
    description: 'Mouse coordinate tracking, fluid columns, and boundary clamping.',
    content: `
# Resizing System & Dividers

Panels are separated by vertical and horizontal splitters. The central column acts as a fluid flex container that adjusts to neighboring fixed widths.

## Mouse Event Architecture

Resizing listeners bind to the global \`window\` object on \`mousedown\` to prevent cursor slip and drag disconnection:

\`\`\`typescript
const handleGlobalMouseMove = (e: MouseEvent) => {
  if (resizingZone === 'left') {
    setLeftWidth(Math.max(160, Math.min(600, e.clientX)));
  } else if (resizingZone === 'right') {
    setRightWidth(Math.max(160, Math.min(600, window.innerWidth - e.clientX)));
  } else if (resizingZone === 'bottom') {
    setBottomHeight(Math.max(100, Math.min(500, window.innerHeight - e.clientY)));
  }
};
\`\`\`
    `
  },
  {
    id: 'refined-docking',
    slug: 'refined-docking',
    title: 'Refined Docking & Nested Panels',
    category: 'Spatial & Zoning',
    description: 'Hierarchical nesting with AppFrame and parent-child panel relationships.',
    content: `
# Refined Docking & Nested Panels

The engine supports arbitrary nesting of panels inside designated parent containers using the \`parentId\` contract.

## App Frame Role (\`variant: 'app-frame'\`)
A structural shell that represents the desktop workspace or host OS window:
- Children declare \`parentId: 'app-root'\`.
- The App Frame mounts children into its inner docking layout.
- The outer shell delegates window dragging to Tauri/Electron via \`data-tauri-drag-region\`.

## Inner Edge Docking
Nested containers expose inner edge hitboxes (\`top\`, \`bottom\`, \`left\`, \`right\`, \`center\`), allowing floating panels to snap directly into nested child structures.
    `
  },
  {
    id: 'independent-popouts',
    slug: 'independent-popouts',
    title: 'Independent Window Popout & Cross-Window IPC (Tauri v2 / Web)',
    category: 'Spatial & Zoning',
    description: 'Standalone detached OS windows, 1-to-1 panel chrome, cross-window IPC channel, and Tauri v2 multi-window adapter.',
    content: `
# Independent Window Popout & Cross-Window IPC (Tauri v2 / Web)

A dedicated multi-window architecture allowing panels to be detached into standalone multi-monitor browser windows or native desktop OS windows while preserving authentic 1-to-1 panel chrome, tab strips, and bidirectional docking synchronization.

---

## 🏛️ In-Memory Engine vs. Cross-Window IPC Boundary

AWE runs as a synchronous, in-memory engine across the entire main window:

- **EventBus** (\`EventBus.ts\`): In-memory synchronous pub/sub (\`Set<Handler>\`).
- **Command Registry** (\`CommandRegistry.ts\`): In-memory canonical string lookup dictionary.
- **Panel Registry** (\`PanelRegistry.ts\`): In-memory \`Map<string, ComponentType>\`.
- **Spatial Tracker** (\`SpatialTracker.ts\`): DOM \`ResizeObserver\` & direct bounding client rect math.
- **Workspace Store** (\`useWorkspaceState.ts\`): Reactive state machine and layout reducers.
- **Popout Channel** (\`popoutChannel.ts\`): **The ONLY place in the layout engine using an IPC channel.**

All internal layout operations execute synchronously in local memory with zero serialization overhead. IPC is invoked exclusively when a panel leaves the main window DOM tree to live in a detached window.

---

## The 2-Tier Popout Architecture

1. **Baremetal Cross-Window IPC Channel (\`/src/toolkit/popoutChannel.ts\`)**:
   - Built on \`BroadcastChannel\` with automated \`localStorage\` storage-event fallback for cross-process compatibility.
   - Strictly typed discriminated union events (\`RETURN_PANEL\`, \`CLOSE_POPOUT\`, \`CROSS_DOCK_DRAG_START\`, \`CROSS_DOCK_DRAG_MOVE\`, \`CROSS_DOCK_DRAG_END\`, \`CROSS_DOCK_TARGET_HIGHLIGHT\`, \`POPOUT_RESTORE_ACK\`).
   - Pure TypeScript, zero React coupling, and explicit lifecycle management.

2. **1-to-1 Popout Panel Container (\`/src/toolkit-extended/popout/PopoutPanelContainer.tsx\`)**:
   - Reconstructs the exact top-down 5 baremetal primitives in the standalone window:
     - **PanelTitlebar**: Title, role badge, fullscreen toggle, Restore button, and Close.
     - **PanelHeader**: Authentic tab strip with active switching, add tab (\`+\`), and close tab (\`x\`).
     - **PanelSubheader**: Secondary toolbar and role breadcrumb metadata.
     - **PanelHandle**: Tactile grip handle with live docking feedback, illuminated glow, and dynamic textures from \`GripRegistry\`.
     - **PanelBody & Context Menu**: Renders the registered component, floating HUD compass overlay, and desktop \`PanelContextMenu\` with "Restore to Main Window" (\`Ctrl+Shift+R\`).

---

## 🦀 Tauri v2 Multi-Window Adapter Pattern

In Tauri v2, secondary windows run in separate OS webviews. You can back \`PopoutChannel\` with Tauri v2's event bus (\`@tauri-apps/api/event\`) without touching any layout math:

\`\`\`typescript
import { emit, listen, UnlistenFn } from '@tauri-apps/api/event';
import { PopoutChannel, CrossWindowEvent } from './toolkit/popoutChannel';

const TAURI_EVENT_NAME = 'awe://cross-window';

export function createTauriV2PopoutChannel(): PopoutChannel {
  const subscribers = new Set<(event: CrossWindowEvent) => void>();
  let unlistenPromise: Promise<UnlistenFn> | null = null;
  let isDestroyed = false;

  unlistenPromise = listen<CrossWindowEvent>(TAURI_EVENT_NAME, (event) => {
    if (isDestroyed || !event.payload) return;
    for (const handler of subscribers) {
      try {
        handler(event.payload);
      } catch (err) {
        console.error('[TauriPopoutChannel] Error:', err);
      }
    }
  });

  return {
    isBroadcastChannelSupported: true,
    publish(event: CrossWindowEvent): void {
      if (isDestroyed) return;
      emit(TAURI_EVENT_NAME, event).catch(console.error);
    },
    subscribe(handler: (event: CrossWindowEvent) => void): () => void {
      if (isDestroyed) return () => {};
      subscribers.add(handler);
      return () => { subscribers.delete(handler); };
    },
    destroy(): void {
      if (isDestroyed) return;
      isDestroyed = true;
      subscribers.clear();
      if (unlistenPromise) {
        unlistenPromise.then((unlisten) => unlisten());
      }
    },
  };
}
\`\`\`

---

## Registered Commands & Shortcuts

- **\`awe.panel.popout\`** (Aliases: \`cmd:panel-popout\`, \`popout-panel\`): Detaches active panel into independent window.
- **\`awe.panel.restore\`** (Aliases: \`cmd:panel-restore\`, \`restore-panel\`, \`dock-back\`): Returns detached popout window back into host workspace.
- **Keyboard Shortcut**: \`Ctrl+Shift+R\` triggers instant restoration back to host.
- **Tactile Grip Handle**: Double-clicking the grip handle or dragging it to the main window initiates cross-window docking with live HUD cues and perimeter glow highlights.
    `
  },
  {
    id: 'leaf-transitions',
    slug: 'leaf-transitions',
    title: 'Spatial Fluidity & Leaf Transitions (.awe-leaf)',
    category: 'Spatial & Zoning',
    description: 'CSS-based transition classes, real-time drag/resize bypass, and developer animation controls.',
    content: `
# Spatial Fluidity & Leaf Transitions (.awe-leaf)

To eliminate abrupt snapping and deliver fluid desktop transitions during docking, undocking, and layout redistribution, every leaf node in the layout tree is wrapped in the \`.awe-leaf\` container class.

---

## 1. Zoning-Agnostic Architecture

The \`.awe-leaf\` transition system is completely zoning-agnostic. It applies universally across:
- **Baremetal Core**: \`EaZYZoning\`, \`PanelWrapper\`, and \`PanelNestedContainer\`.
- **Toolkit Extended**: \`ClassicIdeZoning\`, \`TabbedStackZoning\`, \`QuadrantZoningTemplate\`, \`HorizontalStripZoningTemplate\`, and \`FloatingCanvasZoningTemplate\`.
- **Custom Demos & Apps**: Any custom zoning layout simply tags its leaf panel slots with \`className="awe-leaf"\`.

---

## 2. CSS-Based Transition Contract (\`/src/toolkit/styles.css\`)

\`\`\`css
:root {
  --awe-transition-duration: 220ms;
  --awe-transition-easing: cubic-bezier(0.16, 1, 0.3, 1);
  --awe-dock-scale: 0.98;
  --awe-enter-opacity: 0.88;
}

/* Base Leaf: Smoothly transitions dimensions, flex weights, and transform */
.awe-leaf {
  transition: 
    flex-grow var(--awe-transition-duration) var(--awe-transition-easing),
    flex-basis var(--awe-transition-duration) var(--awe-transition-easing),
    width var(--awe-transition-duration) var(--awe-transition-easing),
    height var(--awe-transition-duration) var(--awe-transition-easing),
    transform var(--awe-transition-duration) var(--awe-transition-easing),
    opacity var(--awe-transition-duration) var(--awe-transition-easing),
    box-shadow 180ms ease-out;
  will-change: flex-grow, flex-basis, width, height, transform;
}
\`\`\`

---

## 3. Real-Time Drag & Resize Bypass (Zero Mouse Lag)

During active pointer dragging or splitter resizing, CSS transitions are instantly disabled to maintain 1:1 real-time cursor fidelity:

\`\`\`css
[data-awe-resizing="true"] .awe-leaf,
[data-awe-dragging="true"] .awe-leaf,
.awe-resizing .awe-leaf,
.awe-dragging .awe-leaf,
.awe-leaf.awe-leaf-no-transition,
[data-awe-animated="false"] .awe-leaf {
  transition: none !important;
  will-change: auto;
}
\`\`\`

---

## 4. Developer Controls in Toolkit Extended (\`/src/toolkit-extended/animations/\`)

Developers and demo apps can control transition speeds and easing dynamically via \`useAweAnimations\` or \`globalAnimationController\`:

\`\`\`tsx
import { useAweAnimations, globalAnimationController } from '@/toolkit-extended';

export function AnimationSettingsBar() {
  const { config, durationMs, setSpeed, setEasing, toggleEnabled } = useAweAnimations();

  return (
    <div className="flex items-center gap-2">
      <button onClick={toggleEnabled}>
        {config.enabled ? 'Disable Transitions' : 'Enable Transitions'}
      </button>
      <button onClick={() => setSpeed('snappy')}>Snappy (150ms)</button>
      <button onClick={() => setSpeed('smooth')}>Smooth (220ms)</button>
      <button onClick={() => setSpeed('relaxed')}>Relaxed (350ms)</button>
    </div>
  );
}
\`\`\`

### Speed Presets:
- **\`instant\`** (0ms): Snappy immediate layout redistribution.
- **\`snappy\`** (150ms): Quick responsive docking for high-productivity layouts.
- **\`smooth\`** (220ms - Default): Natural desktop spring-deceleration curve.
- **\`relaxed\`** (350ms): Fluid presentation-grade transitions.
    `
  }
];
