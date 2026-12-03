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

## 3. Spatial Locator Strategy & Drop Mechanics

1. When a Drag starts, the `SpatialTracker` activates.
2. Hit-reactive overlay elements detect hover over Center, Top, Right, Bottom, and Left bounds.
3. Dropping onto target overlays emits spatial coordinate events, instructing the layout state engine to split, stack, or nest the dragged panel.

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


