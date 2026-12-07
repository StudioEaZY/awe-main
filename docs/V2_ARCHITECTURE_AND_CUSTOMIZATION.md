# AWE v2 Architecture, Sizing Laws & Zero-Cost Customization

AWE separates minimal layout math from optional chrome and undo stacks using a 3-layer opt-out / opt-in contract. Code you disable pays zero runtime allocation and zero listener cost.

---

## 1. Three-Layer Zero-Cost Model

1. **Layer 0 — Baremetal Core (`/src/toolkit/` & `/src/toolkit/engine/`)**
   Pure geometry, `LayoutEngineAdapter`, non-guillotine 2D `SeamGrid` math, panel lifecycle primitives, `definePanel()`, `ShapeRegistry`, `CollapseManager`, `IconRegistry`, `GripRegistry`, and `src/toolkit/dpi.ts`. Contains zero React closure bloat, zero Lucide imports, and zero undo/context-menu runtime cost.
2. **Layer 1 — Toolkit Extended Opt-Ins (`/src/toolkit-extended/`)**
   Modular chrome (`UnifiedDesktopHeader`, `DecoupledDesktopHeader`, `TabFirstDesktopHeader`), `DEFAULT_ICON_PACK`, `WorkspaceHistoryAdapter` + `useWorkspaceHistory`, `awe-modules/` IoC loader, `TouchModeProvider`, standalone `createClassicIdeLayoutEngine`, and `createTabbedStackEngine`. Dev-only context menus (`usePanelContextMenu`) render nothing and bind zero listeners unless `{ devMode: true }`.
3. **Layer 2 — Standard Preset (`createStandardWorkspace`)**
   Single call that wires an engine (`'seam-grid' | 'classic-ide' | 'tabbed-stack'`), icons, commands, control filter (`null` to strip default buttons), history depth, and `awe-modules/` imports with optional Vite compile-time strip guards (`__AWE_HISTORY__`, `__AWE_DEV_CONTEXT_MENU__`, `__AWE_POPOUT__`).

---

## 2. Shipped Engines & Visualizer Auto-Sync

| Engine Factory | Layer | Visualizers | Role |
| :--- | :--- | :--- | :--- |
| `createSeamLayoutEngine` | Core (`seamEngineAdapter.tsx`) | `awe.viz.edge-line` (`SeamEdgeLineVisualizer`) | Non-guillotine 2D track grid (default). |
| `createClassicIdeLayoutEngine` | Extended (`engines/classicIdeEngine.tsx`) | Classic edge rail visualizer | Zero-SeamGrid 4-rail IDE shell. |
| `createTabbedStackEngine` | Extended (`engines/tabbedStackEngine.tsx`) | Tabbed deck visualizer | Full-screen tabbed viewport built on SeamGrid. |

Switching engines updates `preferredVisualizerIds` automatically so Core `SeamEdgeLineVisualizer` activates for SeamGrid without stale overlays lingering across engine swaps.

---

## 3. Declarative Panels (`definePanel` + Templates) & Smart Mode

Registering panels with `definePanel()` in [PanelRegistry.ts](file:///c:/EaZYDev/awe_main/src/toolkit/PanelRegistry.ts) or the canonical templates in [PanelTemplates.ts](file:///c:/EaZYDev/awe_main/src/toolkit/PanelTemplates.ts) (`defineCorePanel`, `defineStandardRailPanel`, `defineStandardStripPanel`, `defineWindowPanel`, `defineShapedPanel`) declares variant, default dimensions, sizing spec, shape, tab position, handle location, collapse policy, and control filter in one object. For `standard` panel React bodies, wrap with `StandardPanelShell` ([StandardPanelShell.tsx](file:///c:/EaZYDev/awe_main/src/toolkit-extended/templates/StandardPanelShell.tsx)) so orientation handshakes and docked clamping work without manual sizing glue:

```ts
const ToolsBlueprint = defineStandardRailPanel({
  type: 'toolbar',
  title: 'Photoshop Tools',
  component: GraphicToolsPanel,
  discreteWidths: [46, 80],
  rowHeight: 46,
  defaultFloatingSize: { width: 46, height: 500 },
});
```

`globalPanelRegistry.createPanelInstance(type, overrides)` instantiates panels directly from these defaults. In `PanelCreatorModal`, **Smart Mode** (default `true`) launches registered blueprints immediately with zero customization overrides.

---

## 4. Role-Accurate Docked Sizing Laws & DPI Scaling

- **DPI Normalization (`src/toolkit/dpi.ts`)**: `getEffectiveScale(el)` computes `rect.width / el.offsetWidth` and CSS transform scale; `toLocalDelta` converts viewport pointer deltas into CSS-pixel deltas so dragging and track resizing match pointer motion across zoom levels and HiDPI monitors.
- **Docked `Standard` Panels**: Use `dockedSizing: 'intrinsic'` (with `minWidth` or `discreteWidths`) and zero forced `80px` minimum. A discrete panel such as `discreteWidths: [46, 80]` locks at `fixedPx: 46` (no stretch), clamps its header/controls to `46px` or `80px`, and snaps between discrete widths via `onSetDockedPanelSize`. Flexible `Standard` panels without intrinsic width constraints docked inward into `Core` open at `>= 44%` weight (`140px` min col / `100px` min row).
- **Floating `Standard` Panels**: Remain freely resizable with empty canvas spacing preserved inside their own body.
- **Docked `Core` Panels**: Flex to fill available track weight (`minWidth` / `minHeight` customizable, `null` disables the minimum). Inward `Core`-inside-`Core` docking is suppressed by default (`SeamDropPolicy.allowCoreInCore = false`) so dragging a `Core` panel next to another `Core` splits their parent container instead of stacking nested `CORE` headers, while `Standard` and `Window` panels still dock inward into `Core`.
- **Docked `Window` Panels**: Use `computeWindowMinSize()` and `syncSharedIntrinsicTracks()`: if holding only `standard` children, children hold their intrinsic widths and resizing the window reveals empty body canvas (`1fr` spacer); whenever a `core` or `window` child shares a column/row with a `standard` child and has zero other flex tracks in that axis, that track unlocks to flex so `core` never clamps to a toolbar width, and `SeamGridRenderer` normalizes `< 1.0fr` weights to eliminate dead voids.
- **Disjoint Seam Crossing (`resizeSeamTrackWithCascade`)**: Phantom overlap tracks (tracks with zero strictly contained cells) enforce `0px` minimum and swap cleanly across disjoint adjacent seams during resize, so resizing a horizontal split in one column never shifts or resizes panels in an independent column.
- **`app-frame` Guardrails**: Panels with `variant === 'app-frame'` or `type === 'app-frame'` block collapse, deep-collapse, close, float/undock, fullscreen, popout, and drag actions unless explicitly opted in via `state.allowAppFrameActions = true`.

---

## 5. Tiered `IconRegistry` & `awe-modules/` IoC Extension

- `globalIconRegistry` (`src/toolkit/IconRegistry.tsx`) splits icons into 5 tiers: `'controls' | 'chrome' | 'workspace' | 'app' | 'dev'`. Replacing an icon via `globalIconRegistry.override(tier, id, Component)` propagates reactively to `<CoreIcon />` across Core and `<Icon />` across Extended with zero Lucide imports in `src/toolkit/`.
- `loadAweModules(import.meta.glob('./awe-modules/**/*.{ts,tsx}', { eager: true }))` registers application icons, grips, shapes, collapse rail visuals, visualizers, headers, and commands via `defineAweModule(...)` without Toolkit Extended hardcoding app import paths (`@awe-modules` Vite alias supported).

---

## 6. Arbitrary Shapes, 4-Side Tabs/Handles & Deep Collapse

- **Arbitrary Shapes (`ShapeRegistry.tsx`, `splineMath.ts`)**: Panels resolve shape behavior through `globalShapeRegistry` (`clip-path`, `svg-path`, Catmull-Rom `spline`, or `custom` masks) plus `containsPoint` hit-testing instead of hardcoded circle checks. Docked custom-shaped panels default to `'revert-to-variant'` unless overridden via `dockedBehavior: 'preserve-shape'`.
- **4-Side Tabs & Handles**: All panel variants (`core`, `window`, `standard`) support `state.tabPosition` (`top | bottom | left | right`). `window` containers also support 4-side `state.handleLocation`.
- **Tab-Strip Collapse & Deep Collapse (`CollapseManager.ts`, `CollapseVisualRegistry.tsx`)**:
  - `resolveCollapseAxis(panel, hostGrid?)` aligns the fold edge with `tabPosition`, `window` `handleLocation`, `center` horizontal preference, and SeamGrid topology checks (e.g., split column panels fold horizontally so stacked siblings are never crushed).
  - **Normal Collapse** (`Alt+Z`, double-clicking `PanelHandle`, or Collapse control button / context menu): collapses floating windows to their compact header/tab strip and folds matching docked strip tracks to `28px`.
  - **Deep Collapse** (`Alt+Shift+Z`, `Shift + Double-Click` on `PanelHandle`, `Shift + Click` Collapse button, or context menu `Deep Collapse (2×∞ Rail)`): shrinks docked SeamGrid tracks (`collapseSeamCell`) and floating windows down to a `16px` (`DEFAULT_DEEP_COLLAPSE_RAIL_PX`) `dots-2x-inf` rail while freeing track weight for sibling panels; `expandSeamCell` restores prior weights and `fixedPx`.

---

## 7. Undo/Redo History (`WorkspaceHistoryAdapter`) & Touch Mode

- **Unified Interleaved Document + Layout Undo/Redo (`InterleavedHistoryCoordinator`, `HistoryBoundaryToast`, `useWorkspaceHistory`)**: Disabled (`enabled: false`) pays zero listener or cloning cost. When a host app pipes its document undo adapter via `useWorkspaceHistory({ documentAdapter })`, layout and document mutations interleave chronologically with non-intrusive boundary gates:
  - **Layout → Document boundary**: Trailing layout changes undo immediately; crossing into document changes warns once (`layout-to-document-hint`) and opens a 15-second active session (reset on timeout or any new mutation). Redo always streams straight through without blocking warnings.
  - **Document → Layout boundary**: Hitting a buried layout run while undoing document changes pauses with a boundary gate (`document-to-layout-gate`): pressing `↑` / `↓` (or clicking the toast) enters that layout run (where normal `Ctrl+Z` continues through the rest of the run until its exit hint), while pressing `Ctrl+Z` bypasses the layout run and continues document undo.
  - Standalone shortcuts default to `'Ctrl+Z'` / `'Ctrl+Shift+Z'` and can be rebound via `undoShortcut` / `redoShortcut` or `globalCommandRegistry.assignShortcut`.
- **In-Panel Body History (`usePanelBodyHistory`)**: Deep-customization panels call `recordBodyChange(description, before, after, apply)` to share the workspace `Ctrl+Z` / `Ctrl+Shift+Z` stack.
- **Resilient Touch Mode Hitboxes (`src/toolkit/styles.css`)**: `[data-awe-touch-mode="true"]` and `[data-awe-simulated-touch="true"]` expand pointer hitboxes via zero-distortion `::after` hit-slop overlays on `[data-awe-handle="true"]`, `[data-awe-seam-handle="true"]`, `[data-awe-collapse-rail="true"]`, and minimum `36px` touch targets on tabs and window control buttons.

---

## 8. Package Entry Points (`@awe/core` & `@awe/extended`)

AWE exposes clean package boundaries without altering internal folder layout:

- **Internal / Monorepo Aliases** (`tsconfig.json` `paths` + `vite.config.ts` `resolve.alias`):
  - `@awe/core` -> `src/toolkit/index.ts`
  - `@awe/core/engine` -> `src/toolkit/engine/index.ts` (headless pure TypeScript engine, zero React/DOM)
  - `@awe/core/styles.css` -> `src/toolkit/styles.css`
  - `@awe/extended` -> `src/toolkit-extended/index.ts`
- **Local Package Manifests (`packages/awe-core`, `packages/awe-extended`) & Root `exports`**:
  - External Vite/TypeScript apps can depend on `file:../awe_main/packages/awe-core` (`@awe/core`) and `file:../awe_main/packages/awe-extended` (`@awe/extended`), or import subpaths from the root package (`awe-workspace-engine/core`, `awe-workspace-engine/extended`).
  - Keep app customizations in `awe-modules/` and `definePanel()` blueprints so syncing upstream updates stays conflict-free.
