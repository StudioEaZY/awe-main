# Adaptive Workspace Engine: Open-Source Toolkit Architecture

This document specifies the technical design, directory structure, and separation patterns of the **Adaptive Workspace Layout Toolkit** across its three architectural tiers.

---

## 🏗️ DIRECTORY STRUCTURE & DEPENDENCY GRAPH

```
packages/
├── awe-core/                     <--- TIER 0: PURE TS ENGINE (Zero React, DOM, Tailwind, Lucide)
│   └── src/
│       ├── engine/               <--- SeamGrid, SeamZoneEngine, WorkspaceEngine, ViewLifetimeManager
│       ├── shapes/               <--- ShapeRegistry, splineMath, circleMath, CIRCLE_SHAPE_ADAPTER
│       ├── spatial/              <--- TabManager, CollapseManager, DockCancellation, touchSlop, dpi
│       ├── registries/           <--- WorkspaceController contracts, CommandRegistry, PanelRegistry (AweContentRenderer)
│       ├── history/              <--- TransactionHistoryStore, WorkspaceHistoryAdapter, InterleavedHistoryCoordinator
│       ├── platform.ts           <--- HostWindowBridge, createTauriHostBridge, PopoutWindowSpec
│       └── WorkspaceController.ts <--- Headless pub/sub store with opt-out history & safe popout rollback
├── awe-dom/                      <--- TIER 1: LIGHT-DOM CONTAINERS + FLAT awe.css (Zero Framework Deps)
├── awe-react/                    <--- Thin React 18/19 createPortal adapter (<AweWorkspace>, useAwePanel)
└── awe-svelte/                   <--- Thin Svelte 5 mount() adapter (createSvelteRenderer, AweWorkspace.svelte)

src/
├── toolkit/                      <--- Legacy React shell re-exporting unified singletons from packages/awe-core/src/
│   ├── engine/                    <--- HEADLESS CORE (Zero React/Zustand/Lucide imports)
│   │   ├── types.ts               <--- CorePanelDescriptor, SeamGrid, SeamZone, SeamDropPolicy, SeamZoneRule
│   │   ├── layoutEngineAdapter.ts <--- Engine-agnostic LayoutEngineAdapter (enables 100% tree-shaking)
│   │   ├── seamGrid.ts            <--- Non-guillotine 2D Track-Grid insertion, 7-step & pinwheel collapse, Divider Pushing
│   │   ├── seamRules.ts           <--- Composable pure SeamZoneRule predicates (Low-H, No FULL·2P, Guillotine, BSP, Cap)
│   │   ├── seamProfiles.ts        <--- 5 SeamGrid spatial rule profiles & SeamProfileRegistry
│   │   ├── seamZoneEngine.ts      <--- 3-pass concentric 1P/2P/3P+/FULL seam solver + center-tab hit-tester
│   │   ├── seamSerialization.ts   <--- Single-JSON SeamWorkspaceDocument v2 serializer & tiling validator
│   │   ├── viewLifetimeManager.ts <--- Mount-once slot registry + 60fps geometry + deferred settled resize
│   │   ├── visualizerRegistry.ts  <--- Pluggable multi-visualizer registry
│   │   └── workspaceEngine.ts     <--- Headless SeamGrid & Floating SeamCluster store
│   ├── WorkspaceLayout.tsx        <--- Engine-agnostic root layout shell + PersistentViewHost + VisualizerOverlayHost
│   ├── seamEngineAdapter.tsx      <--- Opt-in tree-shakeable SeamGrid LayoutEngineAdapter factory
│   ├── SeamGridRenderer.tsx       <--- Flat 2D CSS Grid & Divider Pushing gutter renderer for SeamGrid
│   ├── PersistentViewHost.tsx     <--- Mount-once view host (geometry-overlay default / portal-pool)
│   ├── ViewSlotAnchor.tsx         <--- Slot rect & visibility anchor inside PanelBody
│   ├── VisualizerOverlayHost.tsx  <--- Tier 6 multi-visualizer HUD host
│   ├── PanelWrapper.tsx           <--- Universal dragging header + interactive layout bar wrap
│   ├── FloatingWindow.tsx         <--- Floating draggable viewport wrapper with 8-way resize
│   ├── DropZoneOverlay.tsx        <--- Legacy D&D peripheral overlay grid
│   ├── PanelRegistry.ts           <--- Registry singleton to map types to components
│   ├── WorkspaceContext.tsx       <--- React context for passing engine actions and metadata
│   ├── EventBus.ts                <--- Decoupled message bus for multi-panel interactions
│   ├── SpatialTracker.ts          <--- Bounding box geometry tracking service
│   ├── types.ts                   <--- React adapter types extending CorePanelDescriptor
│   ├── useWorkspaceState.ts       <--- Workspace state hook backed by WorkspaceEngine
│   └── zoning/                    <--- Layout zoning primitives
│       ├── EaZYZoning.tsx         <--- The 1 Main Engine Primitive (App-frame & inward core docking)
│       ├── types.ts               <--- Zoning component and node interfaces
│       └── index.ts               <--- Core zoning exports
│
├── toolkit-extended/             <--- TIER 2: PRODUCTION RUNTIME (Can import from Core)
│   ├── AppFrame.tsx               <--- OS-adaptive host shell delegating to injected LayoutEngineAdapter
│   ├── engines/                   <--- Standalone alternative engines (createClassicIdeLayoutEngine — zero SeamGrid imports)
│   ├── visualizers/               <--- Pluggable drop visualizers (SeamBandsVisualizer, CompassDockVisualizer, FlexSplitVisualizer)
│   ├── ExtendedHeaders.tsx        <--- Customizable and collapsible desktop headers
│   ├── ExtendedPanelHandle.tsx    <--- Grips and handles with context menu triggers
│   ├── defaultCommands.ts         <--- Production window commands (registerProductionCommands)
│   ├── zoning/                    <--- Extended zoning engines (Classic, Tabbed, Quadrant, Strip, Canvas)
│   ├── animations/                <--- Spatial fluidity & .awe-leaf transition engine
│   └── labs/                      <--- OPT-IN LAB & LEARNING GROUND (@internal / @experimental; SeamEdgeLineVisualizer)
│
├── panels/                       <--- TIER 3: DOMAIN PANELS (Central repository for demos)
│   ├── ViewportPanel.tsx          <--- Interactive drawing canvas
│   ├── PropertiesPanel.tsx        <--- Element sizing inspector
│   ├── LayersPanel.tsx            <--- Draggable layer tree controls
│   ├── ExplorerPanel.tsx          <--- File mock tree decoder
│   ├── ConsolePanel.tsx           <--- Custom command line shell
│   ├── GraphicToolsPanel.tsx      <--- Tool palette registered natively as a panel
│   ├── CustomPanel.tsx            <--- Markdown user notes panel
│   └── QuickActionsPanel.tsx      <--- Quick tool commands drawer
│
├── demos/                        <--- DEMO ENVIRONMENTS (Implementation layer)
│   ├── shared-registry.ts         <--- Bootstrap registry helper for all shared panels
│   ├── demo1-classic/             <--- Classic IDE multi-rail docking
│   └── demo3-eazy/                <--- EaZY Zoning with inward docking (Primary Default)
│
├── dev/                          <--- DEVELOPER SUITE (Zero coupling with engine)
│   ├── DevRoot.tsx                <--- Root orchestrator for keyboard shortcuts & modals
│   ├── DevPill.tsx                <--- Floating draggable anchor
│   ├── DevHubModal.tsx            <--- Shortcuts, Demo Switcher, Storage Inspector
│   └── docs/                      <--- In-app documentation engine
│       ├── docData.ts             <--- Centralized documentation articles
│       └── DocsViewer.tsx         <--- Documentation reader component
│
├── hooks/
│   └── useViewController.ts       <--- Thin demo orchestrator hook for App.tsx
├── App.tsx                        <--- Thin root orchestrator
└── types.ts                       <--- Centralized application types
```

---

## 🔒 TOOLKIT AGNOSTICISM RULESET

1. **Zero Domain Knowledge**: Core toolkit files must **never** reference application domains (drawings, shapes, SVG nodes, log streams, filesystem hierarchies).
2. **Standard Render Props & Slot Model**: Content inside each panel resolves via 3 pathways: Direct JSX Children, Descriptor Slot (`panel.component`), or Global Registry (`globalPanelRegistry.register`).
3. **Pure State Transitions**: Resizing math, cursor positions, coordinate constraints, and localStorage presets operate on generic abstract maps inside `useWorkspaceState.ts`.

---

## 🛠 THE "EVERYTHING IS A PANEL" RULE

The engine's responsibility is drawing panel shells, drag-and-drop math, and window bounds. It has no opinion on whether it renders a WebGL canvas, a code editor, or a compact tool palette like `GraphicToolsPanel.tsx`.

If an element requires positioning, docking, or floating inside the workspace, **it must be registered as a standard panel**. Do not create unmanaged, absolutely-positioned elements outside the layout engine.

---

## 🛸 HOST SHELL ADAPTIONS (TAURI, CEF + WINIT, ELECTRON)

AWE decouples `app-frame` titlebar dragging and OS window controls from any single desktop wrapper via `HostWindowBridge` in `/src/toolkit/platform.ts`:

* **Cursor Safety Barriers (`select-none`)**: During active resizing or dragging, the root container receives `.select-none` to prevent text selection from disrupting pointer capture.
* **Host Drag Delegation (`globalPlatformRegistry.setHostBridge`)**:
  * **Tauri (default — `dragMode: 'attribute'`)**: Emits `data-tauri-drag-region` alongside `data-awe-drag-region`.
  * **CEF + winit (IPC — `dragMode: 'ipc'`)**: Register `createCefWinitBridge({ startWindowDrag, startWindowResize, minimize, toggleMaximize, close })`. Primary `pointerDown` on `app-frame` titlebars invokes `startWindowDrag()` (ignoring buttons, inputs, grips, and `[data-awe-no-drag="true"]`) to trigger `winit::window::Window::drag_window()`, while double-click calls `toggleMaximize()` and `AppFrame` window controls route directly to the bridge.
  * **CEF `CefDragHandler::OnDraggableRegionsChanged` / Electron (`dragMode: 'css-region'`)**: Emits `data-awe-css-drag-region="true"`, which `/src/toolkit/styles.css` maps to `-webkit-app-region: drag` with `no-drag` on interactive controls (`.window-control-btn`, `.panel-header-btn`, `[data-awe-no-drag="true"]`, `button`, `input`, etc.).
  * **Hybrid (`dragMode: 'hybrid'`)**: Emits both attribute and CSS drag-region markers while keeping IPC callbacks active.
* **Native Coordinate Syncing**: `FloatingWindow` positions (`x`, `y`, `width`, `height`, `zIndex`) emit standard update callbacks. In desktop wrappers, these coordinates synchronize with native window child views.

---

## 🏗️ STRUCTURAL GROUPS & APP-FRAME INTERCEPTION

The toolkit supports structural panel roles (`core`, `standard`, `window`, and `app-frame`):

* **App-Frame Interception Resolution**: The layout engine excludes `app-frame` from generic dynamic group wrappers. If `app-frame` were treated like a standard group container, the engine would replace its layout structure with generic grid rendering.
* **Smart Content Headers for Grouping Panels**: When a `standard` panel becomes a structural group, the parent group header adopts `window` behavior to control the entire cluster, while inner content retains its dedicated header and context menus.

---

## 🖱️ EVENT PROPAGATION ARCHITECTURE

To prevent global drag handlers or capture boundaries from swallowing child interactions (context menus, close buttons, form inputs), interactive controls use `onPointerDown` with `e.stopPropagation()` and `e.preventDefault()`. This guarantees immediate, reliable execution before layout capture mechanics intercept the event tree.

---

## 💾 WORKSPACE PERSISTENCE LAYER (CORE CONTRACT & EXTENDED ADDON)

To automatically preserve user layout customizations across browser refreshes without coupling Baremetal Core to specific browser storage APIs, persistence is designed as a decoupled 2-tier architecture:

### 1. Baremetal Core Contract (`/src/toolkit/persistence.ts`)
Core defines the abstract storage interface and snapshot schema:

```ts
export interface WorkspaceLayoutSnapshot {
  activeLayoutId: string;
  panels: Panel[];
  leftWidth: number;
  rightWidth: number;
  bottomHeight: number;
  customLayouts?: Layout[];
  theme?: 'light' | 'dark';
  version?: number;
  timestamp?: number;
}

export interface WorkspacePersistenceAdapter {
  loadSnapshot: (systemLayouts: Layout[], defaultActiveLayoutId?: string) => WorkspaceLayoutSnapshot | null;
  saveSnapshot: (snapshot: WorkspaceLayoutSnapshot) => void;
  clearSnapshot: () => void;
}
```

`useWorkspaceState` accepts an optional `persistenceAdapter?: WorkspacePersistenceAdapter`. On initialization, it restores custom panel positions, split dimensions, and tab stacks. On subsequent changes, it automatically serializes the active workspace state.

### 2. Toolkit Extended Addon (`/src/toolkit-extended/persistence/LocalStoragePersistenceAdapter.ts`)
The extended layer provides a production-ready localStorage implementation:
* **Debounced Auto-Saving**: Uses a configurable trailing debounce (default 250ms) so rapid divider resizing or panel dragging does not trigger continuous synchronous disk writes.
* **Component Reference Sanitization**: `sanitizePanelsForStorage` strips non-serializable properties (such as React function components) while preserving all geometric, tab, and state data.
* **Floating Z-Index Normalization**: Ensures restored floating windows retain active elevation above docked regions.
* **Safe Error Handling**: Wraps storage access in try-catch guards to handle private browsing modes and quota restrictions gracefully.

---

## 🪟 INDEPENDENT WINDOW POPOUT ARCHITECTURE (IPC & 1-TO-1 CHROME)

When users detach panels into standalone OS or multi-monitor browser windows:

### 1. Baremetal Cross-Window IPC Channel (`/src/toolkit/popoutChannel.ts`)
Core provides deterministic, low-overhead communication between the main workspace host window and independent popouts:
* **BroadcastChannel with LocalStorage Fallback**: Uses `BroadcastChannel` for instant communication, with an automated `localStorage` storage-event fallback for cross-process compatibility.
* **Cross-Docking Drag Coordinates**: Popouts broadcast `CROSS_DOCK_DRAG_START`, `CROSS_DOCK_DRAG_MOVE`, and `CROSS_DOCK_DRAG_END` to the host window when users drag the grip handle, triggering native drop highlights and docking back into the host layout.
* **Canonical Commands**: Exposes `awe.panel.popout` and `awe.panel.restore` in `CommandRegistry 2.0` with aliases (`restore-panel`, `dock-back`).

### 2. 1-to-1 Popout Panel Container (`/src/toolkit-extended/popout/PopoutPanelContainer.tsx`)
Detached windows preserve the exact same 5 baremetal primitives in top-down hierarchy:
* **PanelTitlebar**: Panel title, role indicator, fullscreen button, restore button, and close controls.
* **PanelHeader**: Active tab strip with tab switching, add tab (`+`), close tab (`x`), and reordering.
* **PanelSubheader**: Secondary toolbar and role breadcrumb metadata.
* **PanelHandle**: Tactile grip handle with dynamic textures (`dots-2x3`, `hamburger`, `full-width`) via `GripRegistry`. Supports drag-to-dock and double-click to restore.
* **PanelBody & Context Menu**: Full component rendering with `PanelContextMenu` including "Restore to Main Window" (`Ctrl+Shift+R`).

---

## ⭕ CIRCULAR RADIAL PANEL & REAL-TIME RESIZE ARCHITECTURE

Specialized touch-first radial panels (`/src/toolkit-extended/circle-panel/`) for action wheels, dials, and touch palettes:

### 1. 60FPS Real-Time Resize Tracking (`useLiveContainerSize`)
Baremetal Core mutates DOM dimensions directly (`windowRef.current.style.width/height`) during edge and corner dragging for GPU-accelerated 60fps interaction without triggering full-workspace React state re-renders on every pixel.
* **The Hook (`/src/toolkit-extended/circle-panel/useLiveContainerSize.ts`)**: Attaches a `ResizeObserver` with `requestAnimationFrame` throttling to observe the parent container DOM dimensions.
* **Instant Polar Geometry Recalculation**: As the user drags the resize handle, `CirclePanel` reactively updates its `diameter`, recalculating polar item positions ($360^\circ / N$) and SVG concentric orbit tracks synchronously.
* **Aspect Ratio 1:1 Locking**: Core `FloatingWindow` locks $W=H$ for `isCircle` panels during corner resize, guaranteeing perfect circular proportions throughout the drag.

### 2. Header Presentation Modes (`CircleHeaderPlacement`)
* **`'center'` (Default)**: Concentric central hub housing the 2x3 grip handle and close button.
* **`'top'`**: Floating satellite pill perched above the circle with `overflow-visible` to prevent clipping.
* **`'frameless'`**: Completely borderless radial HUD for gesture/shortcut summoned wheels.

### 3. Touch Mode & Gated Docking
* **Default Touch Mode (`touchMode: true`)**: Uses `useTouchHoldGesture` with a 400ms hold gate to prevent accidental panel docking when tapping tools on touchscreens.

---

## 🧪 ENGINE INVARIANT & CONTRACT TEST ARCHITECTURE

The invariant testing suite enforces engine invariants, spatial bounds, and boundary isolation across all architectural tiers:

### 1. Separation of Concerns (`/scripts/invariants/`)
Instead of a monolithic test file, invariant tests are partitioned into domain-specific suites with an isolated test harness (`/scripts/invariants/harness.ts`):
* **`01-panel-roles.ts`**: Panel ID validation, role permissions (`core`, `standard`, `window`, `app-frame`), and orientation restrictions.
* **`02-spatial-geometry.ts`**: `EventBus` pub/sub and `SpatialTracker` coordinate/bounds calculation.
* **`03-panel-registry.ts`**: Dynamic component registry and descriptor slot priority cascade.
* **`04-command-registry.ts`**: Canonical dot-notation commands, dual-map alias resolution, and context validators.
* **`05-panel-grips.ts`**: Dynamic grip handle resolution and custom `GripRegistry` mapping.
* **`06-tab-manager.ts`**: Stacking algorithms, peeling mechanisms, and auto-stack resolution.
* **`07-zoning.ts`**: EaZY Zoning engine primitive verification and `ZoningRegistry` template isolation.
* **`08-pointer-slop.ts`**: Device-specific touch slop thresholds (mouse, pen, touch).
* **`09-dock-cancellation.ts`**: Multi-pointer dock cancellation and origin restoration.
* **`10-persistence.ts`**: Snapshot serialization, component sanitization, and localStorage adapter.
* **`11-popout-ipc.ts`**: Multi-window BroadcastChannel IPC and canonical commands.
* **`12-platform.ts`**: OS detection, platform window presets (macOS traffic lights, Windows in-window chrome).
* **`13-circle-panel.ts`**: Polar-to-cartesian geometry, diameter clamping, and radial distribution.
* **`14-tab-variants.ts`**: Tab undock variant preservation and single-tab auto-resolution.
* **`15-dock-integrity.ts`**: Docking integrity, self-drop detection for peeled containers, empty-space cancellation (preventing auto-undock bugs), and stacked tab variant/grip retention.
* **`16-collapse-engine.ts`**: Pre-collapse geometry capture, state restoration normalization, orientation-aware line/tab-strip/radial-hub collapse math.
* **`19a-seam-grid-math.ts`**: Role-aware 5-zone vs 4-zone SeamGrids, symmetric 2D insertion, pinwheel collapse, Divider Pushing cascade, empty AppFrame body preservation, and duplicate cell immunity.
* **`19b-seam-zones-and-serialization.ts`**: Concentric `1P` / `2P` / `3P+` / `FULL` zone solving, Floating SeamCluster auto-dissolve, docked-to-docked redocking, and Single-JSON `SeamWorkspaceDocument v2` round-trips.
* **`19c-lifetime-and-deferred-resize.ts`**: Deferred settled resize notifications, `geometry-overlay` ↔ `portal-pool` lifetime modes, and multi-visualizer sorting.
* **`19d-seam-profiles-and-rules.ts`**: 5 SeamGrid spatial profiles, composable `SeamZoneRule[]` (`Low-H`, `No FULL·2P`, `Guillotine`, `Alternating H/V`, `Static 2x2`, per-panel `state.seamRules`), and standalone zero-SeamGrid `ClassicIDE` adapter.

### 2. Standalone & Aggregated Execution
Each test suite can be run independently or via the master runner:
```bash
# Run all invariant test suites
npm run test:invariants

# Run individual domain suites directly
npm run test:invariants:roles
npm run test:invariants:commands
npm run test:invariants:tabs
npm run test:invariants:zoning
```

---

## ⚡ WORKSPACE ACTIONS CONTEXT & RENDER ISOLATION

To satisfy Rule 8 ("Write React Like Zig — visible costs, zero hidden allocations, no magic"):

1. **Decoupled Actions Provider (`WorkspaceActionsContext` / `useWorkspaceActions()`)**:
   - `WorkspaceContext` provides the full workspace state (`panels`, `activePanelId`, `draggedPanelId`, etc.) and `actions`.
   - Structural and contextual components (`EaZYZoning`, `PanelNestedContainer`, `HotspotContextMenu`) frequently need only layout command triggers, not reactive panel coordinates.
   - Consuming `useWorkspaceActions()` isolates them from panel state updates, preventing cascading re-renders during high-frequency dragging and divider resizing.
   - For backwards compatibility, `useWorkspace()` transparently falls back to `actions` from `WorkspaceActionsContext`.

2. **Pointer Event Standardization (Zero Duplicate Listeners)**:
   - Coordinators in `useWorkspaceState.ts` and `usePopoutState.ts` attach strictly to unified Pointer Events (`pointermove`, `pointerup`, `pointercancel`).
   - Redundant `mousemove` and `mouseup` duplicate listeners have been systematically eliminated, preventing double calculations (up to 240 calls/sec on 120Hz displays).

3. **In-Memory IPC vs Synchronous Storage Gating**:
   - Cross-window spatial drag coordinates (`CROSS_DOCK_DRAG_MOVE`) route exclusively through memory-backed `BroadcastChannel`.
   - Synchronous `localStorage.setItem` is strictly gated as an offline fallback when `BroadcastChannel` is unavailable, eliminating disk I/O stutter on the main rendering thread during drag operations.


