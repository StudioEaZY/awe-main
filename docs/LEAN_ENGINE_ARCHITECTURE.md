# Lean Core Architecture (`@awe/core`, `@awe/dom`, `@awe/react`, `@awe/svelte`)

AWE separates **spatial containers and layout physics** from **application UI controls**. The lean architecture ships zero Tailwind, zero CSS resets, and zero opinionated widgets inside workspace packages while preserving the full spatial engine (`SeamGrid`, `ShapeRegistry`, `InterleavedHistoryCoordinator`, `PopoutChannel`, and `HostWindowBridge`).

> Legacy Tailwind-styled chrome, header kits, context menus, and `labs/` remain preserved intact on the `overachiever` branch and isolated under `src/demos/shared-kit/` for reference demo parity.

---

## Package Boundaries

| Package | Responsibility | Runtime Dependencies |
| :--- | :--- | :--- |
| **`@awe/core`** | Pure TypeScript spatial math (`SeamGrid`, `WorkspaceEngine`), `WorkspaceController`, `ShapeRegistry` + `CIRCLE_SHAPE_ADAPTER` + `circleMath`, `TabManager`, `CollapseManager`, `CommandRegistry`, `InterleavedHistoryCoordinator`, `HostWindowBridge` (`createTauriHostBridge`), `PopoutChannel`, `AweContentRenderer`. | Zero (no React, Svelte, Tailwind, or Lucide). |
| **`@awe/dom`** | Imperative Light-DOM container engine (`mountAweWorkspace`, `AppFrameView`, `SeamGridView`, `PanelContainerView`, `PanelBodyPool`, `FloatingWindowView`, `DropZoneOverlayView`, `KeyboardDispatcher`, `TouchHoldController`, `PopoutHostController`) and flat `@layer awe` stylesheet (`awe.css`). | `@awe/core` only. |
| **`@awe/react`** | Thin React 18/19 portal bridge (`<AweWorkspace>`, `useAwePanel`) mounting React components into persistent `bodyEl` containers so React Context flows into docked, tabbed, floating, and popout views with zero remounts. | `@awe/core`, `@awe/dom`, `react`, `react-dom`. |
| **`@awe/svelte`** | Thin Svelte 5 adapter (`createSvelteRenderer`, `AweWorkspace.svelte`) mounting Svelte components into persistent `bodyEl` containers. | `@awe/core`, `@awe/dom`, `svelte`. |

---

## Zero-Bridge CSS Token Contract (`@awe/dom/styles.css`)

Import `@awe/dom/styles.css` once in your app entry. All structural rules live inside `@layer awe` and read public `--awe-*` CSS custom properties with no Tailwind or Preflight reset.

| Token | Role |
| :--- | :--- |
| `--awe-bg-canvas` / `--awe-bg-panel` | Root workspace canvas and panel body backgrounds |
| `--awe-bg-chrome` / `--awe-bg-elevated` / `--awe-bg-inset` | Titlebars, floating/elevated surfaces, and tab strips |
| `--awe-border` / `--awe-border-strong` | Hairline separators and active container outlines |
| `--awe-text-primary` / `--awe-text-secondary` / `--awe-text-muted` | Chrome typography hierarchy |
| `--awe-accent` / `--awe-accent-soft` / `--awe-accent-contrast` | Active focus border, drop-zone highlights, active tab indicator |
| `--awe-radius-inner` / `--awe-radius-control` / `--awe-radius-panel` | Corner geometry |
| `--awe-shadow-floating` / `--awe-backdrop-filter` | Floating window elevation and optional translucency |
| `--awe-font-ui` / `--awe-font-mono` | Chrome and role-tag font families |

Theme mode is controlled via `data-awe-theme="dark" | "light"` (automatically managed by `mountAweWorkspace` / `<AweWorkspace theme={...}>`). Touch hit-slop expansion activates on `data-awe-touch-mode="true"`.

---

## Starter Chrome vs. Full Slot Customization

`@awe/dom`'s default panel titlebar (`PanelContainerView`: grip icon, optional `CORE`/`WINDOW` role tag, panel title, and collapse/float/popout/maximize/close buttons) is a **zero-config starter fallback**, not a fixed UI skin. Every chrome primitive is replaceable:

- **Replace any primitive via slots**:
  - Vanilla / Svelte (`mountAweWorkspace` / `<AweWorkspace>`): pass `appFrameSlots` (`titlebar`, `windowControls`, `menuBar`) and `panelSlots` (`titlebar`, `header`, `subheader`, `handle`).
  - React (`<AweWorkspace>`): pass `slots={{ appTitlebar, appWindowControls, appMenuBar, panelTitlebar, panelHeader, panelSubheader }}`.
- **Filter or hide default controls**: set `panel.state.controlFilter` to a subset (e.g. `['close']`) or `null` to hide all default control buttons.
- **Hide the default role badge**: override `.awe-panel-role-tag { display: none; }` in app CSS or supply a custom `panelTitlebar` slot.
- **Wire custom drag/dock handles**: add `data-awe-dock-handle="true"` (seam/tab dock drag) or `data-awe-move-handle="true"` (floating reposition drag) to any element inside your custom header or chromeless panel.

---

## Host OS Shell (`windowChrome` + `createTauriHostBridge`)

`AppFrameView` supports four explicit `windowChrome` modes:

- `'custom'`: Flush edge-to-edge frameless shell (`border: 0`, `border-radius: 0`, `box-shadow: none`) with AWE titlebar drag and window controls.
- `'native'`: Suppresses AWE's custom titlebar row completely so native OS decorations never double up.
- `'embedded'`: Framed card chrome for browser-embedded workspaces.
- `'auto'` (default): Resolves to `'custom'` when `HostWindowBridge` provides native controls (`minimize`, `toggleMaximize`, `close`, or `hasNativeWindowControls: true`), else `'embedded'`.

### Tauri v2 Setup

Register `createTauriHostBridge` from `@awe/core` before mounting your workspace:

```ts
import { getCurrentWindow } from '@tauri-apps/api/window';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { createTauriHostBridge, globalPlatformRegistry } from '@awe/core';

globalPlatformRegistry.setHostBridge(
  createTauriHostBridge({ getCurrentWindow, WebviewWindow })
);
```

Set `"decorations": false` on your main window in `tauri.conf.json` when using `windowChrome="custom"`, and grant `core:window:allow-start-dragging`, `core:window:allow-minimize`, `core:window:allow-toggle-maximize`, `core:window:allow-close`, and `core:webview:allow-create-webview-window` across `["main", "awe-popout-*"]` in `capabilities/default.json`.

### Top Menu Bar (`appFrameSlots.menuBar` / `appFrameHasSubheader`)

`mountAweWorkspace` omits the 32px Row 0 subheader track by default unless `appFrameSlots.menuBar` or `appFrameHasSubheader: true` is provided, preventing dead empty space above the canvas while letting desktop apps mount any custom menu bar (`File`, `Edit`, `View`, `Window`) into Row 0 via `appFrameSlots.menuBar`.

---

## Cross-Runtime Popout & Safe Rollback

`WorkspaceController.popoutPanel(id)` delegates to `HostWindowBridge.openPopoutWindow(spec)` when defined (e.g. Tauri `WebviewWindow`) and falls back to `window.open(...)` in browsers.

- **Full-Workspace Popouts**: Popout windows boot a complete `mountAweWorkspace` instance via `PopoutHostController` (preserving docked descendants, SeamGrid splitting, tab stacking/peeling, floating windows, inward docking, and undo/redo). Clicking **Dock Back** (or pressing `Ctrl+Shift+R`) returns the live panel subtree back to the main window via `RETURN_PANEL`.
- **Rollback Guarantee**: If window creation fails, rejects, or is blocked (`false` / `null`), AWE cleans up the transient snapshot and keeps the panel (and its descendants) mounted in the workspace.
- **Zero-Boilerplate Routing**: `mountAweWorkspace` (and `<AweWorkspace>`) inspects `isPopoutWindow()` automatically (`autoHandlePopout: true` by default) and mounts `PopoutHostController` inside your active framework context instead of booting a duplicate main workspace.

---

## Standard Panel Orientation Symmetry (`col` / `row`)

Unlocked `standard` panels (`!panel.state?.lockOrientation`) automatically adapt orientation to the seam axis on dock (`horizontal` -> `'row'`, `vertical` -> `'col'`), preserve orientation when undocked (`floatPanel` keeps `'row'` or `'col'` and swaps portrait `defaultFloatingSize` to landscape), and mirror intrinsic sizing specs (`dockedSizing: 'intrinsic'` + `minWidth` / `discreteWidths`) identically across vertical and horizontal docks.

---

## Opt-Out Interleaved Undo / Redo

`WorkspaceController` enables `WorkspaceHistoryAdapter` + `InterleavedHistoryCoordinator` **by default** (`history: true`), and automatically wires `awe.history.undo` (`Ctrl+Z`) and `awe.history.redo` (`Ctrl+Shift+Z` / `Ctrl+Y`) in `globalCommandRegistry`.

- Pass `history={{ documentAdapter }}` to interleave app document mutations with workspace layout changes.
- Pass `history={false}` for zero-cost opt-out (zero snapshots allocated, zero listeners attached).

---

## Custom Shapes & Circular Panels (`CIRCLE_SHAPE_ADAPTER`)

Opinionated circular UI widgets were moved out of AWE packages, while the underlying shape primitives remain in `@awe/core` (`@awe/core/shapes`):

```ts
import { registerCircleShapeAdapter } from '@awe/core';
import { computeRadialDistribution } from '@awe/core/shapes';
```

Register `registerCircleShapeAdapter()` once, tag a floating panel with `state: { shape: 'circle', dockedBehavior: 'revert-to-variant' }`, and position buttons in your own UI library using `computeRadialDistribution(count, cx, cy, radius)`. `@awe/dom`'s `FloatingWindowView` automatically enforces 1:1 aspect-ratio locking, circular `clip-path`, and corner-dot resize handles. Custom floating views can also mark elements with `data-awe-move-handle="true"` (reposition drag) or `data-awe-dock-handle="true"` (seam/tab dock drag).

---

## Custom Animation Libraries (`animejs`, GSAP, Motion)

`@awe/core` and `@awe/dom` mutate geometry directly on Light-DOM nodes and reserve CSS transitions solely for `--awe-transition-duration`, `--awe-transition-easing`, and `--awe-dock-scale`. Your panel bodies (`bodyEl`) and application chrome are standard DOM subtrees, so you can run `animejs` (or GSAP / Web Animations API) directly inside React/Svelte panel components with zero VDOM or Shadow DOM interference. Call `globalAnimationController.setEnabled(false)` (or set `--awe-transition-duration: 0ms`) if you prefer external timelines to drive shell transitions without CSS transition overlap.

---

## Migration Checklist for Consumer Repositories

1. **Consumer Desktop App (`vVault`)**:
   - Remove `@tailwindcss/vite`, `tailwindcss`, `awe-bridge.css`, `@awe/extended/AppFrame` alias, and `awe.d.ts` type shims.
   - Depend on `@awe/core`, `@awe/dom`, and `@awe/react`. Import `@awe/dom/styles.css` in `main.tsx`.
   - Map your app's CSS tokens onto `--awe-*` variables on your root container.
   - Set `"decorations": false` in `tauri.conf.json`, add window + webview permissions to `capabilities/default.json`, and call `globalPlatformRegistry.setHostBridge(createTauriHostBridge({ getCurrentWindow, WebviewWindow }))`.
   - Replace `useWorkspaceState` + manual `Ctrl+Z` listeners with `<AweWorkspace history={{ documentAdapter }} renderBoundaryPrompt={...} />`.
2. **Design System (`Praxis`)**:
   - No mandatory changes required (StyleX `praxisVars` bind directly onto `--awe-*` variables in the host app).
   - Optional convenience: expose surface, border, and text tokens as plain `--praxis-*` CSS variables alongside existing `--praxis-accent-primary` on `PraxisProvider` for plain-CSS consumers.
