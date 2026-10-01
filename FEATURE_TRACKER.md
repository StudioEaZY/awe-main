# Feature Tracker: Adaptive Workspace Engine (AWE)

This file tracks the status of all core features, architectural subsystems, demos, and developer tooling across the Adaptive Workspace Engine.

---

## 🌟 Core Engine Subsystems

| Feature | Category | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Panel Primitives** (`PanelTitlebar`, `PanelHeader`, `PanelSubheader`, `PanelHandle`, `PanelBody`) | Core Architecture | Verified | Strict 5-primitive structure in `/src/toolkit/` (Titlebar, Header/Tabs, Subheader, Handle, Body) |
| **4 Panel Roles** (`app-frame`, `standard`, `window`, `core`) | Core Architecture | Verified | Enforced via `PanelVariant` and invariant tests |
| **Component Injection & Slot Model** | Core Architecture | Verified | Direct JSX, `panel.component`, and `globalPanelRegistry` |
| **EventBus & SpatialTracker** | Spatial Engine | Verified | Decoupled event streaming and DOM bounding box hit-testing |
| **Z-Index Tiers** (100s Scale: 0–99, 100–199, 500–699, etc.) | Spatial Engine | Verified | Predictable stacking, no arbitrary numbers |
| **Floating Windows & Coordinates** | Windowing | Verified | Absolute positioning, grab handle, resize corners, collapse |
| **Multi-Pane Dividers & Resizing** | Zoning & Layout | Verified | Global window mouse event tracking with boundary safe-locks |
| **Inward Core Docking** | Spatial Zoning | Verified | Active body drop zones (`top`, `bottom`, `left`, `right`, `center`) |
| **Strict 1-2-3 Header Hierarchy** (`PanelHeaders.tsx`, `FloatingWindow.tsx`, `PanelWrapper.tsx`) | Core Architecture | Verified | Enforces strict 1-2-3 order: 1 = `UpperHeader` (OS titlebar, hidden when docked, visible on floating windows), 2 = Header (`CoreHeader`/`StandardHeader`/`WindowHeader`, where tabs live; hidden when untabbed, visible when tabbed), 3 = `PanelSubheader` (where docking handles live). Eliminates redundant headers. |
| **Tab Stacking Incubation** (`/src/toolkit-extended/proposals/tab-stacking/`) | Toolkit Extended Proposals | Verified | Incubated `PanelTabStrip` and tab stacking proposals isolated in `/src/toolkit-extended/proposals/tab-stacking/` following the Extension Incubation Rule. |
| **Demo 3 Sterilization & Hamburger Handle** (`Demo3App.tsx`) | Demos & Grip System | Verified | Demo 3 sterilized to clean defaults with `scene-window` as an untabbed core floating panel, using toolkit defaults with `globalGripRegistry.mapVariant('core', 'hamburger')` for the core handle. |
| **Handle Context Menus & Titlebar Optimization** | Toolkit Extended & Core | Verified | Right-click popup menu on handles (`PanelContextMenu`, `ExtendedPanelHandle`), minimal 'x' only for standard panels, dynamic width adaptation for core panels |
| **Desktop Context Menu & Submenu Tear-Off** | Toolkit Extended | Verified | Full desktop context menus for Core, Standard & Group roles, auto-active fuzzy search, multi-level flyout submenus with dotted grab handles that clone into floating tool palettes |
| **Central Icon Registry & Single Source of Truth** | Toolkit Extended | Verified | `iconRegistry.tsx` provides universal Lucide mappings with 1-3 line codebase-wide override capability (`setIconOverride`) |
| **Layout Persistence & Serialization** | State & Storage | Verified | JSON serialization to `localStorage` with system preset immutability |
| **4-Tier Registry Architecture** (`PanelRegistry`, `CommandRegistry`, `LayoutRegistry`, `GripRegistry`) | Core Architecture | Verified | "Everything is a registry" model unifying panels, commands/tools/objects, layout presets, and panel docking grip styles |
| **Universal Registry Manager & Palette Customizer** (`RegistryManagerModal.tsx` & `RegistryManagerPanel.tsx`) | Toolkit Extended | Verified | Floating Core Panel primitive (non-modal floating container without screen dimming, fully draggable via `PanelTitlebar`, with `PanelHandle` docking support) featuring 3 switchable looks: Customize Grid (Affinity-style desktop tools, interactive toolbar action clusters, and detailed panel toggles), Classic C4D technical table with live shortcut assignment, options mode, restrict-to scope, and separator ribbon, and Studio Workstation with staged palette dock (`Shift+F12`, Context Menu `Customize Palette...`, `AppFrame`) |
| **Universal Layout Separators** (`UniversalSeparator.tsx`) | Baremetal Core | Verified | Core layout separator primitive (`/src/toolkit/UniversalSeparator.tsx`) supporting `icon` (1px line), `group` (2-3px divider), and `fill` (flex spring) with adjustable orientation, thickness, and margins, registered in `CommandRegistry` |
| **Grip Registry & Adaptive Panel Grip System** (`GripRegistry.tsx` & `PanelHandle.tsx`) | Core Architecture & Demos | Verified | Baremetal `GripRegistry` providing a central catalog for handle styles (`dots-2x3`, `hamburger`, `full-width`, or arbitrary custom React/SVG grips). Maps panel variants to grip definitions, supports global remapping (`mapVariant`), and enables custom registration without hardcoded engine lock-in. |
| **In-Memory Layout Reset** (`useWorkspaceState.handleResetLayouts`) | State & Engine | Verified | Instant reset to factory defaults without browser reloads (`Ctrl+Alt+R`, context menu, and AppFrame menu) |
| **App Shell Consistency & Unified Add Panels** | Demos & Extended | Verified | Consistent `AppFrame` menu bar and "Add Panels" action across all demos via `EventBus` publish/subscribe |

---

## 🚀 Demo Environments

| Demo | ID | Status | Architectural Model |
| :--- | :--- | :--- | :--- |
| **Demo 3: EaZY Zoning** | `demo3` | **Default / Active Focus** | Rigid `app-frame` root shell with inward core docking, addressable node zoning, Command Manager, and context menus |
| **Demo 1: Classic IDE** | `demo1` | Legacy / Reference | Traditional multi-column docking (`left`, `right`, `bottom`, `center`) with Command Manager and Panel Creator |
| **Demo 2: Refined UI** | `demo2` | Canvas Sandbox | Canvas-first workspace with unconstrained floating tool windows, Command Manager, and Panel Creator |
| **Demo 4: Testing Lab** | `demo4` | Test Lab | Component Injection & Slot Testing Lab verifying the 3 pathways |

---

## 🛠️ Developer Suite & Documentation

| Tool / Feature | Status | Notes |
| :--- | :--- | :--- |
| **Draft0 Blueprint (`/awe_Draft0/`)** | Reference Only | Blueprint for BSP tree, EaZY addresses, and Voronoi continuous drop math |
| **Refinement Workflow Protocol** | Active | Craft in Demo -> Extract to Core/Extended -> Rinse & Repeat |
| **Dev Hub Modal** (`Alt + Shift + M`) | Verified | Shortcuts, Demos, Architecture Docs, and Storage Inspector |
| **Dev Pill** (Floating Anchor) | Verified | Draggable to screen corners, triggers Hub and Docs |
| **Docs Viewer** (In-App & Standalone `docs.html`) | Synchronized | In-app reading of all 14+ architecture guides |
| **Automated De-Slop Scanner** | Verified | Clean human prose scanner (`banned_phrase_scan.py`) |
| **Engine Invariant Tests** (`scripts/test-engine-invariants.ts`) | Verified | 10 invariant assertions passing |
| **Architecture Guardrails** (`scripts/verify-architecture.ts`) | Verified | Zero-coupling between Core, Extended, and Demos |
| **Scoped View Transitions** | Added | Google-led View Transitions API when switching workspace demos |
| **Master Documentation (`/doc.md`)** | Added | Complete user and architectural reference |

---

## 🔄 Change Log

- **Added**: 3-Tier Registry Architecture: `PanelRegistry` (extended with `PanelSource` & `PanelDefinition`), `CommandRegistry` (commands, tools, tags, objects, scripts), and `LayoutRegistry` (system presets and factory resets).
- **Added**: Cinema 4D-style Command Manager modal (`src/toolkit-extended/CommandManagerModal.tsx`) accessible via `Shift+F12` or the desktop context menu, supporting fuzzy search, category filtering, keyboard shortcut assignment, instant command execution, and new palette creation.
- **Added**: Instant In-Memory Layout Reset (`workspace.handleResetLayouts()`) without requiring page reloads, triggerable from `Ctrl+Alt+R`, context menu, or the AppFrame menu bar.
- **Fixed**: App Shell "Add Panels" button and menu items consistency across all demos (Demo 1, Demo 2, Demo 3) via unified `OPEN_PANEL_CREATOR` EventBus events and modal portals.
- **Updated**: Removed non-deterministic "Snap to Layout" from context menus in favor of deterministic docking and factory layout resets.
- **Updated**: `src/hooks/useViewController.ts` configured with `demo3` (EaZY Zoning) as default active demo.
- **Updated**: `src/dev/DevHubModal.tsx` highlights Demo 3 as Primary Default Active Focus, with Demo 1/2 designated as legacy/secondary.
- **Updated**: `AGENTS.md` and `/.agents/STRUCTURAL_CONSTRAINTS.md` enriched with `/awe_Draft0/` reference-only blueprint rules and the "Craft in Demo -> Extract to Core/Extended -> Rinse & Repeat" cycle.
- **Updated**: `/docs/DEMO_ARCHITECTURES.md` and `/src/dev/docs/docData.ts` synchronized line-for-line explaining why zoning differs across demos and documenting the refinement cycle.
- **Updated**: `doc.md` updated with EaZY Zoning default focus and architectural reference notes.
- **Added**: Demo 4 (`demo4-testing`) Component Injection & Slot Testing Lab.
- **Added**: Scoped View Transitions for demo switching.
- **Added**: Handle Right-Click Context Menu system (`src/toolkit-extended/PanelContextMenu.tsx`, `ExtendedPanelHandle.tsx`) with boundary clamping, Escape dismissal, and full windowing operations.
- **Updated**: Standard panels in EaZY Zoning mode now feature minimal titlebars with only the `x` (close) button, moving secondary actions to the handle right-click popup menu.
- **Updated**: Core panels (`CoreHeader`) dynamically adapt visible controls based on available width measured via `ResizeObserver`.
- **Added**: Central Icon Registry (`src/toolkit-extended/iconRegistry.tsx`) as single source of truth with 1-3 line codebase-wide override capability (`setIconOverride`).
- **Added**: Multi-Level Desktop Context Menus with auto-active fuzzy search filter across all menu items and submenus.
- **Added**: Submenu Tear-Off capability with dotted handles (`SubmenuTearOffHandle`), allowing any submenu to be clicked and instantly cloned into an independent floating tool palette.
- **Added**: Role-aware context menu layouts for Core (Full-Screen modes, independent window, fixed width/height, command manager), Standard (palette actions, display modes, orientation, registry customization), and Group Windows (handle placement).
- **Fixed**: Resolved "Maximum update depth exceeded" error across Demo 1, Demo 2, and Demo 3 by memoizing logger handlers with `useCallback`, wrapping `handleResetLayouts` in `useCallback` inside `useWorkspaceState`, decoupling mount-time registry bindings via `useRef(workspace)`, and restricting initial setup effects to single-fire mount cycles.
- **Updated**: Purified `PanelRegistry` (`src/toolkit/PanelRegistry.ts`) into pure Baremetal Core with zero domain/plugin coupling. Preserves non-rigid, extensible `PanelSource = 'developer' | 'user' | 'system' | (string & {})` and generic `metadata?: Record<string, any>`, treating any custom origin as a first-class citizen.
- **Added**: Extensions & Add-ons Architecture in Toolkit Extended (`src/toolkit-extended/plugins/`):
  - `PluginTypes.ts`: Typed `AwePluginManifest`, `PluginPanelDefinition`, `PluginContext`, `LoadedPluginState`.
  - `PluginManager.ts`: Lifecycle orchestration registering panels (`source: manifest.id`) and commands directly into Core registries without performance overhead or security holes.
  - `samplePlugins.tsx`: High-fidelity sample plugins (`Audio Mastering Suite` with real-time spectrum analyzer; `ProRender Queue` with thread utilization).
  - `PluginManagerModal.tsx`: Visual extensions inspector and toggle manager accessible via `Shift+F10` and `AppFrame` toolbar button.
  - `PanelCreatorModal.tsx`: Dynamically reflects registered plugin panels in available payload options.
- **Added**: Universal Layout Separator primitive (`src/toolkit/UniversalSeparator.tsx`) baked into Baremetal Core supporting `icon` (1px subtle divider), `group` (2-3px group boundary), and `fill` (flex expanding spring) with customizable orientation, thickness, and spacing.
- **Added**: Universal Separators registered in `CommandRegistry` (`sep:icon-separator`, `sep:group-separator`, `sep:fill-space`) and accessible directly from `RegistryManagerModal`.
- **Updated**: `RegistryManagerModal.tsx` enriched with:
  - **Look 1 (Classic C4D)**: Full fidelity data table with File ribbon, Edit Palettes toggle, New Palette button, Separator action buttons, Name & Shortcut filter bars, Plugin & Type dropdowns, sortable headers, alternating zebra stripes, active selection highlighting, double-click execution, and bottom inspector with shortcut assignment, restrict-to scope, and options mode.
  - **Look 2 (Customize Grid)**: Toolbar tab with full context configuration (`show` icons/text/both, `iconSize` small/medium/large, `orientation` horizontal/vertical, `columns`, separator thickness sliders); Panels tab with "detailed list" view featuring panel descriptions and left-to-right alignment with toggle switches; and Tools tab with section clustering.
  - **Look 3 (Studio Workstation)**: Dual pane workstation with live card grid, staging dock, palette creation, and separator geometry adjustment.
- **Removed**: Deleted legacy `CommandManagerModal.tsx` and removed its exports and bindings across all demos and context menus, consolidating 100% on `RegistryManagerModal`.
- **Cleaned**: Removed legacy demo commands (`weld`, `x-ray`, `xpresso`, etc.) from `src/toolkit-extended/defaultCommands.ts` and replaced with real panel controls (minimize, maximize, float, dock, duplicate, close) and universal separators.
- **Updated**: `AGENTS.md` updated with Fast Rules #1 (Always Assume Existing Toolkit / Extended Capabilities) and #2 (Registry-First Architecture).
- **Updated**: Command Manager & Registry Manager modal (`RegistryManagerModal.tsx`) built strictly adhering to the Single Source of Truth ("Everything is a Panel") as a **Floating Demo 3 Core Panel** composed of the 4 Baremetal Primitives (`PanelTitlebar`, `PanelHandle`, `PanelHeader`, `PanelBody`):
  - Consolidated naming to **"Registry Manager"** with dynamic look subtitle **"Customize"** in Look 2.
  - Added integrated tactile **Docking Handle** (`PanelHandle`) in the titlebar permitting inward docking into workspace zones, dragging, and context options.
  - Implemented faithful **Customize Desktop Toolbar UI** (matching reference DCC layout):
    - Left sidebar with green app brand badge at top and vertical navigation tabs (`Tools`, `Toolbar`, `Panels`) with active blue indicator.
    - Subheading bar featuring prompt ("Drag your favorite items into the toolbar..."), search input, `Reset Toolbar` button, and display mode dropdown (`Icon only`, `Text only`, `Icon and text`).
    - Toolbar tab body loaded with real desktop toolbar item clusters (`Add`, `Advanced View Mode`, `Align`, `Align Bottom Edges`, `Align By Stars`, `Align Horizontal Centers`, `Align Left Edges`, `Align Right Edges`, `Align Top Edges`, `Align Vertical Centers`, `Alignment`, `Arrange`, `Assistant Settings`) with draggable tool button clusters.
    - Tools tab body featuring section grouping, column count selector (1–6), and fill-context toggle.
    - Panels tab body with detailed list format displaying panel icons, titles, role badges, descriptions, and workspace activation switches.
    - Bottom footer with clean right-aligned `Close` button.
- **Added**: Standardized **100k Numeric ID Allocation Schema** in `defaultCommands.ts`, `docs/REGISTRY_MANAGER_AND_SEPARATORS.md`, `src/dev/docs/docData.ts`, and `doc.md`:
  - `1000000`–`1099999`: Core System & Workspace Commands
  - `1100000`–`1199999`: Core Panel Lifecycle & Window Operations
  - `1200000`–`1299999`: Universal Separators & Spacers
  - `1300000`–`1399999`: Standard Edit & Canvas Actions
  - `1400000`–`1499999`: Viewport, Camera & Zoom Controls
  - `1500000`–`1599999`: Alignment, Boolean & Toolbar Operations
  - `2000000`–`2999999`: Built-in Workspace Panels & Views
  - `3000000`–`3999999`: Vector & Creative Tool Suite
  - `4000000`–`4999999`: Raster & Paint Tool Suite
  - `5000000`–`5999999`: 3D Modeling & Mesh Tool Suite
  - `9000000`–`9999999`: Custom Plugins & User-Defined Extensions
- **Added**: Synchronized global hotkeys (`Ctrl+Alt+R` Layout Reset, `Shift+F12` Registry Manager, `Shift+F10` Extensions Manager, `Alt+Shift+P` Add Panels, `Ctrl+Tab` Toggle Fullscreen) into `DevHubModal.tsx`, `docs/PANEL_REGISTRY.md`, `src/dev/docs/docData.ts`, and established the Dev Suite Synchronization Rule in `AGENTS.md`.
- **Updated**: Changed Add Panels Catalog hotkey from `Ctrl+Shift+P` (which was intercepted natively by Microsoft Edge / Chromium DevTools Command Menu) to `Alt+Shift+P`, wiring keydown listeners and custom event dispatchers across all demos (Demo 1, Demo 2, Demo 3) and synchronizing all developer docs and UI menus.
- **Added**: Implemented **Serverless Deterministic Numeric ID Hashing & Session-Scoped Linear Probing Collision Resolver** in `CommandRegistry.ts` (`fnv1aHash` + `resolveNumericId`), addressing the birthday paradox without requiring a central registration server.
- **Documented**: Formalized the mathematical reality of the Birthday Paradox ($n \approx \sqrt{2 \cdot 999{,}999 \cdot \ln 2} \approx 1{,}177$ threshold) and the recommended 3-Layer Defense Architecture in `docs/REGISTRY_MANAGER_AND_SEPARATORS.md`, `src/dev/docs/docData.ts`, `doc.md`, and `FEATURE_TRACKER.md`.
- **Added**: Implemented Developer Ergonomics utilities (`useCommand` hook, `defineCommand`, `portActionMap`, `slugify`) in `/src/toolkit-extended/` supporting both auto-derivation and explicit permanent `id` and `numericId` pinning.
- **Added**: Added automated test coverage in `scripts/test-engine-invariants.ts` (Suite 4: Command Registry & Collision Invariants) validating deterministic hashing stability, linear probe collision reconciliation, and display label refactoring invariance.
- **Updated**: Isolated Plugin Manifests and Addon Loaders under `/src/toolkit-extended/proposals/plugins/` per the Extension Incubation Rule, establishing the **Choice Architecture**: Lean Direct Registration as the primary standard path, with Plugin Manifests as an optional proposal pattern for DCC marketplace apps.
- **Audited**: Performed thorough architectural deep dive across Baremetal Core (`/src/toolkit/`) and Toolkit Extended (`/src/toolkit-extended/`), verifying 3-tier boundary isolation, zero-bloat guarantees, slot resolution precedence, and invariant assertions.
- **Added**: Implemented **Adaptive Panel Grip System & Baremetal GripRegistry** (`/src/toolkit/GripRegistry.tsx` & `/src/toolkit/PanelHandle.tsx`) as the Single Source of Truth for docking handles across all panel types:
  - **Single Source of Truth**: Replaced hardcoded conditionals with a 4th central Baremetal Core registry (`GripRegistry` & `globalGripRegistry`).
  - **Standard Panels**: Crisp 2x3 dot matrix handle texture (compact 6 dots).
  - **Window Panels**: Dynamic 2-row full-width dot matrix extending across the entire header width with edge padding (dots increment dynamically based on element width rather than stretching or scaling), paired with an ultra-conservative 16px subheader (`WindowHeader`) relying on the titlebar for moving/dragging.
  - **Core Panels (Demo 3 EaZY Zoning)**: Hamburger menu (`-`, `-`, `-` 3-bar stack) handle.
  - **Global Grip Config & Variant Mapping**: Allows developers to register custom React/SVG grips via `globalGripRegistry.register()` and map any panel variant using `globalGripRegistry.mapVariant()`, or override per panel instance via `panel.state.gripType`. Added invariant assertions in `scripts/test-engine-invariants.ts`.
- **Added**: Implemented **5-Primitive Panel Architecture & Tab Strip Integration** (`PanelTabStrip.tsx`, `PanelSubheader.tsx`, `PanelNestedContainer.tsx`):
  - **Decoupled 5 Primitives**: Formalized the building-block anatomy: `PanelTitlebar` (controls & OS drag), `PanelHeader` (reserved for tabs), `PanelSubheader` (secondary tool strips, menus, handles), `PanelHandle` (docking hotspot via `GripRegistry`), and `PanelBody` (content & inward core drop zones).
  - **Header Reserved for Tabs**: Header lives below Titlebar, is inactive by default on single panels, and converts to tabs when stacked or toggled.
  - **PanelTabStrip Integration**: Center nested container now renders `PanelTabStrip` when multiple panels stack into tabs, managing active tab selection, drag-to-reorder, and tab close buttons.
  - **Single Source of Truth Documentation**: Created `/docs/PANEL_ANATOMY_AND_TABS.md`, updated `WIKI_INDEX.md`, `src/dev/docs/docData.ts`, `AGENTS.md`, `/.agents/PANEL_SPECIFICATION.md`, and `doc.md`.
- **Updated**: **Strict Heading Invariants & Core Undocked Subheader Restoration** (`PanelHeaders.tsx`):
  - **UpperHeader Docked Invariant**: Removed exception for window group containers; when docked, `UpperHeader` (`PanelTitlebar`) is strictly hidden across all panel roles (`!isFloating`), rendering only on floating windows.
  - **Core & Standard Undocked Subheader**: Fixed an issue where untabbed floating core panels suppressed the entire header component; `CoreHeader` and `StandardHeader` now always render `PanelSubheader` (and docking `PanelHandle`), preserving the docking handle and subheader strip whether docked or floating/undocked.
- **Added**: **TabManager Component & Configurable Tab Positions** (`TabManager.tsx`, `PanelHeader.tsx`, `WorkspaceLayout.tsx`):
  - **TabManager in Toolkit Extended**: Implemented `TabManager` class / singleton and `TabManagerView` component visualizing tabbed panels within a container with drag-and-drop tab reordering and configurable spawn policies (`manual`, `auto-on-drop`, `grouped-window`, `docked-only`).
  - **Configurable Tab Positions (`top`, `left`, `right`)**: Updated `PanelHeader`, `PanelWrapper`, and `FloatingWindow` to support `panel.state.tabPosition`, switching tab strip orientations without dispatching body orientation signals or triggering full body re-renders.
  - **Context Menu & Command Registration**: Added working "Convert to Tab" and tab position items to `PanelContextMenu`, registered in `CommandRegistry` (`cmd:panel-convert-tab`, `cmd:tab-pos-top`, `cmd:tab-pos-left`, `cmd:tab-pos-right`).

