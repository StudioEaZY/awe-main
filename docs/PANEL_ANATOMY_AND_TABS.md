# Architecture: Panel Anatomy, Primitives & Tab Strip

In the Adaptive Workspace Engine, **developers are handed building blocks, not finished products**. Every primitive can be individually selected, styled, repositioned, or swapped for another.

---

## 🌟 The 5 Decoupled Primitives & Strict Heading Hierarchy

Every panel in the Baremetal Core (`/src/toolkit/`) is composed of 5 decoupled primitives organized in a strict top-down heading arrangement:

```
┌────────────────────────────────────────────────────────┐
│ 1. TITLEBAR   [Drag / Move Handle & Window Controls]   │  <- Houses all control-buttons; host OS drag
├────────────────────────────────────────────────────────┤
│ 2. HEADER     [Reserved for Tabs: Tab Identity]        │  <- Reserved for tabs; ALWAYS before Subheader!
├────────────────────────────────────────────────────────┤
│ 3. SUBHEADER  [Menus, Toolbars, and Docking Handles]   │  <- Where handles and contextual strips live
├────────────────────────────────────────────────────────┤
│ 4. HANDLE     [Docking Trigger Hotspot - Not Undock]   │  <- Renders textures via GripRegistry
├────────────────────────────────────────────────────────┤
│ 5. BODY       [Pure Content Box]                       │
│    └── (Core Only): Inward Docking Zones               │  <- Fills space; inward drop zones
└────────────────────────────────────────────────────────┘
```

### Strict Heading Hierarchy: UpperHeader (1) -> Header/Tabs (2) -> Subheader (3)
* **1. UpperHeader (`PanelTitlebar`)**: Houses OS control buttons and host window drag.
  - **When Docked**: Strictly **HIDDEN** to avoid redundant headers.
  - **When Floating**: **SHOWN** as the native OS window titlebar.
* **2. Header (`PanelHeader`)**: **Reserved for tabs**. Sits below Titlebar and strictly above Subheader.
  - **When Untabbed**: **HIDDEN** by default (`!panel.state?.isTab`).
  - **When Tabbed**: **SHOWN**, rendering the tab header.
* **3. Subheader (`PanelSubheader`)**: Dedicated container for secondary menus, action toolbars, and docking handles (`PanelHandle`).
  - **When Docked**: **SHOWN**, rendering the docking handle (`PanelHandle`) with its role-mapped grip.
  - **When Floating**: **SHOWN**, providing the docking handle (`PanelHandle`) alongside the window's upper titlebar.
* **Universal Rule**: Even in window panels (`variant: 'window'`), the Header (tabs) strictly precedes the Subheader (handles).

---

### 🛡️ Control Button Ownership Cascading Hierarchy (`resolveControlHost`)

To guarantee zero duplicate buttons across floating and docked views, control button ownership is governed by a strict cascading priority:

```
Priority 1: Titlebar  ──(If floating / active)──> Hogs all controls. Lower primitives suppress buttons.
    │ (if absent)
Priority 2: Subheader ──(If docked / active)────> Subheader hosts controls on trailing edge.
    │ (if absent)
Priority 3: Header    ──(If no subheader)───────> Controls sit at trailing edge of tab strip.
    │ (if absent)
Priority 4: Grip      ──(Fallback)──────────────> Controls accessible via HotspotContextMenu.
```

- **Single Source of Truth (`PanelControls`)**: Buttons (Fullscreen, Popout, Undock/Dock, Collapse, Close) are derived once from panel constraints (`closable`, `collapsible`, `popoutable`, `undockable`, `fullscreenable`) and active callbacks.
- **Configurable Control Filtering (`controlFilter`)**: Selective rendering via `controlFilter?: ControlButtonId[]` or `panel.state.controlFilter = ['close']`. Enables unified headers to render only the `X` button while allowing other headers to render full or custom subsets.
- **Invariant**: Only the designated winning host renders `PanelControls`. Lower primitives automatically suppress duplicate controls.
- **Registry Manager Normalization**: Receives zero special-casing; it is treated strictly like any other core panel in the engine.


---

## 1. Titlebar (`PanelTitlebar` / `UpperHeader`)
* **Default Behavior**: Houses all control buttons (minimize, maximize, undock, popout, close) and provides the window move drag handle.
* **Flexibility**: Can sit atop the panel, be unified with Header, or be hidden in favor of custom chrome. In `app-frame`, it assigns `data-tauri-drag-region` to delegate drag interactions to the native OS window manager.

---

## 2. Header (`PanelHeader` & `TabManager`)
* **Reserved for Tabs (Primitive 2)**: The Header is explicitly reserved for tab identity and tab strips. It lives directly below the Titlebar and strictly above the Subheader.
* **Latent Tab Capability**: Inactive by default on individual panels (`isTab: false`), but **every panel natively supports converting to tabs**.
  - **Single Tab Mode (`panel.state.isTab = true`)**: `PanelHeader` renders the single tab identity header.
  - **Tab Strip Mode (`panel.state.tabs`)**: `PanelHeader` renders the full multi-tab strip with active tab highlighting, tab close buttons, and real-time drag-and-drop tab reordering.
* **Configurable Tab & Handle Positions (`top`, `left`, `right`, `bottom`)**:
  - Configured via `panel.state.tabPosition` and `panel.state.handleLocation`.
  - Tab position (`tabPosition`) targets the container edges (`top`, `bottom`, `left`, `right`), rendering the `PanelHeader` tab strip along the specified boundary of the panel container.
  - When docked to vertical edges (`left` or `right`), `PanelHeader` formats tabs as a slim vertical spine (`w-[28px]`, vertical writing mode, rotated text) stacked top-to-bottom with horizontal dividers.
  - Window handle location (`handleLocation`) targets container edges (`top`, `bottom`, `left`, `right`). When positioned vertically, the dynamic `full-width` grip automatically tracks container height via ResizeObserver and calculates vertical dot matrices that span the full container height.
  - Body contents are isolated from layout shifts: only the header orientation and outer container flex direction adapt, avoiding full body re-renders.
* **Dual-Tier Tab Architecture**:
  - **Toolkit Core (`/src/toolkit/TabManager.ts`)**: Pure mathematical shifting (`reorderTabArray`), active tab resolution, target-index stack insertion (`TabManager.stackPanels`), and atomic state transitions via `AweStore`.
  - **Toolkit Extended (`/src/toolkit-extended/TabManager.tsx`)**: High-level visual orchestrator that renders tabbed panels in any leaf, window bar, or floating palette.
* **Imperative 120Hz Sortable Reordering & Exact-Index Insertion**:
  - **Direct Pointer Capture & Zero Churn**: Like Splitter resizing, tab strip reordering caches bounding boxes at drag initiation and shifts sibling tabs directly via CSS `transform: translate3d(...)` with cubic-bezier easing. No React component re-renders fire during active pointer motion.
  - **Atomic Commit on Release**: Sibling transforms clear instantly on pointer release and the target index is committed to the state reducer in a single atomic transaction.
  - **Exact Index Drop Support**: Docking over tabbed center zones supports `data-tab-index` positioning, allowing dragged tabs or external panels to splice directly into any slot in the tab array rather than appending blindly to the end.
* **Stacking vs. Grouping**:
  - **Stacking (`Stack`)**: Multiple panels occupy the same spatial footprint, toggled via `PanelHeader` tabs. Only one active panel is visible at a time.
  - **Grouping (`Window`)**: An envelope container (`variant: 'window'`) tiling multiple simultaneously visible child panels with a unified group titlebar.

```typescript
import { TabManager as CoreTabManager } from './toolkit';
import { TabManager } from './toolkit-extended';

// Toolkit Extended: Visual tab strip component
<TabManager
  panel={activePanel}
  position="top"
  showAddButton={true}
  onAddTab={() => console.log('Add tab')}
/>

// Toolkit Core: Pure data operations with optional targetIndex
CoreTabManager.reorder(panel, fromIndex, toIndex, (panelId, updates) => {
  console.log(`Updated tabs for panel ${panelId}:`, updates.state.tabs);
});

// Stacking with exact target index insertion
CoreTabManager.stackPanels(targetPanel, sourcePanel, onUpdate, onCloseSource, targetIndex);
```

---

## 3. Subheader (`PanelSubheader`)
* **Default Behavior**: A dedicated container for secondary menus, action toolbars, docking handles, and core strips.
* **Position**: Sits cleanly below the Header (Tabs) and directly above the Body.
* **Flexibility**: Supports horizontal and vertical orientations (`orientation="row" | "col"`).

---

## 4. Handle (`PanelHandle`)
* **Default Behavior**: Initiates docking (`onDockDragStart`). **Allows docking, but NOT undocking by default**.
* **Separation of Concerns**: Undocking belongs strictly to the Titlebar buttons or right-click context menu, never to the docking handle.
* **GripRegistry Single Source of Truth**:
  * Does not lock developers into hardcoded SVG or CSS dots.
  * Resolves handle textures through `globalGripRegistry` (`dots-2x3`, `hamburger`, `full-width`, or custom registered grips).
  * Can be placed in Header, Subheader, or alongside titles.

---

## 5. Body (`PanelBody`)
* **Default Behavior**: Pure content box rendering panel payloads.
* **Component Injection Pathways**:
  1. **Direct JSX Children Slot**: `<PanelWrapper panel={panel}><MyContent /></PanelWrapper>`.
  2. **Descriptor Slot**: `panel.component` on the `PanelDescriptor` object.
  3. **Global Registry**: `globalPanelRegistry.register(type, Component)`.
* **Inward Docking (Core Only)**:
  * Automatically exposes the 5 spatial drop zones (`top`, `bottom`, `left`, `right`, `center`) when any other panel is dragged over its body.

---

## 🧩 GripRegistry: Central Catalog for Handle Styles

Located in `/src/toolkit/GripRegistry.tsx`:

```typescript
import { globalGripRegistry } from '../toolkit';

// Register custom grip handle
globalGripRegistry.register({
  id: 'accent-pill',
  name: 'Accent Pill Grip',
  render: ({ orientation }) => (
    <div className="w-6 h-1 rounded bg-sky-500 hover:bg-sky-400 cursor-grab" />
  ),
});

// Map variant globally
globalGripRegistry.mapVariant('standard', 'accent-pill');
```

---

## ✂️ Submenu Tear-Off Handles, ContextMenuRegistry & Palette Generation

Desktop context menus in Toolkit Extended (`PanelContextMenu`) support tearing off nested submenus into independent floating tool palettes governed by `ContextMenuRegistry` (`/src/toolkit-extended/ContextMenuRegistry.ts`):

* **Single Source of Truth (`ContextMenuRegistry`)**: Manages app-level tear-off defaults, custom sections, and menu item providers (`getDefaultVariant()`, `getDefaultHeaderVariant()`, `getDefaultGripType()`).
* **Zero-Overhead Tactile Grip**: Submenu headers render the dynamic `full-width` 2-row dot matrix handle via `globalGripRegistry` using native SVG pattern tiling, eliminating layout calculation lag and `ResizeObserver` overhead across all menu widths.
* **Role & Header Resolution**: Tearing off a submenu instantiates a **Standard Panel** (`variant: 'standard'`) with the app's configured standard header (e.g. `headerVariant: 'unified'` in Demo 3). Developers can also customize individual items via `tearOffVariant` and `tearOffHeaderVariant` on `MenuItemDef`.
* **Faithful Content Body**: Content is rendered cleanly via `SubmenuPaletteBody` through the panel descriptor slot model (`panel.component`), preserving only the exact buttons, icons, labels, shortcuts, checked states, custom sliders, and dividers with zero unwanted body titles or framing banners.

---

## 🏛️ The 3 Distinct Panel Systems (`/src/toolkit-extended/systems/`)

The Toolkit Extended layer includes 3 decoupled panel layout system implementations that developers can switch between on demand or adopt as application defaults:

### 1. System 1: Unified Desktop (`system1-unified` - EaZY Default)
* **Standard Panels**: Single unified header row (`PanelHandle` + title + dynamic window controls up to 3 max based on available width, `X` always rendered).
* **Headroom-Aware Title Visibility**: Measures container width against the handle width and window control buttons. If available headroom is less than 50px, the title text is automatically suppressed to prevent clipping.
* **Zig-Style Orientation Handshake**: Synchronous request-reply event handshake (`awe:panel-orientation-req` -> target body calculates layout metrics -> emits `awe:panel-orientation-ack` with updated dimensions -> container applies new bounds atomically).
* **Tactile Corner Dot Resize Handle**: Custom 10-dot matrix SVG resize handle (`CornerDotResizeHandle`) providing responsive diagonal grab interaction.
* **Core & Window Panels**: Classic Titlebar when floating + Subheader with role-mapped grips (`hamburger` for Core, `full-width` for Window).

### 2. System 2: Decoupled Multi-Tier (`system2-classic`)
* **Standard Panels**: Traditional two-tier layout: floating `Titlebar` carrying window title and control buttons + docked `Subheader` carrying the compact handle.
* **Core & Window Panels**: Decoupled multi-tier with clear separation between host OS drag and internal panel docking hotspots.
* **Priority Cascade**: Titles and control buttons follow the non-redundant cascade and never duplicate between titlebars and subheaders.

### 3. System 3: Tab-First Stacking (`system3-tabfirst`)
* **Tabbed From Birth**: Every panel initializes with latent tab capability active (`isTab: true`).
* **Latent Groups & Stacking**: Dropping a panel onto another automatically promotes them to a clean tab strip with inline drag handles and quick tab switching.
* **High-Density Chrome**: Minimalist header footprint optimized for tool-dense workflows.

---

## ⚡ The Non-Redundant Priority Cascade Rule

To prevent duplicate titles and duplicate control buttons across stacked primitives (`Header`, `Titlebar`, `Subheader`), header renderers follow this strict priority cascade:

```
┌────────────────────────────────────────────────────────┐
│  1. Header (Tabs)               [HIGHEST PRIORITY]     │
│     - If tabbed: Tab label & tab close button active.  │
│     - Titlebar & Subheader titles are suppressed.      │
├────────────────────────────────────────────────────────┤
│  2. Titlebar (Floating Window)                         │
│     - If floating & non-unified: Shows panel title and │
│       window control buttons (up to 3 max, X fixed).   │
│     - Subheader title is suppressed.                   │
├────────────────────────────────────────────────────────┤
│  3. Subheader (Strip / Docked)  [FALLBACK PRIORITY]    │
│     - Only shows title if Header (tabs) AND Titlebar   │
│       are not displaying it, AND measured width has    │
│       sufficient headroom after handle & menus.        │
└────────────────────────────────────────────────────────┘
```

The same priority applies to **window control buttons**:
- If control buttons are displayed in `Header` or `Titlebar`, they are **never duplicated** in `Subheader` (accessible exclusively via right-click / context menu).

---

## 📜 Scrollbar Utilities (`.hide-scrollbar` & `.custom-scrollbar`)

To ensure tab strips, dense toolbars, and custom body canvases remain clean without unsightly scrollbars while preserving full scrollability:

* **Hide Scrollbars (`.hide-scrollbar`, `.hide-scrollbar-x`, `.hide-scrollbar-y`)**: Default on tab strips and compact containers. Hides scrollbars across all modern engines (Firefox `scrollbar-width: none`, WebKit `::-webkit-scrollbar { display: none }`, legacy `-ms-overflow-style: none`) while preserving scrolling along the chosen axis.
  - `.hide-scrollbar`: Both axes.
  - `.hide-scrollbar-x`: Horizontal tab strips (`overflow-x: auto; overflow-y: hidden`).
  - `.hide-scrollbar-y`: Vertical tab spines and side toolbars (`overflow-y: auto; overflow-x: hidden`).
* **Custom Scrollbars (`.custom-scrollbar`, `.custom-scrollbar-x`, `.custom-scrollbar-y`)**: Modern, minimal custom scrollbar utility with a 6px rounded thumb and transparent track (no heavy strokes or borders) adapting to light/dark mode accents.


