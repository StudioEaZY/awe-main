# UBIQUITOUS LANGUAGE & TOOLKIT COMMANDS

This document establishes the ubiquitous language (Domain-Driven Design terminology) and explicitly lists the layout toolkit's commands, actions, object structures, and spatial operations so that any AI agent or developer can precisely understand how to extend and manipulate the Adaptive Workspace Engine (AWE).

---

## 1. Domain Terminology

* **Panel**: The atom of the UI. Everything inside AWE is a Panel. Panels can hold widget content, have a `type` registered in the `PanelRegistry`, and exist in a `zone`.
* **Registry (`PanelRegistry`)**: A global singleton where panel component classes/functions are registered by string reference (e.g., `viewport`, `app-frame`) alongside their categorical `PanelCategory` (e.g., `core`, `standard`).
* **Panel Roles & Variants (`PanelVariant`)**: AWE enforces behavior based on 4 primary Panel Roles:
  1. **Core (`core`)**: The baseline fill/stretch panel (e.g., Viewport). Core panels strictly lock to a vertical column flexbox layout pointing up (`orientation: 'col'`), never allowing orientation shifts. Forced to fill/stretch and expose inward drop zones (`top`, `bottom`, `left`, `right`, `center`) on their body by default.
  2. **Standard (`standard`)**: Action-oriented or secondary panels (e.g., Console, Toolbar, Quick Actions, Inspector). Stacks into tabs on drop and supports dynamic orientation (`col` or `row`).
  3. **App Shell (`app-frame`)**: Rigid root shell container holding nested panels (`parentId: 'app-root'`). It cannot be docked or closed, and delegates window dragging to the native OS via `data-tauri-drag-region`.
  4. **Group Window (`window`)**: Explicit or programmatic grouping container orchestrating multiple child panels. Strictly locked to a vertical column flexbox layout pointing up (`orientation: 'col'`), with an alternative aesthetic handle preserved. Child panels nested inside are independently laid out.
* **Zone (`ZoneType`)**: The physical mapping string where a Panel resides (`left`, `right`, `bottom`, `top`, `center`, `floating`).
* **SpatialTracker (`SpatialTracker`)**: Background service monitoring HTML element hitboxes via `getBoundingClientRect()`. Used to evaluate spatial drag-and-drop drop-zones cleanly independent of React re-renders.
* **EventBus (`EventBus`)**: The internal event streaming bus available via `WorkspaceContext`. Allows deeply nested panels to broadcast system events or data without prop-drilling or large contexts.

---

## 2. Core Spatial & Structural Operations

To eliminate ambiguity across the engine, the 10 fundamental spatial operations are strictly distinguished as follows:

| Concept | What It Is | What It Is NOT | Codebase Representation |
| :--- | :--- | :--- | :--- |
| **Stacking** | Layering two or more panels into the same spatial container sharing tabs (`PanelHeader`). Each tab retains independent identity, state, and content. | NOT Grouping (no group window wrapper) and NOT Splitting (no gutter divider). | `panel.state.tabs` (`TabItem[]`), `panel.state.activeTabId`, `TabManager.ts`. |
| **Docking** | Snapping a floating panel into a deterministic spatial zone (`left`, `right`, `bottom`, `top`, or inward leaf node). | NOT Floating (which uses unconstrained coordinates) and NOT Splitting (which subdivides a container). | `zone: ZoneType`, `handleDropToZone`, `handleDockFloatingPanel`, `DropZoneOverlay.tsx`. |
| **Grouping** | Orchestrating multiple distinct child panels as one unified window container (`variant: 'window'`) sharing a single group handle. | NOT Stacking (which alternates visible tabs) and NOT Docking (which assigns a zone). | `panel.variant === 'window'`, `panel.childrenIds`, `PanelNestedContainer.tsx`. |
| **Splitting** | Dividing a single container or spatial leaf into two adjacent sub-regions along an axis (horizontal or vertical) separated by a resize gutter. | NOT Docking (docking targets zones; splitting generates dual addressable nodes). | `UniversalSeparator.tsx`, `isSplit: true`, `direction: 'row' \| 'col'`, `tree/layoutTree.ts`. |
| **Floating** | Detaching a panel from the static layout grid into an unconstrained 2D coordinate space with free drag, corner resize, and z-index layering. | NOT Docked (does not occupy grid slots). | `zone: 'floating'`, `floatingPos: FloatingPosition`, `FloatingWindow.tsx`. |
| **Peeling** | Extracting an individual active tab out of a multi-tab stack via its grip handle (`PanelHandle`) to dock or float independently without moving the rest of the stack. | NOT Moving (moving drags the entire container via the OS Titlebar). | `TabManager.createPeeledTabPanel`, `triggerGripDockDrag`, `peeledFrom: { containerId, tabId }`. |
| **Inward Docking** | Docking directly into another panel's body area via directional compass targets (`top`, `bottom`, `left`, `right`, `center`). | NOT Peripheral Docking (which targets outer edges of the entire layout). | `allowInwardDocking`, `PanelBody.tsx`, `DropZoneOverlay.tsx`. |
| **Anchoring & Pinning** | Fixing a panel to a viewport edge with minimized footprint or slide-out drawer tray behavior. | NOT Floating (anchors remain edge-bound). | `panel.isCollapsed`, `panel.collapseMode`, `PanelWrapper.tsx`. |
| **Tiling & Zoning** | Addressable structural node layout maintaining proportional weights across sibling panes. | NOT Free-form floating canvas. | `EaZYZoning.tsx`, `ZoningRegistry.ts`. |
| **Popout** | Extracting a panel into an isolated external browser window via `window.open` and cross-window IPC. | NOT Internal DOM floating. | `onPopout`, `window.open`. |

---

## 3. Chrome Primitives: Upper Titlebar vs Tab Strip vs Grip Handle

AWE enforces a strict division of responsibility across chrome elements:

1. **`PanelTitlebar` (OS-Level Upper Bar)**:
   - Houses window control buttons (minimize, maximize, close) and moves the entire window container across the screen.
   - Visible when floating (`isFloating: true`); strictly hidden when docked.
2. **`PanelHeader` (Tab Strip)**:
   - Houses individual tab pills when stacked (`isTab: true`).
   - Dragging a tab horizontally/vertically reorders tabs within the stack (`TabManager.reorder`).
3. **`PanelHandle` (Grip Hotspot)**:
   - Initiates docking drag.
   - **Peel Invariant**: When used on a multi-tab stack (`tabs.length > 1`), the grip handle **peels and docks ONLY the currently active tab**, leaving remaining tabs in the stack container undisturbed.

---

## 4. Single-Tab Stack Resolution Rules

When an active tab is peeled from a stack leaving only 1 tab in the source container, the engine resolves the container deterministically based on **creation source** and **spatial state**:

### Rule 1: Automatic Stacks (`stackSource: 'auto'` or `isAutoStack: true`)
- Generated whenever panels are stacked by drag-and-drop or via the *"Add New Tab to Stack"* action.
- **If Floating**: Immediately auto-resolves into a regular standard panel (`isTab: false`, tabs array dissolved). The tab strip disappears and the window becomes a clean standard panel.
- **If Docked**: **Remains a tabbed panel while docked** (`isTab: true`, single tab retained, `pendingAutoResolveOnFloat: true`). If the user later undocks this panel to float, it automatically resolves to a regular panel.

### Rule 2: Manual Stacks (`stackSource: 'manual'`)
- Generated exclusively when a single panel is explicitly converted into a tab container by the user (via context menu *"Convert to Tab"*).
- The container **remains a tabbed panel in all cases** (both docked and floating), respecting the user's explicit intent to maintain a tabbed container.

---

## 5. Core Toolkit Commands & Actions

The AWE provides a concrete list of state-mutating actions, exposed via `useWorkspace().actions` or the `useWorkspaceState` hook exports.

### Action Commands
* **`onStartResizing(e, zone)`**: Initializes global mouse tracking for dynamic width/height dragging of structural layout zones (left, right, bottom).
* **`onPanelDragStart(e, panel)`**: Invoked when the user mousedowns on a Docking Hotspot. Registers the panel in global state as the `draggedPanel` and initiates ghost overlays.
* **`onDropToZone(zone)`**: Completes a drag operation. Finds the `draggedPanel`, changes its `zone` to the target, wipes its `floatingPos`, and normalizes layout splits.
* **`onDockFloatingPanel(id, zone)`**: Directly commands a specific panel by ID to dock into a structural zone (same mechanics as dropping).
* **`onUndockPanel(id, clientX, clientY, width, height)`**: Extracts a panel from the structural grid. Assigns it `zone: 'floating'`, resolves single-tab auto-stacks if applicable, and applies a new `FloatingPosition` geometry.
* **`onPopout(id, width, height)`**: Evicts a panel entirely from the local DOM. Generates a new `window.open` instance and passes the panel configurations via URL params.
* **`onToggleFullScreen(id)`**: Visually maximizes a panel over all other contents while keeping it inside the DOM. Sets `isFullScreen` flag.
* **`onToggleCollapse(id)`**: Collapses a panel into its minimalist state (e.g., `icon-only` or `header-only`) if supported by its `collapseMode` configuration.
* **`onUpdateFloatingPos(id, updates)`**: Granular mutation of `x`, `y`, `width`, or `height` values for a floating window. Fired continuously during window move/resize operations.
* **`onClosePanel(id)`**: Permanently tears down the panel by removing it from the Active Panel array.
* **`onCancelDock(reason)`**: Aborts an active dock drag operation and restores the panel to its exact starting state.

### Layout State Commands
These commands are tied to Workspace Presets and Demos:
* **`handleSelectLayout(layoutId)`**: Restores an entire workspace state from the LocalStorage cache or system defaults.
* **`handleSaveActiveLayout(name)`**: Serializes the current `Panels[]` configurations and geometries into LocalStorage as a custom user preset.
* **`handleDeleteActiveLayout(id)`**: Purges a custom layout from LocalStorage.
* **`handleCreateCustomPanelOnFly(title, markdown?)`**: Instant instantiation of a generic markdown/scratchpad floating panel.
* **`handleCreateTemplatePanel(title, variant, type, headerVariant)`**: Spins up specific layout mockups.
* **`handleUpdatePanel(id, updates)`**: Performs partial generic state merges logic inside `panel.state` properties.
