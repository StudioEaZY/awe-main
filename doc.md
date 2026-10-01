# Adaptive Workspace Engine (AWE): Architecture & User Guide

The **Adaptive Workspace Engine (AWE)** is an open-source, multi-window layout engine for desktop web applications (Tauri, Electron, React). It provides workstation-grade window docking, split pane dividers, floating viewports, tab stacking, and hierarchical nested panels.

---

## 🌟 The Core Law: Everything is a Panel

Every interface element in AWE is structurally a **Panel**. Complex creative suites (Photoshop, Blender, Unreal Engine) and IDEs (VS Code) are represented using the same recursive model.

### The 4 Panel Roles
1. **App Shell (`app-frame`)**:
   - Rigid root shell container representing the desktop application window or host OS frame.
   - Delegates window dragging to the native OS via `data-tauri-drag-region`.
   - Cannot be undocked or closed via DOM actions.
   - Hosts nested child panels (`parentId: 'app-root'`).
2. **Standard Panel (`standard`)**:
   - Tool and secondary windows (Console, Inspector, Toolbar, Layers).
   - Docks into layout zones (`left`, `right`, `bottom`) or floats freely in coordinate space.
   - Stacks into tab bars when dropped onto another panel.
3. **Group Window Panel (`window`)**:
   - Logical group container orchestrating multiple child panels as a single draggable unit with a group handle.
4. **Core Panel (`core`)**:
   - Static orientation, forced to fill and stretch (`flex-1 w-full h-full min-w-0 min-h-0`).
   - **Allows inward docking!** Inward drop zones (`top`, `bottom`, `left`, `right`, `center`) are active on `PanelBody` by default.

---

## 🏛️ The 3 Rigid Architectural Tiers

Dependencies flow strictly in one direction:

```
┌──────────────────────────────────────────────┐
│  Demos Layer (/src/demos/, /src/panels/)     │  Can import from BOTH Core & Extended
└──────────────────────▲───────────────────────┘
                       │
┌──────────────────────┴───────────────────────┐
│  Toolkit Extended (/src/toolkit-extended/)   │  Can import from Core; NEVER from Demos
└──────────────────────▲───────────────────────┘
                       │
┌──────────────────────┴───────────────────────┐
│  Toolkit Core (/src/toolkit/) - Baremetal    │  Can NEVER import from Extended or Demos
└──────────────────────────────────────────────┘
```

1. **Toolkit Core (`/src/toolkit/`) - Baremetal**:
   - Pure spatial geometry, window math, EventBus, SpatialTracker, and the 4 panel primitives.
   - **Zero-Bloat Rule**: No domain coupling, no demo presets, no hardcoded panel names.
2. **Toolkit Extended (`/src/toolkit-extended/`)**:
   - Productivity wrappers for rapid application integration (`AppFrame.tsx`, `PhotoshopFrame.tsx`).
   - No hardcoded domain panel names or app-specific business logic.
3. **Demos Layer (`/src/demos/` & `/src/panels/`)**:
   - Implementation layer hosting domain panels, interactive canvas elements, and workspace presets.

---

## 🧩 The 5 Decoupled Panel Primitives & Strict Heading Hierarchy

Every panel in `/src/toolkit/` is composed of 5 decoupled building blocks organized into a strict top-down heading arrangement:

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

### The 3 Headers & Strict Hierarchy
We have **exactly 3 headers** across all panels in AWE:
* **1. UpperHeader (`PanelTitlebar`)**: **OS-Level Window Titlebar**.
  - Houses window control buttons (minimize, maximize, undock, popout, close) and host window drag.
  - **Docked**: Strictly **HIDDEN** to avoid redundant OS headers.
  - **Floating**: **SHOWN** as the native OS titlebar.
* **2. Header (`PanelHeader`)**: **THIS IS THE TAB** (Do not create an extra/duplicate header for tabs).
  - **1. Shows up when tab is active** (`isTab: true` / tabbed mode).
  - **2. Is hidden when untabbed** (`isTab: false` / default untabbed state).
  - **3. When stacked, it transforms into the tab strip** (where multiple panels' headers form the tab strip to be selected, rearranged, or closed).
  - Supports configurable positions (`top`, `left`, `right`) without affecting body orientation.
* **3. Subheader (`PanelSubheader`)**: **Handles & Secondary Strips**.
  - Dedicated container for docking handles (`PanelHandle`), secondary toolbars, menus, and core strips.
  - Sits strictly between Header (2) and Body (5). Always rendered so docking handles remain accessible.
* **Universal Hierarchy**: **Header (2) ALWAYS goes before Subheader (3)** across all panel roles, including window containers.

1. **`PanelTitlebar` (`UpperHeader`)**: Houses window controls and move handles. Suppressed when docked.
2. **`PanelHeader`**: THIS IS THE TAB. Hidden when untabbed, active when tabbed. Transforms into the tab strip on stacking. Supports configurable tab positions (`top`, `left`, `right`). Managed via `TabManager` (`/src/toolkit-extended/TabManager.tsx`).
3. **`PanelSubheader`**: Dedicated container for secondary menus, action toolbars, docking handles, and core strips. Always sits below Header (Tabs) and above Body.
4. **`PanelHandle`**: Docking trigger hotspot (`onDockDragStart`). Allows docking, but **NOT undocking** by default (undocking belongs to titlebar controls or contextual menus). Visual textures are resolved dynamically from `GripRegistry`.
5. **`PanelBody`**: Pure content container with inward docking drop zones active for `core` panels.

---

## 🖱️ Desktop Titlebar Optimization & Handle Right-Click Menus

To eliminate titlebar clutter while preserving full desktop windowing power:

### 1. PanelHandle Right-Click Menus
The docking handle on any panel accepts right-click context events (`onContextMenu`). Right-clicking opens the portal-based `PanelContextMenu` (from `toolkit-extended`), offering:
- **Fast Fuzzy Search**: An auto-focused search input at the top allows instant typing to filter commands across top-level entries and nested submenus.
- **Submenu Tear-Off Handles**: Every flyout submenu includes a top dotted handle (`SubmenuTearOffHandle`). Clicking this handle clones the submenu into an independent floating tool palette.
- **Role-Aware Workflows**:
  - **Core**: Full-Screen modes (`Ctrl+Tab`, `Ctrl+Shift+Tab`), Independent Window popout, Fixed Width/Height lock toggles, Command Manager (`Shift+F12`).
  - **Standard**: Palette creation, Save/Load presets, Dynamic Content triggers, Icon mode/size adjustments, Grid column sliders, and Registry customization.
  - **Group Window**: Includes Handle Placement submenu (`Top`, `Left`, `Right`).
- **Central Icon Registry**: Unified via `src/toolkit-extended/iconRegistry.tsx` as a single source of truth with 1-3 line override capability via `setIconOverride(key, Component)`.
- **Window Actions**: Float/Undock, Snap to Layout, Fullscreen, Popout, Fold/Unfold, Orientation switcher, and Close.

The context menu automatically bounds itself within the browser viewport (`Math.min` clamp), responds to the `Escape` key, and dismisses on backdrop clicks.

### 2. Adaptive Panel Grip System & Baremetal GripRegistry
Every panel in AWE uses a tactile docking grip texture managed by the single source of truth: the **Baremetal GripRegistry** (`/src/toolkit/GripRegistry.tsx` & `/src/toolkit/PanelHandle.tsx`):
- **Standard Panels (`dots-2x3`)**: Compact 6-dot matrix (2 rows of 3 horizontal, or 3 rows of 2 vertical).
- **Group Window Panels (`full-width`)**: Dynamic 2-row dot matrix extending horizontally across the entire width with edge padding. As the panel expands, the number of dots increases dynamically (`Math.floor(usableWidth / unit)`) without scaling, distorting, or stretching. Paired with an ultra-conservative 16px subheader (`WindowHeader`), relying solely on the titlebar for moving/dragging.
- **Core Panels in Demo 3 (`hamburger`)**: 3-line stacked indicator (`-`, `-`, `-`) providing a clean tactile handle for workspace core regions.

#### How to Use & Customize the GripRegistry:
Developers are never locked into hardcoded handles:

```typescript
import { globalGripRegistry } from '../toolkit';

// 1. Register a completely custom visual handle style
globalGripRegistry.register({
  id: 'metal-ridges',
  name: 'Industrial Metal Ridges',
  description: 'Custom ridged grip texture for audio/hardware panels',
  render: ({ orientation, isEazy }) => (
    <div className="flex flex-col gap-0.5 px-1 py-0.5">
      <div className="w-3 h-0.5 bg-neutral-400 dark:bg-neutral-500 rounded" />
      <div className="w-3 h-0.5 bg-neutral-400 dark:bg-neutral-500 rounded" />
    </div>
  ),
});

// 2. Map a panel variant globally
globalGripRegistry.mapVariant('standard', 'metal-ridges');

// 3. Or override on a single panel instance in your layout JSON
const panel = {
  id: 'audio-master',
  title: 'Master Audio',
  variant: 'standard',
  state: {
    gripType: 'metal-ridges', // or 'dots-2x3', 'hamburger', 'full-width'
  },
};
```

### 3. The Panel Registry: Why Body Is Not a Blind Box
In AWE baremetal Core, "Body is a blank box by default" means the layout math remains strictly domain-agnostic without hardcoded markup. However, via the central `PanelRegistry` (`src/toolkit/PanelRegistry.ts`), every panel body is addressable:
- Standard and Window panels resolve their inner views from `globalPanelRegistry.get(panel.type)`.
- Core panels can expose inward docking zones or register primary canvas workspaces.
- Users and developers can browse the registry via **"Customize Palettes (View Registry)"** in the context menu to inspect, swap, or mount any registered tool dynamically into the workspace.

### 3. Standard Panels: Minimal Titlebars ('x' Only)
In active desktop workflows like EaZY Zoning (`zoningMode === 'eazy'` or `minimalControls: true`), Standard Panels leave **ONLY the `x` (close) button** in the titlebar. Secondary actions are cleanly tucked into the handle right-click menu, leaving maximum horizontal space for panel identity and clean aesthetics.

### 4. Core Panels: Dynamic Width Adaptation
Core Panels dynamically track their rendered container width using an active `ResizeObserver`:
- **Wide (`>= 220px`)**: Displays handle, title, `CORE` variant badge, undock button, and close button.
- **Medium (`140px - 219px`)**: Displays handle, truncated title, and close button (undock accessible via handle right-click).
- **Narrow (`< 140px`)**: Displays handle, compact title, and close button (text hidden if `< 90px` to guarantee zero wrapping).

---

## 🔌 The 3 Component Injection Pathways

AWE resolves panel content through 3 zero-friction pathways:

### 1. Direct Children Slot (Direct JSX)
```tsx
<PanelWrapper panel={panel}>
  <MyCustomWidget prop={value} />
</PanelWrapper>
```

### 2. Descriptor Component Slot (`panel.component`)
```tsx
const inspectorPanel: Panel = {
  id: 'inspector-1',
  type: 'inspector',
  title: 'Inspector',
  zone: 'right',
  component: () => <InspectorView refreshRate={500} />,
};
```

### 3. Global Panel Registry (`globalPanelRegistry`)
```tsx
globalPanelRegistry.register('console', ConsolePanel, 'standard');
```

### Content Precedence Cascade
`PanelBody` resolves content using this strict order:
1. Direct JSX Children
2. Component Prop
3. Descriptor Slot (`panel.component`)
4. Global Registry (`globalPanelRegistry.get(panel.type)`)
5. Custom Content Fallback (`panel.customContent`)
6. Unregistered Fallback UI

---

## 🚀 The 4 Demo Workspaces & Active Development Focus

Switch between workspaces via the Dev Hub (`Alt + Shift + M` or `Alt + Shift + D`):

1. **Demo 3: EaZY Zoning (`demo3`) — [DEFAULT & ACTIVE FOCUS]**:
   - **Primary development environment** under active refinement.
   - Rigid `AppFrame` desktop container with inward core docking on canvas, addressable node zoning, and multi-window child panels.
   - Preserves proportional split weights across window resizes.
2. **Demo 1: Classic IDE (`demo1`) — [LEGACY REFERENCE]**:
   - Multi-column desktop layout (`left`, `right`, `bottom`, `center`).
   - Historical reference layout for 4-zone peripheral column docking.
3. **Demo 2: Refined UI (`demo2`) — [CANVAS SANDBOX]**:
   - Canvas-first creative workstation with unconstrained floating tool windows and quick-action drawers.
4. **Demo 4: Component Injection & Slot Testing Lab (`demo4`) — [TEST LAB]**:
   - Interactive verification lab demonstrating all 3 component pathways, live slot inspection, coordinate metrics, and layout resetting.

---

## 🎯 Why Zoning Differs Across Demos

- **Peripheral 4-Zone (Classic IDE)**: Fixed screen boundaries (`left`, `right`, `bottom`, `center`).
- **Floating Spatial (Refined UI)**: Unconstrained absolute positioning and z-index ordering across canvas.
- **EaZY Zoning (Modern Desktop)**: Hierarchical, addressable node relationships (`A`, `B2`, `C1.3`). Splits maintain proportional weights rather than pixel fractions, and Core panels allow inward child splits.

---

## 🔄 The Refinement Workflow: Craft -> Extract -> Rinse & Repeat

1. **Craft in Demo**: Dial in UX, mouse tracking, drop feedback, and split behavior inside the default EaZY Zoning demo.
2. **Extract to Core/Extended**: Formalize pure spatial algorithms into `Toolkit Core` (`/src/toolkit/`) and reusable UI controls into `Toolkit Extended` (`/src/toolkit-extended/`).
3. **Rinse & Repeat**: Repeat for subsequent workspace features.

---

## 📐 Reference Architecture Blueprint (`/awe_Draft0/`)

The `/awe_Draft0/` directory is an immutable, **Reference-Only Architectural Blueprint**.
It contains the baseline algorithms for:
- Proportional BSP tiling tree (`tree.js`)
- EaZY Zoning node addressing (`zoning.js`)
- Continuous Voronoi drop inference (`dropMath.js`)
- Pure JSON state mutations (`reducer.js`)
- Direct-DOM splitter dragging (`Splitter.jsx`)

Active code does not import from `/awe_Draft0/`; active iterations occur in `/src/demos/demo3-eazy/` and graduate into `/src/toolkit/`.


---

## ⚡ Command & Tool Registry System ("Everything is a Registry")

In addition to "Everything is a Panel", the engine establishes a 3-tier registry architecture:
1. **`PanelRegistry` (Baremetal Core)**: Pure Baremetal catalog of panel implementations (`developer`, `user`, or `system` source, or custom `(string & {})`), declaring default roles, sizes, headers, and component constructors. Zero coupling to loaders or plugins.
2. **`PluginManager` (Toolkit Extended)**: Modular extension system managing third-party plugins (`AwePluginManifest`). Injects panel definitions into Core with `source: manifest.id` and registers commands into `CommandRegistry`, with runtime enable/disable toggles and clean lifecycle hydration.
3. **`CommandRegistry`**: Central catalog of executable actions, tools, objects, tags, and scripts. Supports fast filtering, category scoping, keyboard shortcut bindings, live execution, and drag-to-palette creation.
4. **`LayoutRegistry`**: Central store of factory layout presets and custom user arrangements, supporting non-destructive in-memory resets.

### Universal Registry Manager & Palette Customizer (`Shift + F12` / Context Menu "Customize Palette...")
The **Registry Manager** (`RegistryManagerModal.tsx`) is built strictly adhering to the Single Source of Truth ("Everything is a Panel") as a **Floating Demo 3 Core Panel** composed of the 4 Baremetal Primitives (`PanelTitlebar`, `PanelHandle`, `PanelHeader`, `PanelBody`):
- **PanelTitlebar**: Drag handle, window controls, title ("Registry Manager" / "Customize"), stats badge, and Look Switcher.
- **PanelHandle**: Tactile docking handle primitive enabling inward docking into workspace zones or undocking.
- **PanelHeader**: Integrated vertical and horizontal navigation tabs.
- **PanelBody**: Forced fill-and-stretch body hosting the active look.

Developers can switch effortlessly between **3 built-in looks**:

1. **Look 1: Classic (Cinema 4D Deep Inspector & Table)**:
   - Full technical data table detailing Command Name, Assigned Shortcut, Numeric ID, Origin, and Type documentation.
   - Top menu bar with **File**, **Edit Palettes** checkbox, **New Palette** trigger, and **Universal Separator** buttons (`Icon Separator`, `Group Separator`, `Fill Space`).
   - Search & filter bar with real-time Name search, Shortcut search, Origin dropdown, and Type dropdown.
   - Live shortcut assignment, restrict-to scope (`Tool Overwrite`, `Global`, `Viewport`, `Timeline`), and instant command execution.
   - Double-click to execute any tool or command.

2. **Look 2: Customize Grid (Affinity / Illustrator Desktop Style)**:
   - Left navigation sidebar with green app brand badge at the top and vertical navigation tabs (**Tools**, **Toolbar**, **Panels**) with active blue highlight.
   - **Subheading Bar**: Context prompt ("Drag your favorite items into the toolbar..."), search input, `Reset Toolbar` button, and display mode dropdown (`Icon only`, `Text only`, `Icon and text`).
   - **Toolbar Tab Body**: High-density list of toolbar items (Add, Advanced View Mode, Align, Align Bottom Edges, Align By Stars, Align Horizontal Centers, Align Left Edges, Align Right Edges, Align Top Edges, Align Vertical Centers, Alignment, Arrange, Assistant Settings) with draggable tool button clusters.
   - **Tools Tab Body**: Section-grouped tool tiles with adjustable columns (1 to 6) and fill-context toggle.
   - **Panels Tab Body**: Detailed list view format with panel icons, titles, role badges, descriptions, and workspace activation toggle switches.
   - **Bottom Footer**: Clean right-aligned `Close` button.

3. **Look 3: Studio Hybrid (Modern Workstation Architecture)**:
   - True to AWE's philosophy: a high-efficiency dual-pane workstation browser.
   - Left 60%: Interactive visual catalog with quick category chips, separators, and staged queue indicators.
   - Right 40%: Deep live Inspector showing full entity metadata, shortcut recorder, separator geometry adjustment, and live execution.
   - Bottom Staging Dock: Stage multiple tools and universal separators into a queue, name the palette, and spawn it as an independent floating palette.

### Standardized Numeric ID Allocation Schema (100k Blocks)
Commands and tools follow a structured 100,000-range numbering block schema:
- `1000000`–`1099999`: Core System & Workspace Operations (Reset Layout, Fullscreen, Registry Manager, Add Panels, Extensions)
- `1100000`–`1199999`: Core Panel Lifecycle (Minimize, Maximize, Float/Undock, Dock, Close, Duplicate)
- `1200000`–`1299999`: Universal Separators & Spacers (Icon Separator, Group Separator, Fill Space)
- `1300000`–`1399999`: Standard Edit & Canvas Actions (Undo, Redo, Cut, Copy, Paste, Delete)
- `1400000`–`1499999`: Viewport, Camera & Zoom Controls (Zoom In, Zoom Out, Zoom 100%, Zoom Fit, Wireframe, Grid)
- `1500000`–`1599999`: Alignment, Boolean & Toolbar Operations (Add, Advanced View, Align Left/Right/Top/Bottom/Centers, Alignment Matrix, Arrange, Assistant)
- `2000000`–`2999999`: Built-in Workspace Panels & Views (Viewport, Layers, Properties, Timeline, Assets, Console)
- `3000000`–`3999999`: Vector & Creative Tool Suite (Pen, Node, Fill, Knife, Shape Builder, Contour)
- `4000000`–`4999999`: Raster & Paint Tool Suite (Brush, Eraser, Eyedropper, Paint Bucket, Clone Stamp)
- `5000000`–`5999999`: 3D Modeling & Mesh Tool Suite (Model, Polygon, Extrude)
- `9000000`–`9999999`: Custom Plugins & User-Defined Extensions

### Serverless ID Collision Strategy & The Birthday Paradox
- **The Mathematical Reality**: Hashing into a $1{,}000{,}000$-slot integer range hits the Birthday Paradox at $n \approx \sqrt{2 \cdot 999{,}999 \cdot \ln 2} \approx 1{,}177$ registered items, where collision probability exceeds $50\%$.
- **Recommended 3-Layer Defense**:
  1. *Layer 1 (Canonical Durable Key)*: Vendor-namespaced string ID with machine-generated entropy fragment (`vendor-uuid:command`) generated at plugin scaffold time.
  2. *Layer 2 (Candidate Slot)*: Deterministic 32-bit FNV-1a hash projecting into the `9000000`–`9999999` range.
  3. *Layer 3 (Session Reconciler)*: In-memory linear probing against `numericIdMap` on registration, resolving collisions deterministically in runtime memory.
- **Persistence Guarantee**: Custom layouts and palettes serialize durable string `id`s; `numericId` is treated as a session-scoped sort and display cache.

### Developer Ergonomics (`useCommand`, `defineCommand`, `portActionMap`)
- **Auto-Derivation**: Developers write `useCommand({ name, execute })` with zero configuration.
- **Explicit Pinned Override**: Allows passing exact `id` (e.g. `'viewport:subdivide-mesh'`) and `numericId` (e.g. `3000105`) so future display name refactorings (e.g. "Subdivide Mesh" $\rightarrow$ "Smooth Subdivide") preserve permanent identity and backward compatibility with saved user layouts.

### Universal Layout Separators (`UniversalSeparator.tsx`)
Separators are a core layout primitive baked into Baremetal Core (`/src/toolkit/UniversalSeparator.tsx`) and registered in `CommandRegistry`:
- **`icon`**: Subtle 1px divider for compact tool grouping.
- **`group`**: Distinct 2-3px structural barrier separating functional clusters.
- **`fill`**: Flex expanding spacer that dynamically pushes trailing tools or controls to opposite window/palette edges.
- All separators accept dynamic orientation (`horizontal` or `vertical`), adjustable size/thickness, and margins.

Context menus on all panel handles offer **"Customize Palette..."** to open the Registry Manager directly.

### Extensions & Plugins Proposal (`/src/toolkit-extended/proposals/plugins/`)
- **Architecture as a Choice**: AWE defaults to direct zero-plugin registry calls. The plugin manifest system is isolated as an optional proposal pattern for applications building third-party addon marketplaces (like Blender Addons or VS Code Extensions).
- **Zero-Coupling Guarantee**: Core treats all registered panels and commands as first-class citizens regardless of whether they originate from direct code or plugin manifests.

### Instant In-Memory Layout Reset (`Ctrl + Alt + R`)
- Restores active layouts to factory presets instantly in-memory without requiring full browser reloads.
- Accessible from the desktop right-click context menu, the AppFrame menu bar (`Layout`), and global keyboard shortcuts.

---

## 🛠️ Developer Suite & Shortcuts

- **`Shift + F12`**: Open Universal Registry Manager & Palette Customizer (Classic, Customize Grid, and Studio Hybrid looks).
- **`Shift + F10`**: Open Extensions & Plugins Manager (inspect loaded plugins, toggle modules).
- **`Ctrl + Alt + R`**: Instant in-memory layout reset to factory preset.
- **`Alt + Shift + P`**: Open Panel Creator catalog.
- **`Alt + Shift + M`**: Open the Dev Hub Modal (Shortcuts, Demo Switcher, Architecture Docs, and Storage Inspector).
- **`Alt + Shift + D`**: Quick Demo Switcher.
- **`Alt + Shift + H`**: Architecture Documentation Viewer (in-app reader for all 14+ documentation guides).
- **`Escape`**: Dismiss any open developer modal or dialog.
- **Floating Dev Pill**: Anchored to screen corners; provides one-click access to Dev Hub and Docs.
- **Standalone Documentation**: View full documentation standalone at `/docs.html`.

---

## 🌐 Google-Led Modern APIs & Transitions

- **Scoped View Transitions**: Switching between demos triggers native `document.startViewTransition` when supported, smoothly transitioning layout states with CSS view transition names and seamless fallbacks.
- **Scroll & Spatial Layouts**: Modern CSS container queries, subgrid alignment, and smooth scroll animations.

---

## 📜 Mandatory Documentation Contract

Developer-facing documentation is a first-class living contract matching the codebase line-for-line. After every prompt or change where any engine invariant, primitive, slot model, spatial zoning, layout store, or demo is modified or added, all corresponding developer documentation in `/docs/` and `/src/dev/docs/docData.ts` must be updated immediately.
