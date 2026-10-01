# The Single Source of Truth: Panel Specification

## 🌟 The Core Law
**Everything is a Panel!**
Every docking system ever made can be replicated by the Adaptive Workspace Engine (AWE) to ~90% completeness with minimal effort, because every element is represented by this single truth.

---

## 🏛️ The 4 Panel Roles

| Role | Variant / Type | Sizing & Orientation | Docking Behavior | Stacking / Grouping |
| :--- | :--- | :--- | :--- | :--- |
| **1. App Shell** | `app-frame` | Rigid root shell; fills viewport | Outer container; no outward docking. Native OS drag (`data-tauri-drag-region`). | Hosts root child panels |
| **2. Standard Panel** | `standard` | Dynamic flex / proportional; allows `col` or `row` | Outward docking enabled; docks into any layout zone. | Stacks into tabs on drop |
| **3. Group Window Panel** | `window` | **Strict vertical column flexbox pointing up** (`orientation: 'col'`); alternative aesthetic handle | Can be an explicit panel or programmatically added on certain docks. Group handle. | Manipulates multiple grouped panels as 1 |
| **4. Core Panel** | `core` | **Strict vertical column flexbox pointing up** (`orientation: 'col'`); **forced to fill/stretch** | **Allows inward docking!** Inward drop zones active on Body by default. | Can stack or host inward docked children |

---

## 📑 Latent Tab / Stack Capability
**Every panel is by design a tabbed panel—just not initialized.**
* A tab is simply a `PanelHeader` creating an identity and a place where other panels can stack (`Stack`, not `Group`).
* When another panel drops into the center of a panel, they form a stack of tabs.
* You can decide whether stacked panels remain a pure tab stack or upgrade into a `Group Window Panel` with a dedicated group handle (top, bottom, left, right).

---

## 🧩 What Makes Up a Panel (The 5 Primitives)

In the baremetal core (`/src/toolkit/`), every panel is strictly composed of 5 decoupled, interchangeable primitives organized in a strict top-down hierarchy:

```
┌────────────────────────────────────────────────────────┐
│ 1. TITLEBAR   [Drag / Move Handle & Window Controls]   │  <- Houses all control-buttons; host OS drag
├────────────────────────────────────────────────────────┤
│ 2. HEADER     [Reserved for Tabs: Tab Identity]        │  <- Reserved for tabs; ALWAYS before Subheader!
├────────────────────────────────────────────────────────┤
│ 3. SUBHEADER  [Menus, Toolbars, and Docking Handles]   │  <- Where handles and contextual strips live
├────────────────────────────────────────────────────────┤
│ 4. HANDLE     [Docking Trigger Hotspot - Not Undock]   │  <- Usually in subheader; docking only
├────────────────────────────────────────────────────────┤
│ 5. BODY       [Pure Content Box]                       │
│    └── (Core Only): Inward Docking Zones               │  <- Fills/stretches; inward drop zones by default
└────────────────────────────────────────────────────────┘
```

### Strict Arrangement Rule: Header ALWAYS Precedes Subheader
* **Default Order**: `Titlebar` -> `Header` (Tabs) -> `Subheader` (Handles) -> `Body`.
* **Universal Rule**: Even in window panels (`variant: 'window'`), the Header (tabs) strictly precedes the Subheader (handles).
* **Titlebar**: Window controls (Minimize, Maximize, Undock, Popout, Close) live exclusively here.
* **Header**: Reserved for tabs. Even when a panel is single, it has latent tab capability ready to accept dropped panels into a tab strip.
* **Subheader**: Reserved for grips, docking handles, and secondary tool ribbons. Sits below the tabs.

### 1. Titlebar (`PanelTitlebar`)
* **Default Behavior**: Houses all control-buttons and window move drag handles (minimize/collapse, maximize/fullscreen, undock, popout, close).
* **Flexibility**: Can sit atop the panel, be replaced by Header, or unify with Header. In `app-frame`, it delegates window dragging to the native host OS via `data-tauri-drag-region`.

### 2. Header (`PanelHeader` & `PanelTabStrip`)
* **Default Behavior**: **Reserved for tabs**. It lives directly below the Titlebar.
* **Latent Tab Design**: Inactive by default on single panels, but every panel supports converting to tabs. When 2 or more panels stack (via inward center docking or context action), their headers form the `PanelTabStrip`.
* **Docking & Reordering**: Allows easy inward docking onto tabs and drag-to-reorder between tabs.
* **Flexibility**: Can double as a handle (`doublesAsHandle={true}`). Developers can configure tabs to be always active, active on condition, or triggered via context menu.

### 3. Subheader (`PanelSubheader`)
* **Default Behavior**: Houses secondary menus, toolbars, handles, and core action strips.
* **Position**: Sits cleanly below Header and above Body.
* **Flexibility**: Can be oriented horizontally or vertically (`orientation="row" | "col"`).

### 4. Handle (`PanelHandle`)
* **Default Behavior**: Initiates docking (`onDockDragStart`). **Allows docking, but NOT undocking by default**.
* **Registry-Driven**: Renders visual textures from `GripRegistry` (`dots-2x3`, `hamburger`, `full-width`, or custom registered grips).
* **Placement**: Usually resides in the Header or Subheader.
* **Separation**: Undocking belongs strictly to Titlebar controls or contextual actions, never the docking handle.

### 5. Body (`PanelBody`)
* **Default Behavior**: A clean, un-opinionated box hosting panel contents.
* **Component Injection / Slot Model**:
  Content can be provided via 3 zero-friction pathways:
  1. **Direct JSX Children Slot**: `<PanelWrapper panel={panel}><MyCustomContent /></PanelWrapper>` or `<PanelBody panel={panel}><MyCustomContent /></PanelBody>`.
  2. **Descriptor Slot**: `panel.component` on the `PanelDescriptor` object (either a React component function or a JSX element).
  3. **Global Registry**: `globalPanelRegistry.register(type, Component)`.
* **For Core Panels**:
  * Static orientation forced to fill and stretch (`flex-1 w-full h-full min-w-0 min-h-0`).
  * **Inward Docking Zones**: Automatically exposes the 5 inward docking target zones (`top`, `bottom`, `left`, `right`, `center`) when any other panel is being dragged.

---

## 🎨 The 5 Header Variants (`panel.headerVariant`) & HeaderRegistry

Every panel can declare its header behavior via `headerVariant`:

1. **`default`**: Full 3-header pipeline (`PanelTitlebar` when floating, `PanelHeader` when stacked/tabbed, `PanelSubheader` + `PanelHandle` when docked).
2. **`unified`**: Single compact 24px toolbar row combining move drag, docking grip, and quick close.
3. **`app-shell`**: Dedicated root application shell container (`app-frame`). Suppresses internal headers in favor of host OS window titlebar and app menu bar.
4. **`custom`**: Developer bespoke injection. Suppresses default headers so custom React header components can be mounted.
5. **`none`**: Headless borderless canvas. Suppresses all header chrome for pure content viewports.

### Header Variant Registry (`globalHeaderRegistry`)
Located at `/src/toolkit/PanelHeaders.tsx`. Allows registering custom header layout variants globally via `globalHeaderRegistry.register()`.


