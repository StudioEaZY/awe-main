# Architecture: Panel Variants & Hierarchy
> Blueprint for the distinct UI behaviors across different panel classes in the Adaptive Workspace Engine.

## Context
Everything in the interface is structurally a "Panel", but at the rendering layer, they adopt distinct behavioral variants to support specific layout needs (Minimal tools vs. complex nested editors).

---

## 1. Window Panel (`variant: 'window'`)
**Purpose:** Primarily serves as a hierarchical group bounding box.
- Pops out by default unless specified otherwise.
- Inherits a specialized full-width dynamic grip (`full-width` 2-row dot matrix) at the very top extending across its width with edge padding. Dots increment dynamically as width increases without scaling or stretching.
- Paired with an ultra-conservative 16px subheader (`WindowHeader`), relying strictly on the titlebar for moving/dragging the panel.
- **Docking constraints:** Primarily used to group other inner panels. Can accept multiple standard/core panels when nesting is introduced.
- **UI Focus:** Negative space, edge-to-edge content, invisible until grabbed.

## 2. Standard Panel (`variant: 'standard'`)
**Purpose:** Component-focused panels constrained locally by their parent layout column/row.
- Equipped with a compact 2x3 dot matrix handle (`dots-2x3`).
- When docked, they utilize a minimalist dotted header that adapts to precisely the width of its content bounds (not the full block width unless requested).
- Floating mode spawns an upper drag handle to allow re-entry into the docking flow, separating window drag controls from actual content navigation logic.
- Optimized heavily for portrait layouts, sidebars, and localized tools.

## 3. Core Panel (`variant: 'core'`)
**Purpose:** Specialized developer tool windows, viewports, complex multi-mode editors (like Blender's viewport or layers).
- Defaults to a 3x3 dotted grid (`dots-3x3`) handle across both Toolkit Core and Demo 3 (EaZY Zoning). (`hamburger` remains available via `GripRegistry`.)
- Contains a complex dual-layer header when floating:
  1. Upper drag handle for OS-level floating manipulations.
  2. The primary core header (Panel Switcher / Context Menu Anchor + Global Commands + Action Icons).
- Allows dynamic swapping of its internal payload (e.g., changing from a Viewport to a Shader Editor) from the leading top-left icon if the feature is enabled.
- Docking logic: Specifically designated drop zones for standard panels to attach to the inner bounds of a Core panel (Bottom/Left/Right inner edges).

---

## 4. App Frame (`type: 'app-frame'`, `headerVariant: 'app-shell'`)
**Purpose:** A specialized architectural design that acts as a top-level workspace or OS-like environment.
- Treated as the root desktop shell holding other child applications and tools.
- Uses `headerVariant: 'app-shell'` by default (suppressing internal panel headers in favor of host OS drag and app menu bar).
- Its location is usually forced to the `center` or it takes up the full width/height of the layout space (especially in EaZY Zoning mode).
- Renders its own native/browser menu bar (`AppFrame.tsx`) specific to that application process.
- Only 1 typically exists per instance. It manages its child panels (Standard/Core) in nested spatial arrays.

---

## Panel Orientation (Horizontal vs. Vertical)
Standard Panels implicitly understand structural orientation. Depending on whether they are docked in a `left/right` column or `bottom` row (or contained inside a vertical/horizontal flex group), the internal structure and header can adapt orientation:
- When placed horizontally, panels map items side-by-side.
- When placed vertically, content stacks down.
*(Window & Application panels often act as the containers dictating this structure to their children).*

## Recursive Engine Groundwork (Flat Relational Pointers)
All nested tracking is done through flat relational pointers (`parentId`, `childrenIds`) within the `useWorkspaceState()` engine, mapping over a single flat record. This enables deep recursive rendering without catastrophic re-rendering loops for drag/drop operations.

---

## 4. GripRegistry (Single Source of Truth for Handles)
Grip handles are decoupled from hardcoded markup via `/src/toolkit/GripRegistry.tsx`:
- Developers can register custom grips using `globalGripRegistry.register({ id, name, render })`.
- Developers can remap variants globally via `globalGripRegistry.mapVariant('standard' | 'core' | 'window', gripId)`.
- Individual panel instances can specify `panel.state.gripType = 'custom-id'` in layout JSON.
- Handlers can be positioned in Titlebars, Headers, side gutters (`isSide`), or embedded within panel bodies.

---

## 5. Frameless Circular Radial Panels (`shape: 'circle'`, Toolkit Extended)
**Purpose:** Touch-first radial action dials, color wheels, and floating HUDs with 1:1 aspect ratio.
- Defined as standard panels with `panel.state.shape = 'circle'` (or rendered via `CirclePanel` in `/src/toolkit-extended/circle-panel/`).
- **Dual-State Transformation:**
  - **Floating:** Renders as a frameless circular HUD with radial item distribution ($360^\circ / N$), equidistant angle math, and locked 1:1 circular aspect ratio.
  - **Docked:** Seamlessly converts into a clean rectangular toolbar (`LinearToolbarBody`) without clipped corners or dead space in grid splits.
- **Two Alternative Header Looks:**
  1. `headerPlacement: 'top'`: Floating satellite pill header positioned above the circle with a `dots-2x3` grip handle. The container uses `overflow-visible` to prevent clipping.
  2. `headerPlacement: 'center'`: Unified header controls and `dots-2x3` grip handle positioned in the concentric center hub.
- **Touch Mode by Default:** Equipped with 400ms press-and-hold docking gating (`touchMode: true`), preventing accidental docking when tapping tools on touchscreens. Configurable via `touchMode={false}`.
