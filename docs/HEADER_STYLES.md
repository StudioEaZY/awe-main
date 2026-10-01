# Architecture: Everything is a Panel (Headers & Hierarchy)

In the Adaptive Workspace Engine, **everything is a Panel**. 
Whether it acts like a docked column, a floating window, or a detached OS window, it leverages the same internal recursive state.

## Core Header Philosophy

We supply three structural templates: `Core`, `Standard`, and `Window`. However, **these are not fixed boundaries**. They all accept the same generic `Panel[]` schema and can utilize unified behaviors.

### The 5 Header Variants
Every panel descriptor can configure its `headerVariant` property (`panel.headerVariant`):

1. **`default` (The 5-Primitive Pipeline):**
   - **UpperHeader (`PanelTitlebar`):** OS-level titlebar with control buttons (minimize, maximize, undock, popout, close). Strictly visible when floating, hidden when docked.
   - **Header (`PanelHeader`):** The tab surface. Visible when tabbed/stacked, hidden when untabbed.
   - **Subheader (`PanelSubheader`):** Houses the docking handle (`PanelHandle`) and secondary action strips.
   - **Handle (`PanelHandle`):** Docking hotspot with textures resolved from `globalGripRegistry`.
   - **Body (`PanelBody`):** Blank content container with inward docking targets on Core panels.

2. **`unified` (Compact Toolbar Bar):**
   - Combines moving, docking, and title into a single compact 24px toolbar row.
   - Dragging the general bar space **Moves** the floating window.
   - Dragging the explicit grip icon **Docks** the window into structural layout targets.

3. **`app-shell` (Root Application Shell):**
   - Dedicated variant for root desktop shells (`app-frame`).
   - Suppresses internal panel headers in favor of the host OS window titlebar (`data-tauri-drag-region`) and application menu bar.

4. **`custom` (Developer Bespoke Injection):**
   - Suppresses default header chrome to allow developers to inject arbitrary custom React header components or manual workspace controllers via hooks.

5. **`none` (Headless Canvas):**
   - Completely suppresses all header chrome, leaving a pure borderless content body (useful for embedded tool canvases, transparent viewports, or standalone widgets).

---

### 🛡️ Baremetal Direct Placement & Conflict Detection

In Baremetal Core (`/src/toolkit/PanelControls.tsx`), `<PanelControls />` is a pure React component placed directly into any titlebar, subheader, or custom container with **zero boilerplate or mandatory adapters**:

```tsx
import { PanelControls } from '@/toolkit';

// Direct placement in any custom header
export function MyCustomHeader({ panel, isFloating, onClose }: MyHeaderProps) {
  return (
    <div className="flex items-center justify-between p-2">
      <span>{panel.title}</span>
      <PanelControls panel={panel} isFloating={isFloating} onClose={onClose} />
    </div>
  );
}
```

#### Blind Structural Checks & Conflict Warnings
- If `host` is omitted, `<PanelControls />` renders directly.
- Standard Core primitives provide structural hosts (`host="titlebar"` for floating; `host="subheader"` for docked).
- If conflicting hosts mount simultaneously on the same panel in development, Core logs a non-blocking `console.warn`. Developers can silence this via `silent={true}` or `panel.state.suppressControlWarnings = true`.

---

## 🏛️ Extended Header Registry & Ready-to-Use Presets (`/src/toolkit-extended/headers/`)

Toolkit Extended provides ready-to-use desktop components and an opt-in hook (`useHeaderControls`) encapsulating the 2 common desktop presets:

1. **Preset 1: Standard Desktop (`<StandardDesktopHeader />`)**:
   - Floating windows display window control buttons in `UpperHeader` (titlebar).
   - Docked windows display control buttons on `PanelSubheader`.
2. **Preset 2: Compact Unified (`<CompactUnifiedHeader />`)**:
   - Single compact 24px toolbar row hosting controls, title, and docking handle directly.
   - Floating OS titlebar is suppressed.

```typescript
import { globalHeaderRegistry, StandardDesktopHeader, CompactUnifiedHeader, useHeaderControls } from '@/toolkit-extended';

// Register custom header variant in Extended
globalHeaderRegistry.register({
  id: 'studio-pro',
  name: 'Studio Pro Header',
  controlHost: 'subheader',
});
```


### Window Variant specific nuances
The `Window` panel represents a logical "envelope" usually grouping multiple widgets.
When a user wants an independent detachable OS Window (Popout Window), the core layout logic is still standard, it's merely spawned via `<ExternalLink />` or via code API which triggers `window.open` while retaining layout connection via `BroadcastChannel` or IPC.

## Global vs. Local Configuration
By default, the UI offers a General Use setup. However:
- **Global Edit:** You can override `PanelHeaderComponent` in `/src/toolkit/PanelHeaders.tsx` to uniformly change how all panels render.
- **Per-Panel Edit:** Set `panel.headerVariant` on creation to mix-and-match (e.g., A floating video player uses `unified`, but a complex code editor utilizes `default` split-headers).

---

## Right-Click Context Menus & Titlebar Optimization

To eliminate titlebar bloat on desktop layouts, AWE delegates secondary and windowing commands to **Right-Click Context Menus on Panel Handles**:

### 1. PanelHandle Right-Click Trigger
The baremetal `PanelHandle` primitive supports `onContextMenu`. Right-clicking a handle opens a clamped desktop popup menu featuring:
- **Fast Fuzzy Search**: Auto-focused by default, enabling instant keyboard filtering across all actions and nested submenus.
- **Submenu Tear-Off Handles**: Every flyout submenu includes a top dotted handle (`SubmenuTearOffHandle`). Clicking this handle clones the submenu into an independent floating tool palette.
- **Role-Aware Sections**:
  - **Core**: Full-Screen modes (`Ctrl+Tab`, `Ctrl+Shift+Tab`), Independent Window popout, Fixed Width/Height lock toggles, Command Manager (`Shift+F12`).
  - **Standard**: Palette creation, Save/Load presets, Dynamic Content triggers, Icon mode/size adjustments, Grid column sliders, and Registry customization.
  - **Group Window**: Includes Handle Placement submenu (`Top`, `Left`, `Right`).
- **Central Icon Registry**: Powered by `src/toolkit-extended/iconRegistry.tsx` as a single source of truth with 1-3 line override capability via `setIconOverride(key, Component)`.

### 2. Standard Panels: Minimal Titlebar ('x' Only)
In active desktop workflows like EaZY Zoning (`zoningMode === 'eazy'` or `minimalControls: true`), Standard Panels leave **ONLY the `x` (close) button** in the titlebar. All other windowing operations remain accessible via right-clicking the docking handle, maximizing horizontal title real estate.

### 3. Core Panels: Dynamic Width Adaptation
Core Panels dynamically measure available container width via an active `ResizeObserver`:
- **Wide (`>= 220px`)**: Displays handle, title, `CORE` variant badge, undock button, and close button.
- **Medium (`140px - 219px`)**: Displays handle, truncated title, and close button (undock accessible via handle right-click).
- **Narrow (`< 140px`)**: Displays handle, compact label, and close button (text hidden if `< 90px` to prevent overflow).

---

## Adaptive Panel Grip System & Baremetal GripRegistry

Every panel handle resolves its visual DOM through `globalGripRegistry` (`/src/toolkit/GripRegistry.tsx`):
- **Standard**: Compact 6-dot matrix (`dots-2x3`).
- **Window**: Dynamic 2-row dot strip that dynamically computes how many dots fit across container width (`full-width`).
- **Core (Demo 3 EaZY Zoning)**: 3-line stacked indicator (`hamburger`).

### Customizing Grips via Code:
```typescript
import { globalGripRegistry } from '../toolkit';

// 1. Register a new custom handle style
globalGripRegistry.register({
  id: 'my-custom-handle',
  name: 'Custom Grip',
  render: ({ orientation }) => (
    <div className="flex gap-1 px-1 py-0.5">
      <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
      <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
    </div>
  ),
});

// 2. Map globally to any panel variant
globalGripRegistry.mapVariant('core', 'my-custom-handle');

// 3. Or override on a single panel descriptor
panel.state = { gripType: 'my-custom-handle' };
```

---

## 🛑 Header Construction & Deduplication Rules

1. **Avoid Duplicate Control Buttons**:
   - `PanelTitlebar` already houses built-in window controls (`onClose`, `onToggleFullScreen`, `onPopout`, `onToggleCollapse`, `onUndock`).
   - When passing `onClose={onClose}` to `PanelTitlebar`, do **not** render an additional manual close button inside `PanelTitlebar`'s `children`. Doing so produces duplicate close buttons side-by-side.

2. **Floating vs Docked Separation**:
   - **Floating Mode (`isFloating: true`)**: The panel manages its floating frame and window titlebar via `PanelTitlebar`.
   - **Docked Mode (`isFloating: false`)**: The workspace container (`EaZYZoning` / `PanelWrapper`) provides the canonical panel header and handles `onClosePanel`. Inner panel bodies should never render duplicate titlebars or redundant in-body close bars.

3. **AppShell Mother Container Parenting**:
   - In accordance with the Single Source of Truth rules (*Everything is a Panel*), the root `app-frame` (`AWE Workspace`) is the sole mother container.
   - All docked child panels must declare `parentId: appFrame.id`.
   - When `parentId` is omitted, the engine automatically forces `parentId` to the active `app-frame` and emits an architectural warning (`[AWE AppShell Invariant]`), preventing rogue root-level splits from competing with the application shell.

