# The Unified Zoning & Docking System

This document outlines the core architecture and operational mechanics of the Adaptive Workspace Engine's (AWE) layout and zoning systems.

## 1. The 1-in-Core + 5-in-Extended Zoning Model

AWE strictly separates baremetal spatial geometry from optional developer workflows through a **1-in-Core + 5-in-Extended** architecture:

```
┌────────────────────────────────────────────────────────┐
│  Toolkit Core (/src/toolkit/zoning/)                   │
│  • EaZYZoning (Engine Default Primitive)               │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│  Toolkit Extended (/src/toolkit-extended/zoning/)      │
│  • Operational: ClassicIdeZoning, TabbedStackZoning    │
│  • Templates:   Quadrant, HorizontalStrip, Canvas      │
│  • Registry:    ZoningRegistry, globalZoningRegistry   │
└────────────────────────────────────────────────────────┘
```

### Baremetal Core Primitive (1 Main Engine)
* **`EaZYZoning`** (`/src/toolkit/zoning/EaZYZoning.tsx`):
  - Pure addressable node-based layout rooted in an App Frame or top-level container.
  - Zero domain coupling, zero hardcoded strings.
  - Inward docking active on Core panel bodies (`top`, `bottom`, `left`, `right`, `center`).

### Toolkit Extended Operational Engines (2 Production Engines)
1. **`ClassicIdeZoning`** (`/src/toolkit-extended/zoning/ClassicIdeZoning.tsx`):
   - Traditional 4-zone peripheral layout (`left`, `right`, `bottom`, `center`).
   - Deterministic splitter math with collapsible sidebars and center drop deck.
2. **`TabbedStackZoning`** (`/src/toolkit-extended/zoning/TabbedStackZoning.tsx`):
   - Tab-first spatial layout where docked panels stack into clean tab groups with auto-strip management.

### Toolkit Extended Recipe Templates (3 Customizable Boilerplates)
3. **`QuadrantZoningTemplate`** (`/src/toolkit-extended/zoning/templates/QuadrantZoningTemplate.tsx`):
   - 2x2 grid split layout with 4-corner drop targets (NW, NE, SW, SE). Ideal for CAD / 3D quad-viewports.
4. **`HorizontalStripZoningTemplate`** (`/src/toolkit-extended/zoning/templates/HorizontalStripZoningTemplate.tsx`):
   - Multi-tier horizontal strip model with top stage and stacked horizontal lanes. Ideal for DAWs and video timelines.
5. **`FloatingCanvasZoningTemplate`** (`/src/toolkit-extended/zoning/templates/FloatingCanvasZoningTemplate.tsx`):
   - Spatial unconstrained canvas layout with perimeter magnetic docking pins and snap guides. Ideal for node graphs and whiteboards.

---

## 2. The 4 Panel Roles

Every layout element in AWE is built on one simple truth: **Everything is a Panel**.

1. **`app-frame`**: Rigid root shell; host OS window drag; hosts child panels; cannot undock or close.
2. **`standard`**: Action & secondary panels; customizable header & window controls; stacks into tabs on center drop.
3. **`window`**: Explicit or programmatic grouping container orchestrating multiple child panels with a group handle.
4. **`core`**: Static orientation, **forced to fill and stretch**, and **allows inward docking**. Inward drop zones active on Body by default.

---

## 3. Zero-Tax Engine Architecture: `LayoutEngineAdapter` + SeamGrid Spatial Profiles

AWE separates engine orchestration from engine algorithms via a tiny **`LayoutEngineAdapter`** contract (`src/toolkit/engine/layoutEngineAdapter.ts`) injected at the call site:

- **3-Level Developer Control Ladder**:
  1. **Use SeamGrid + 5 Spatial Rule Profiles (`seamProfiles.ts` / `seamRules.ts`)**: Simulate major docking styles over a single `SeamGrid` 2D Track-Grid via pure Pass-0 predicate rules (`omit` | `flag` | `allow`):
     - `seam-mosaic` *(Default)*: Non-guillotine `1P` / `2P` / `3P+` / `FULL` spans + Floating SeamClusters.
     - `guillotine-compass`: `1P` splits + outer `FULL` edges + center-body tab stack paired with `CompassDockVisualizer`.
     - `strict-guillotine`: Guillotine `1P` splits + outer `FULL` edges + center-body tab stack (open-space drops cancel to origin; float via tab/controls; tab chrome remains decoupled in headers) paired with `FlexSplitVisualizer`.
     - `alternating-bsp`: Longest-edge alternating H/V splits (`1P` vertical on wide cells, horizontal on tall cells).
     - `static-grid`: Bounded `2x2` columns and flexible body rows (ignoring fixed `32px` subheader strips; falls back to tab stacking when capped).
  2. **Customize Rules or Fork Headless Source**: Pass extra `SeamZoneRule[]` in `dropPolicy.extraRules` (e.g., `createIgnoreFull2PWhenSideBySideRule()`), disable rules via `disabledRuleIds`, attach per-panel rules on `panel.state.seamRules`, or modify the flat pure-TS files in `src/toolkit/engine/` directly.
  3. **Swap `LayoutEngineAdapter` (100% Tree-Shakeable)**: Inject a standalone adapter (such as `createClassicIdeLayoutEngine()` in `src/toolkit-extended/engines/classicIdeEngine.tsx` or your own custom engine) into `useWorkspaceState({ layoutEngine })` and never import `createSeamLayoutEngine`. Check 7 in `scripts/verify-architecture.ts` guarantees Core/Extended UI shells import zero SeamGrid code at runtime, allowing bundlers to tree-shake SeamGrid out completely.

1. **Role-Aware Topology, Symmetric Seams & Protected Subheaders (`seamGrid.ts` / `seamZoneEngine.ts`)**:
   - `app-frame` & `core` use the **5-zone** model (`Row-0` fixed `32px` `subheader` cell + `self-body`). `app-frame` collapses Row 0 automatically on macOS global menus or hidden menu bars (4 zones) and restores `[subheader + self-body]` whenever all panels are stripped.
   - `standard` & `window` panels use a strict **4-zone** model (`1x1` `self-body` with no under-subheader row).
   - **Symmetric Flex-vs-Flex Seams (Pass 1)**: Opposite sides of an interior seam are deduplicated ONLY when one side touches a fixed track. Flex-vs-flex dividers always emit bands on both opposite sides regardless of relative track width.
   - **Protected Panel Subheader Chrome (`awe.rule.protect-panel-subheader`)**: Enabled by default so non-`app-frame` Core panels never split above or slice across their own subheader; inward docking targets `Body` identically on all 4 sides (`1P` single when 1 body cell; `NP FULL` when 2+ body cells span a full edge). Opt out via `disabledRuleIds`.
2. **Explicit Grip-Handle Docking, Contextual Tab Stacking & Policy (`SeamDropPolicy`)**:
   - Titlebar drags move floating windows with zero dock targets; docking activates only from `PanelHandle`.
   - **Contextual Handle / Tab-Strip Stacking (`ContextualTabOverlay`)**: Hovering a target panel's header tab strip (`PanelHeader`) or `PanelHandle` with a generous threshold during a dock drag takes strict priority over split bands, hides other previews, and auto-promotes non-tabbed panels to a tab stack while recording `autoPromotedTabStrip: true` so the panel automatically loses its tab strip upon floating or closing back to 1 tab (preserving auto-float in open space).
   - Floating peer joins wrap `{ A, B }` in a transient `isSeamCluster` (when `allowFloatingClusters: true`) that auto-dissolves when either peer is dragged away.
3. **Divider Pushing, Single-JSON Serialization & Deferred Resize**:
   - `resizeSeamTrackWithCascade` pushes downstream flexible tracks past `minPx` — cascading cleanly across fixed `32px` subheader tracks whenever flexible tracks exist on both sides — without crushing fixed tracks.
   - `seamSerialization.ts` saves/restores the workspace as a single validated `SeamWorkspaceDocument v2`.
   - `ViewLifetimeManager` mounts every view once by `viewId` (`PersistentViewHost`, `geometry-overlay` default / `portal-pool` opt-in), updates transforms at 60fps, and defers `subscribeSettledResize` until interactions settle across all engines.
4. **Pluggable & Interactive Visualizers (`globalVisualizerRegistry`) & Zero-Cost Viz Debug**:
   - Visualizers are 100% decoupled from spatial profiles and layout engines and can declare an optional `resolvePointerTarget` hit-tester on `VisualizerDescriptor`.
   - Production visualizers in `src/toolkit-extended/visualizers/`: `SeamBandsVisualizer` (default — renders its helper pill in a viewport-clamped `z-[890]` layer outside `ghostRect` so labels never truncate or sit under bands), `CompassDockVisualizer` (interactive 5-way center compass rose + outer perimeter paddles acting as real drop zones), and `FlexSplitVisualizer` (projects outer 30% panel edges onto active `SeamZone[]` with directional edge rails).
   - Experimental option in Dev Hub (`Alt+Shift+M` → Environments): **Edge Line [EXP]** (`src/toolkit-extended/labs/experiments/SeamEdgeLineVisualizer.tsx`), alongside `X-Ray` and `Low-H (<64px)` live toggles.
   - Telemetry recording (`VisualizerDebugHud` / `VisualizerDevToolsTab`) is **opt-in OFF by default** (`Recorder: OFF (0-Cost)`) so drags incur zero telemetry overhead; toggle `Recorder` or `Live HUD` on in **Dev Hub → Viz Debug** (`Alt+Shift+V`), or press **`F8`** mid-drag to pull and copy a one-shot Markdown/JSON snapshot.

---

## 4. Zig-Style Explicit Flow & Zero Hidden Allocations

All zoning engines and recipe templates follow Zig-like design principles:
* **No Hidden Allocations**: Filter functions and static configurations live at module scope, eliminating reallocations in render paths.
* **Deterministic Bounds**: Explicit splitter and quadrant calculations with visible inputs and outputs.
* **Visible Control Flow**: Direct prop passing and EventBus messaging rather than deep nested state synchronization.

---

## 5. Modal-to-Workspace Drag Transition Architecture

When a floating modal (e.g. `RegistryManagerPanel` or custom tool overlays) exposes a docking handle (`PanelHandle`), dragging the handle allows the user to transition the modal into a docked workspace panel.

### The Visibility Invariant:
1. **Never Destroy Before Workspace Ingestion**: Calling an unmount state trigger (`setShowModal(false)`) without adding the panel to `workspace.panels` causes the DOM element to vanish immediately upon pointer-down.
2. **Atomic Transition Sequence**:
   - Close the standalone modal state (`setShowModal(false)`).
   - Concurrently register the panel descriptor into `workspace.panels` as `zone: 'floating'` with its active cursor coordinates.
   - Dispatch `workspace.handlePanelDragStart(e, floatingPanel)`.
3. **Continuous Drag Tracking**: Because the panel is now present in `workspace.panels`, `WorkspaceLayout`'s floating window engine continues rendering the window body, tracks the mouse position, illuminates live drop zones, and docks into the chosen target without visual flicker or disappearance.

---

## 6. Armed Docking & 1-Tap Arming Lifecycle

To provide ergonomic docking across both high-precision mouse input and touchscreens without accidental drags or long-press timer delays, AWE implements the **Armed Docking Mode**:

1. **Step I: Tap-to-Arm (`togglePanelArm` / `onArmDock`)**:
   - Tapping the grip handle (`PanelHandle`) of any panel (floating or docked) immediately toggles its armed state without requiring prior window focus.
   - The engine lights up the panel with an active sky-blue indicator ring (`ring-2 ring-sky-400 animate-pulse`).
   - All valid drop targets across the entire workspace (peripheral edge zones, split dividers, and Core panel inward zones) are permanently illuminated with visible boundaries and Stack/Tab badges (`showInwardZones = true`).
2. **Step II: Tap-to-Commit or Tap-to-Dismiss**:
   - Tapping any illuminated drop zone instantly commits the docking operation into that target.
   - Tapping the grip again, tapping the panel body, clicking the indicator X, or tapping outside the window cleanly cancels and disarms without mutating layout.
   - An `armTimestampRef` (150ms window) ensures the tap that armed the panel cannot accidentally self-cancel upon release.
3. **Step III: Direct Drag Continuation (`startImmediate`)**:
   - When a user touches the grip and moves beyond the touch slop threshold, the header immediately transitions to active spatial dock-dragging with `startImmediate = true`, bypassing secondary deadzone checks for 0ms tracking latency.


