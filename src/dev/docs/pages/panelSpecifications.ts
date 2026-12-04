import { DocPage } from '../types';

export const PANEL_SPECIFICATIONS_PAGES: DocPage[] = [
  {
    id: 'panel-specification',
    slug: 'panel-specification',
    title: 'Panel Specification & Primitives',
    category: 'Panel Specifications',
    description: 'The 4 panel roles, the 5 decoupled primitives, latent tabs, GripRegistry, and component injection.',
    content: `
# Panel Specification & Primitives

In the baremetal engine (\`/src/toolkit/\`), every panel is strictly composed of 5 decoupled, interchangeable primitives. Developers are handed building blocks, not monolithic locked-down products: every element can be individually picked, styled, repositioned, or replaced by another:

\`\`\`
┌────────────────────────────────────────────────────────┐
│ 1. TITLEBAR   [Drag / Move Handle & Window Controls]   │  <- Houses all control-buttons; host OS drag
├────────────────────────────────────────────────────────┤
│ 2. HEADER     [Reserved for Tabs: Tab Identity]        │  <- Usually hidden by default; converts to tabs
├────────────────────────────────────────────────────────┤
│ 3. SUBHEADER  [Menus, Toolbars, and Core Strips]       │  <- Secondary tool strips, menus, handles
├────────────────────────────────────────────────────────┤
│ 4. HANDLE     [Docking Trigger Hotspot - Not Undock]   │  <- Renders textures via GripRegistry
├────────────────────────────────────────────────────────┤
│ 5. BODY       [Pure Content Box]                       │
│    └── (Core Only): Inward Docking Zones               │  <- Fills space; inward drop zones
└────────────────────────────────────────────────────────┘
\`\`\`

## Strict Heading Hierarchy: UpperHeader (1) -> Header/Tabs (2) -> Subheader (3)

- **1. UpperHeader (\`PanelTitlebar\`)**: Houses OS control buttons and host window drag.
  - **Docked**: Strictly **HIDDEN** to eliminate redundant titlebars.
  - **Floating**: **SHOWN** as the native OS window titlebar.
- **2. Header (\`PanelHeader\`)**: **Reserved for tabs**. Sits below Titlebar and strictly above Subheader.
  - **Untabbed**: **HIDDEN** by default (\`!panel.state?.isTab\`).
  - **Tabbed**: **SHOWN**, rendering the tab header.
- **3. Subheader (\`PanelSubheader\`)**: Dedicated container for secondary menus, action toolbars, and docking handles (\`PanelHandle\`).
  - **Docked**: **SHOWN**, rendering the docking handle (\`PanelHandle\`) with its role-mapped grip.
  - **Floating**: Hidden on untabbed floating windows (which use \`UpperHeader\` for dragging).
- **Universal Rule**: Even in window panels (\`variant: 'window'\`), the Header (tabs) strictly precedes the Subheader (handles).

## 🛡️ Direct Baremetal PanelControls & Conflict Detection

In Baremetal Core (\`/src/toolkit/PanelControls.tsx\`), \`<PanelControls />\` is a pure React primitive rendered directly into any custom header or container with **zero adapters and zero boilerplate**:

\`\`\`tsx
import { PanelControls } from '@/toolkit';

export function MyCustomHeader({ panel, isFloating, onClose }: MyHeaderProps) {
  return (
    <div className="flex items-center justify-between p-2">
      <span>{panel.title}</span>
      <PanelControls panel={panel} isFloating={isFloating} onClose={onClose} />
    </div>
  );
}
\`\`\`

- **Blind Structural Checking**: If \`host\` is omitted, controls render directly. If \`host="titlebar"\`, renders when floating; if \`host="subheader"\`, renders when docked.
- **Conflict Warning**: In development, if conflicting hosts mount simultaneously for the same panel, Core logs a non-blocking \`console.warn\`. Silenceable via \`silent={true}\` or \`panel.state.suppressControlWarnings = true\`.

## 🏛️ Extended Header Presets & HeaderRegistry (\`/src/toolkit-extended/headers/\`)

Toolkit Extended provides 3 production-grade desktop header components and a central \`HeaderRegistry\`:
1. **Preset 1: Decoupled Desktop (\`<DecoupledDesktopHeader />\`) [Default]**: Strict 4-tier hierarchy (Titlebar > Header/Tabs > Subheader/Handles).
2. **Preset 2: Standard Unified Desktop (\`<StandardDesktopHeader />\`) & Compact (\`<CompactUnifiedHeader />\`)**: Single row toolbar with headroom-measured titles and orientation handshake.
3. **Preset 3: Tab-First Desktop (\`<TabFirstDesktopHeader />\`)**: Tab strip acts as primary header and control host from initialization.

\`\`\`typescript
import {
  globalHeaderRegistry,
  DecoupledDesktopHeader,
  StandardDesktopHeader,
  TabFirstDesktopHeader,
  useHeaderControls,
} from '@/toolkit-extended';

// Register custom header variant in Extended
globalHeaderRegistry.register({
  id: 'compact-inspector',
  name: 'Compact Inspector',
  controlHost: 'subheader',
});
\`\`\`

> [!NOTE]
> All 3 Header Design Styles are production variants in \`@/toolkit-extended/headers/variants/\`. Interactive playground gadgets (\`SystemSwitcher\`, \`SystemRegistry\`, and \`Alt+1/2/3\` key listeners) live strictly in \`@/toolkit-extended/labs/system-switcher\` and are isolated from production shipping apps.


## Primitive Breakdown (The 5 Decoupled Primitives)

1. **PanelTitlebar (UpperHeader) & PanelControls**: Houses window control buttons and window move drag handles (minimize/collapse, maximize/fullscreen, undock, popout, close). Suppressed when docked. Supports selective button rendering via \`controlFilter?: ControlButtonId[]\` (prop or \`panel.state.controlFilter\`), allowing unified headers to cleanly render only the close \`X\` button.
2. **PanelHeader (Tab / Tab Strip) & TabManager**: **Reserved for tabs (Primitive 2)**. Sits directly below Titlebar and strictly above Subheader. Renders single tabs (\`isTab: true\`) or multi-tab strips (\`panel.state.tabs\`) with configurable orientations (\`tabPosition: 'top' | 'left' | 'right' | 'bottom'\`). Features **imperative 120Hz sortable tab reordering** using direct CSS \`translate3d\` transforms (zero React component re-renders during drag, atomic commit on release), exact-index docking via \`data-tab-index\`, and gesture safety by construction to isolate live gestures from concurrent async React reconciliations. Zero body re-renders on tab position shifts.
3. **PanelSubheader**: Dedicated container for secondary menus, toolbars, docking handles, and core strips. Sits between Header and Body. Supports \`orientation="row" | "col"\`.
4. **PanelHandle**: Initiates docking (\`onDockDragStart\`). Allows docking, but **NOT undocking** by default (undocking belongs to titlebar or context menu). Visual textures are resolved dynamically from \`GripRegistry\` (\`dots-2x3\`, \`hamburger\`, \`full-width\`, or custom registered grips).
5. **PanelBody**: Blank box hosting panel content. On \`core\` panels, automatically exposes inward drop zones (\`top\`, \`bottom\`, \`left\`, \`right\`, \`center\`).

## Grip Registry (\`GripRegistry\`)

Provides a decoupled single source of truth for handle styles:
- \`dots-2x3\`: Classic 6-dot matrix (default on Standard panels)
- \`dots-3x3\`: 9-dot matrix (3x3 grid, default on Core panels in base toolkit)
- \`hamburger\`: 3-bar tactile indicator (default on Core panels in EaZY mode)
- \`full-width\`: Dynamic 2-row dot strip spanning full container width (horizontal) or height (vertical) with dynamic dimension tracking (default on Group Window panels)
- **Custom Grips**: Developers can register arbitrary SVG/React handles globally via \`globalGripRegistry.register()\` or remap variants via \`globalGripRegistry.mapVariant()\`.

## Titlebar Optimization & Desktop Context Menu

To eliminate desktop titlebar clutter while providing comprehensive window controls:
- **Handle Right-Clicking**: Window actions are stored inside a clamped desktop context menu (\`PanelContextMenu\`).
- **Fast Fuzzy Search**: Auto-focused search input allows immediate keyboard filtering across top-level actions and nested submenus.
- **Submenu Tear-Off Handles & ContextMenuRegistry**: Governed by \`ContextMenuRegistry\` (\`/src/toolkit-extended/ContextMenuRegistry.ts\`), grip handles at the top of submenus render the engine's dynamic \`full-width\` dot matrix via zero-overhead SVG pattern tiling and clone into independent **Standard Panels** (\`variant: 'standard'\`) with the host app's standard header (\`headerVariant: 'unified'\`) and exact item reproduction via \`SubmenuPaletteBody\`.
- **Central Icon Registry**: Universal icon mapping via \`src/toolkit-extended/iconRegistry.tsx\` (\`setIconOverride\`) enables 1-3 line global icon customization.
- **Standard Panels**: In active desktop zoning (like EaZY Zoning), titlebars display **ONLY the \`x\` button**, freeing maximum width for title and workspace.
- **Core Panels**: Measure available container width dynamically with \`ResizeObserver\`. At \`>= 220px\`, shows full controls; at narrower widths, collapses gracefully while preserving full controls in the right-click menu.

## Component Injection Model

Panels resolve content through a 3-tier cascade:
1. **Direct Children Slot**: \`<PanelWrapper panel={panel}><MyComponent /></PanelWrapper>\`
2. **Descriptor Slot**: \`panel.component\` on the \`PanelDescriptor\` object.
3. **Global Registry**: \`globalPanelRegistry.register(type, Component)\`.

## ⭕ Frameless Circular Radial Panels (\`CirclePanel\`, Toolkit Extended)

Specialized touch-first radial panels (\`/src/toolkit-extended/circle-panel/\`) for action wheels, dials, and touch palettes:
- **Dual-State Transformation**:
  - **Floating**: Renders as a frameless circular HUD (\`rounded-full\`, 1:1 aspect ratio) with radial item distribution ($360^\\circ / N$).
  - **Docked**: Seamlessly transforms into a standard rectangular toolbar (\`LinearToolbarBody\`) when placed into grid splits or tabs.
- **Three Configurable Header Presentation Looks (\`CircleHeaderPlacement\`)**:
  1. \`headerPlacement: 'center'\`: Unified header controls and \`dots-2x3\` grip handle embedded in the concentric center hub (default look).
  2. \`headerPlacement: 'top'\`: Compact unified pill header floating above the circle with a \`dots-2x3\` grip handle. Container uses \`overflow-visible\` to prevent clipping.
  3. \`headerPlacement: 'frameless'\`: Completely borderless, transient radial menu with no visible handle or hub—designed for auto-closing radial menus summoned via gestures or cursor shortcuts.
- **Default Touch Mode**:
  - Armed docking mode enabled out of the box (\`touchMode: true\`) with tap-to-arm grip gesture, preventing accidental docking when selecting radial tools on touchscreens.
  - Can be manually disabled by developers via \`touchMode={false}\` or \`panel.state.touchMode = false\`.
- **Keyboard Shortcut**: \`Alt+Shift+C\` (\`awe.panel.create-radial\`) instantiates a new Radial Action Dial.

---

## 🏛️ The 3 Production Header Variants (\`/src/toolkit-extended/headers/variants/\`)

> [!NOTE]
> **Production Variants vs Labs Workbench**: The 3 header design styles (\`UnifiedHeaders.tsx\`, \`DecoupledHeaders.tsx\`, and \`TabFirstHeaders.tsx\`) are first-class production components in \`@/toolkit-extended/headers/variants/\`. The interactive switcher widget and \`Alt+1/2/3\` hotkeys live strictly in \`@/toolkit-extended/labs/system-switcher/\`.

1. **System 1: Unified Desktop (\`UnifiedHeaders.tsx\` - EaZY Default - \`Alt + 1\`)**:
   - **Standard Panels**: Single unified header row (\`PanelHandle\` + title + dynamic window controls up to 3 max based on available width, \`X\` always rendered).
   - **Headroom-Aware Title Visibility**: Measures container width against the handle width and window control buttons. If available headroom is less than 50px, the title text is automatically suppressed to prevent clipping.
   - **Zig-Style Orientation Handshake**: Synchronous request-reply event handshake (\`awe:panel-orientation-req\` -> target body calculates layout metrics -> emits \`awe:panel-orientation-ack\` with updated dimensions -> container applies new bounds atomically).
   - **Tactile Corner Dot Resize Handle**: Custom 10-dot matrix SVG resize handle (\`CornerDotResizeHandle\`) providing responsive diagonal grab interaction.
   - **Core & Window Panels**: Classic Titlebar when floating + Subheader with role-mapped grips (\`hamburger\` for Core, \`full-width\` for Window).

2. **System 2: Decoupled Multi-Tier (\`DecoupledHeaders.tsx\` - \`Alt + 2\`)**:
   - **Standard Panels**: Traditional two-tier layout: floating \`Titlebar\` carrying window title and control buttons + docked \`Subheader\` carrying the compact handle.
   - **Core & Window Panels**: Decoupled multi-tier with clear separation between host OS drag and internal panel docking hotspots.
   - **Priority Cascade**: Titles and control buttons follow the non-redundant cascade and never duplicate between titlebars and subheaders.

3. **System 3: Tab-First Stacking (\`TabFirstHeaders.tsx\` - \`Alt + 3\`)**:
   - **Tabbed From Birth**: Every panel initializes with latent tab capability active (\`isTab: true\`).
   - **Latent Groups & Stacking**: Dropping a panel onto another automatically promotes them to a clean tab strip with inline drag handles and quick tab switching.
   - **High-Density Chrome**: Minimalist header footprint optimized for tool-dense workflows.

> [!TIP]
> **Universal Grip Interaction (\`handleGripPointerDown\`)**: All header variants route panel handle events through \`handleGripPointerDown\`.
> - **In Desktop Mode (Touch Mode OFF)**: Dragging the grip handle immediately executes live spatial dock dragging (\`startImmediate: true\` with a 2px micro-slop filter). Dragging the header toolbar moves the floating window. Clicking the grip handle **NEVER ARMS** (arming is strictly disabled for desktop mouse).
> - **In Touch Mode (Touch Mode ON)**: Tapping the grip handle toggles Armed Docking (\`togglePanelArm\`). Dragging the grip while un-armed defaults cleanly to window move dragging (\`onMoveDragStart\`), preventing accidental docking when repositioning windows with a finger. Dragging while armed executes immediate spatial dock dragging. Switching Touch Mode to OFF auto-disarms any active panel via \`awe:touch-mode-disabled\`.

---

## ⚡ The Non-Redundant Priority Cascade Rule

To prevent duplicate titles and duplicate control buttons across stacked primitives (\`Header\`, \`Titlebar\`, \`Subheader\`), header renderers follow this strict priority cascade:

1. **Header (Tabs) [HIGHEST PRIORITY]**: If tabbed, the tab label and tab close button are active. Titlebar and Subheader titles are suppressed.
2. **Titlebar (Floating Window)**: If floating & non-unified, shows the panel title and window control buttons (up to 3 max, X fixed). Subheader title is suppressed.
3. **Subheader (Strip / Docked) [FALLBACK PRIORITY]**: Only shows title if Header (tabs) AND Titlebar are not displaying it, AND measured width has sufficient headroom after handle & menus.

---

## 📜 Scrollbar Utilities (\`.hide-scrollbar\` & \`.custom-scrollbar\`)

- **Hide Scrollbars (\`.hide-scrollbar\`, \`.hide-scrollbar-x\`, \`.hide-scrollbar-y\`)**: Default on tab strips and compact containers. Hides scrollbars across all modern engines while keeping scrolling active along the designated axis.
- **Custom Scrollbars (\`.custom-scrollbar\`, \`.custom-scrollbar-x\`, \`.custom-scrollbar-y\`)**: Minimal 6px custom scrollbar with transparent track and accent thumb without heavy borders.
    `
  },
  {
    id: 'collapse-behavior',
    slug: 'collapse-behavior',
    title: 'Panel Collapse Behaviors',
    category: 'Panel Specifications',
    description: 'Header-only, icon-only, hidden, and custom collapse state mechanics.',
    content: `
# Panel Collapse Behaviors

Panels support 4 collapse modes via the \`collapseMode\` property:

## 1. \`header-only\` (Default)
Hides the panel body while leaving the titlebar/tab visible.
- Docked: Container collapses to header height.
- Floating: Container height adjusts to \`auto\`.

## 2. \`icon-only\`
Designed for toolbars and palettes. The container width collapses to \`collapsedSize\` (default: 46px). Internal component renders vertical icon actions.

## 3. \`hidden\`
Full removal from visual display (\`display: none\`).

## 4. \`custom\`
Component remains mounted and subscribes to \`isCollapsed\` from \`PanelContext\` to perform custom transitions.
    `
  },
  {
    id: 'header-styles',
    slug: 'header-styles',
    title: 'Header Styles & Tab Hierarchy',
    category: 'Panel Specifications',
    description: 'Split headers, unified compact headers, and custom tab configurations.',
    content: `
# Header Styles & Tab Hierarchy

Panels customize their header rendering through the \`headerVariant\` property:

1. **\`default\` (Split Header)**:
   - **Upper Header (Titlebar)**: Moves the floating window and houses window controls (minimize, maximize, close).
   - **Lower Header (Handle)**: Dedicated docking grab handle.

2. **\`unified\` (Compact Mode)**:
   - Single bar combining title, drag region, and docking grip.
   - Dragging bar space moves the window; dragging the grip docks the window.

3. **\`custom\`**:
   - Complete developer override injecting custom React controls.

---

## 4. Adaptive Panel Grip System & Baremetal GripRegistry

All docking handles are governed by the baremetal registry (\`/src/toolkit/GripRegistry.tsx\` & \`/src/toolkit/PanelHandle.tsx\`):
- **Standard Panels (\`dots-2x3\`)**: Compact 6-dot matrix (2 rows of 3 horizontal, or 3 rows of 2 vertical).
- **Core Panels (\`dots-3x3\`)**: 9-dot tactile matrix (3x3 grid) as the main default across both base toolkit and Demo 3 EaZY mode.
- **Group Window Panels (\`full-width\`)**: Dynamic 2-row dot matrix extending horizontally across the entire width with edge padding. The dot count dynamically grows as width expands (\`Math.floor(usableWidth / unit)\`) without stretching or distortion. Paired with a conservative 16px subheader (\`WindowHeader\`) relying on the titlebar for moving/dragging.
- **Hamburger (\`hamburger\`)**: Optional 3-line stacked indicator available in \`GripRegistry\` via \`state.gripType = 'hamburger'\` or \`mapVariant\`.

### Developer Grip Customization

\`\`\`typescript
import { globalGripRegistry } from '../toolkit';

// 1. Register a completely custom visual handle style
globalGripRegistry.register({
  id: 'metal-ridges',
  name: 'Industrial Metal Ridges',
  render: ({ orientation }) => (
    <div className="flex flex-col gap-0.5 px-1 py-0.5">
      <div className="w-3 h-0.5 bg-neutral-400 dark:bg-neutral-500 rounded" />
      <div className="w-3 h-0.5 bg-neutral-400 dark:bg-neutral-500 rounded" />
    </div>
  ),
});

// 2. Map a panel variant globally
globalGripRegistry.mapVariant('standard', 'metal-ridges');

// 3. Or override on a single panel instance in layout JSON
const panel = {
  id: 'audio-master',
  title: 'Master Audio',
  variant: 'standard',
  state: {
    gripType: 'metal-ridges', // or 'dots-2x3', 'hamburger', 'full-width'
  },
};
\`\`\`
    `
  },
  {
    id: 'registry-manager-and-separators',
    slug: 'registry-manager-and-separators',
    title: 'Universal Registry Manager & Layout Separators',
    category: 'Panel Specifications',
    description: 'Universal Separator primitives, 3 switchable Registry Manager looks, and detailed panel toggles.',
    content: `
# Universal Registry Manager & Layout Separators

## 🌟 1. Universal Layout Separator Primitive (\`UniversalSeparator.tsx\`)
Baked directly into Baremetal Core (\`/src/toolkit/UniversalSeparator.tsx\`), separators provide essential rhythm and structure to toolbars, palettes, and menu bars:

- **\`type: 'icon'\`**: 1px delicate divider for tight icon tool sequences.
- **\`type: 'group'\`**: 2-3px structural barrier indicating functional module boundaries.
- **\`type: 'fill'\`**: Expanding flexible spacer (\`flex-1\`) pushing trailing controls to the opposite boundary.
- **Attributes**: Supports \`orientation: 'horizontal' | 'vertical'\`, dynamic \`size\` (thickness), and customizable \`margin\`.

All separators are registered in \`CommandRegistry\` (\`sep:icon-separator\`, \`sep:group-separator\`, \`sep:fill-space\`) and can be staged or added to any palette.

---

## 🎛️ 2. Universal Registry Manager (\`Shift + F12\`)
The **Registry Manager** (\`RegistryManagerPanel.tsx\`) provides a unified management suite across all commands, tools, and panel definitions, usable both as a floating overlay window (\`isFloating\`) and as an in-tree docked workspace panel, with 3 switchable looks:

### Look 1: Classic (Cinema 4D High-Density Data Table)
- **Top Ribbon**: File menu, Edit Palettes toggle, New Palette creation, and quick-action Separator insert buttons (\`Icon Separator\`, \`Group Separator\`, \`Fill Space\`).
- **Filters**: Real-time Name search, Shortcut search, Plugin origin dropdown, and Type dropdown.
- **Data Table**: Sortable column headers, alternating zebra striping, selection highlights, and double-click live execution.
- **Bottom Inspector**: Live shortcut rebinding, restrict-to scope selection (\`Tool Overwrite\`, \`Global\`, \`Viewport\`, \`Timeline\`), Options Mode toggle, and action buttons (\`Assign\`, \`Add\`, \`Delete\`, \`Execute\`).

### Look 2: Customize Grid (Affinity / Illustrator Desktop Style)
- **Tools Tab**: Section-clustered tool cards with customizable column count (1–6) and fill-context toggle.
- **Toolbar Tab**: Full contextual toolbar customization:
  - Display modes (\`Icons Only\`, \`Text Only\`, \`Icon & Text\`)
  - Icon sizes (\`Small 16px\`, \`Medium 20px\`, \`Large 24px\`)
  - Orientation (\`Horizontal\`, \`Vertical\`)
  - Column counts
  - Dynamic separator thickness sliders
- **Panels Tab**: Detailed list view format with panel titles, role tags (\`core\`, \`standard\`, \`window\`, \`app-frame\`), and descriptions on the left, with interactive workspace toggle switches on the right.

### Look 3: Studio Hybrid (Modern Workstation Catalog)
- **Left 60%**: Card catalog with quick category filter pills (All, Tool, Command, Separator, Spacer) and staged dock indicator.
- **Right 40%**: Deep live inspector with entity documentation, shortcut keybind recorder, and separator geometry preview.
- **Bottom Staging Dock**: Stage items and separators, set a custom palette name, and spawn an independent floating window.
    `
  },
  {
    id: 'panel-anatomy-and-tabs',
    slug: 'panel-anatomy-and-tabs',
    title: 'Panel Anatomy: 5 Primitives & Tabs Architecture',
    category: 'Panel Specifications',
    description: 'Strict Heading hierarchy (Titlebar -> Header -> Subheader -> Body), latent tabs, and PanelTabStrip.',
    content: `
# Panel Anatomy: 5 Primitives & Tabs Architecture

## 🌟 The 5 Decoupled Primitives & Strict Heading Hierarchy

Every panel in Baremetal Core (\`/src/toolkit/\`) is constructed from 5 decoupled primitives arranged in a strict top-down layout:

\`\`\`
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
\`\`\`

### Strict Arrangement Rule: Header ALWAYS Precedes Subheader
- **Default Order**: \`Titlebar\` -> \`Header\` -> \`Subheader\` -> \`Body\`.
- **Universal Rule**: Even in window panels (\`variant: 'window'\`), Header (tabs) strictly precedes Subheader (handles).
- **Titlebar**: Window controls (Minimize, Maximize, Undock, Popout, Close) live exclusively here.
- **Header**: Reserved for tabs. Even when a panel is single, it has latent tab capability ready to accept dropped panels into a tab strip.
- **Subheader**: Reserved for grips, docking handles, and secondary tool ribbons. Sits below the tabs.

---

## 1. Titlebar (\`PanelTitlebar\`)
Houses window control buttons and provides the window move drag handle. In \`app-frame\`, it assigns \`data-tauri-drag-region\` to delegate drag interactions to the native OS window manager.

---

## 2. Header (\`PanelHeader\` & \`PanelTabStrip\`)
Reserved exclusively for tab identity and tab strips. Lives directly below Titlebar. When panels stack together in the center zone, \`PanelTabStrip\` orchestrates active tab switching, tab close buttons, and tab reordering.

---

## 3. Subheader (\`PanelSubheader\`)
Dedicated container for secondary menus, action toolbars, and docking handles. Always sits below the tabs and above the body.

---

## 4. Handle (\`PanelHandle\`)
Docking hotspot allowing panels to be docked. Does NOT undock by default (undocking belongs to Titlebar controls or context menus). Resolves visual textures dynamically via \`GripRegistry\`.

---

## 5. Body (\`PanelBody\`)
Pure content box rendering injected components. For Core panels, body drop zones (\`top\`, \`bottom\`, \`left\`, \`right\`, \`center\`) activate when another panel is dragged over the body.
    `
  },
  {
    id: 'standard-panel-orientation',
    slug: 'standard-panel-orientation',
    title: 'Standard Panel Orientation & Locking',
    category: 'Panel Specifications',
    description: 'Body content independence, Zig-style dynamic orientation handshake, and lockOrientation command.',
    content: `
# Standard Panel Orientation & Developer Layout Control

Standard Panels (\`variant: 'standard'\`) are the primary vehicle for toolbars, action palettes, inspectors, and status strips in AWE. While the outer frame chrome can adapt between horizontal (\`col\`, top header) and vertical (\`row\`, side header) modes, the internal arrangement of the panel body is completely under developer control.

---

## 1. Frame Orientation vs. Body Content Layout

A clear boundary exists between the outer container chrome and the internal React component:

| Layer | Responsibility | Behaviors |
|---|---|---|
| **Outer Frame (\`PanelWrapper\` / \`FloatingWindow\`)** | Positions the header chrome (\`Titlebar\`, \`Header\`, \`Subheader\`) | In \`col\`, header sits on top. In \`row\`, header sits on the left as a 28px spine (\`isSide\`). |
| **Panel Body (\`PanelBody\`)** | Hosts the developer's React component | Provides \`flex-1 w-full h-full min-w-0 min-h-0\`. Content can fill, stretch, row, column, or grid. |

The engine never forces an internal DOM structure on the body component. The developer decides whether the component:
1. Reacts dynamically to frame orientation via the Zig-style orientation handshake.
2. Renders as a dedicated, locked horizontal strip (\`flex-row\`).
3. Renders as a dedicated vertical column (\`flex-col\`).

---

## 2. Dynamic Orientation Handshake (Quick Actions & Tools)

When a developer wants a panel to dynamically reorganize its tools when docking or floating, it registers an orientation responder via \`registerOrientationBodyResponder\`:

### Example A: QuickActionsPanel (Dynamic Row/Column)

\`\`\`tsx
import React, { useEffect } from 'react';
import { Copy, Scissors, ClipboardPaste, Group, Trash2 } from 'lucide-react';
import { usePanelContext } from '../toolkit/WorkspaceContext';
import { registerOrientationBodyResponder } from '../toolkit-extended/headers/variants/UnifiedHeaders';

export default function QuickActionsPanel() {
  const { panel } = usePanelContext();
  const isHorizontal = panel?.state?.orientation === 'row';

  useEffect(() => {
    if (!panel?.id) return;
    // Acknowledges orientation requests and supplies measured dimensions
    const unsubscribe = registerOrientationBodyResponder(panel.id, (target) => {
      const isRow = target === 'row';
      return {
        width: isRow ? 240 : 48,
        height: isRow ? 65 : 240,
      };
    });
    return () => unsubscribe();
  }, [panel?.id]);

  return (
    <div className={\`w-full h-full flex \${isHorizontal ? 'flex-row items-center gap-1' : 'flex-col items-center'} p-1 bg-white dark:bg-[#1f1f1f]\`}>
      <button className="p-1.5 rounded hover:bg-neutral-100" title="Copy"><Copy size={16} /></button>
      <button className="p-1.5 rounded hover:bg-neutral-100" title="Cut"><Scissors size={16} /></button>
      <button className="p-1.5 rounded hover:bg-neutral-100" title="Paste"><ClipboardPaste size={16} /></button>
      <div className={\`\${isHorizontal ? 'h-full w-[1px] mx-1' : 'w-full h-[1px] my-1'} bg-neutral-200 dark:bg-neutral-800\`} />
      <button className="p-1.5 rounded hover:bg-neutral-100" title="Group"><Group size={16} /></button>
      <button className="p-1.5 rounded hover:bg-red-50 text-red-500" title="Delete"><Trash2 size={16} /></button>
    </div>
  );
}
\`\`\`

### Example B: GraphicToolsPanel (Multi-Column Tool Palette)

In \`GraphicToolsPanel.tsx\`, the component supports 1-column, 2-column, and horizontal strip layouts. The component updates window dimensions directly when toggling columns while floating, and listens for layout changes when docked:

\`\`\`tsx
useEffect(() => {
  if (!panelCtx?.panel?.id) return;
  const unsubscribe = registerOrientationBodyResponder(panelCtx.panel.id, (target) => {
    const isRow = target === 'row';
    if (isRow) {
      return { width: Math.max(420, TOOLS.length * 36 + 40), height: 72 };
    }
    return {
      width: isDoubleColumn ? 80 : 48,
      height: Math.max(380, TOOLS.length * 36 + 60),
    };
  });
  return () => unsubscribe();
}, [panelCtx?.panel?.id, isDoubleColumn]);
\`\`\`

---

## 3. Orientation-Locked Standard Panels (Engine Status Reference)

Not all panels should change orientation. A status bar, audio transport controls, or a metrics strip is inherently horizontal.

Setting \`state.lockOrientation: true\` instructs the engine to **ignore peripheral docking signals and layout switches** that would otherwise flip the panel's orientation:

\`\`\`tsx
import React, { useState, useEffect } from 'react';
import { Activity, Server, Database, CheckCircle, Wifi, Lock } from 'lucide-react';
import { useWorkspace, usePanelContext } from '../toolkit/WorkspaceContext';

/**
 * EngineStatusPanel (Standard Panel - Orientation Locked Reference)
 * 
 * Configured with \`state: { orientation: 'row', lockOrientation: true }\`.
 * Stays horizontal (\`-\`) regardless of docking to bottom, left, right, or floating.
 */
export default function EngineStatusPanel() {
  const { panels } = useWorkspace();
  const [uptime, setUptime] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setUptime((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="w-full h-full py-1 px-3 bg-neutral-900 border-t border-neutral-800 text-neutral-300 font-mono text-[10px] flex flex-row items-center justify-between select-none">
      <div className="flex flex-row items-center gap-6 min-w-0">
        <div className="flex items-center gap-1.5 text-emerald-400 font-semibold shrink-0">
          <Activity size={12} className="animate-pulse" />
          <span>ENGINE_ONLINE</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Server size={12} className="text-neutral-500" />
          <span>UPTIME: {uptime}s</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Database size={12} className="text-neutral-500" />
          <span>PANELS: {panels?.length || 0}</span>
        </div>
      </div>
      <div className="flex flex-row items-center gap-6 shrink-0">
        <div className="flex items-center gap-1.5 text-sky-400" title="Orientation locked to Row (-)">
          <Lock size={11} />
          <span className="text-[9px] uppercase tracking-wider text-sky-400/80">LOCKED [ROW]</span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-400">
          <Wifi size={12} />
          <span>SYNCED</span>
        </div>
        <div className="flex items-center gap-1.5 text-neutral-400">
          <CheckCircle size={12} />
          <span>READY</span>
        </div>
      </div>
    </div>
  );
}
\`\`\`

---

## 4. Built-in Orientation Lock Command

The engine exposes a first-class command in \`globalCommandRegistry\` (\`DEFAULT_AWE_COMMANDS\`):

- **Command ID**: \`awe.panel.toggle-orientation-lock\`
- **Aliases**: \`cmd:toggle-orientation-lock\`, \`awe.panel.lock-orientation\`
- **Shortcut**: \`Alt+Shift+L\`
- **Validation**: \`canExecute: (ctx) => ctx.activePanel?.variant === 'standard'\`
- **Behavior**: Toggles \`panel.state.lockOrientation\`. When locked, peripheral docking (\`top\`, \`bottom\`, \`left\`, \`right\`) and spatial drop targets cannot mutate \`panel.state.orientation\`.

In the desktop context menu (\`PanelContextMenu.tsx\`):
- A toggle item \`Lock Orientation\` / \`Unlock Orientation\` is available for all Standard panels.
- When locked, \`Change Orientation\` is disabled and badged with \`[Locked]\`.
    `
  }
];
