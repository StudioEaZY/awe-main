# Demo 3 (`Demo3App.tsx`) Modernization Roadmap

[`src/demos/demo3-eazy/Demo3App.tsx`](../src/demos/demo3-eazy/Demo3App.tsx) currently preserves Option A legacy parity using `useWorkspaceState`, `<WorkspaceLayout lifetimeMode="geometry-overlay">`, and Tailwind wrappers under `src/demos/shared-kit/`. Use the four incremental phases below to migrate Demo 3 onto the lean framework-agnostic engine (`@awe/core`, `@awe/dom`, `@awe/react`) without breaking workspace behavior.

---

## Phase 1 — Replace Legacy `<WorkspaceLayout>` + `useWorkspaceState` with `<AweWorkspace>`

- **Current state**: `Demo3App.tsx` passes ~26 imperative callback props into `<WorkspaceLayout lifetimeMode="geometry-overlay" ...>` and mounts a separate `useWorkspaceHistory` + `WorkspaceHistoryProvider` wrapper.
- **Target**: Replace `useWorkspaceState` + `useWorkspaceHistory` + `<WorkspaceLayout>` with `<AweWorkspace>` (from `@awe/react`) backed by `WorkspaceController`.
  - Pass `history={{ documentAdapter: documentHistoryAdapter }}` directly to `<AweWorkspace>`.
  - Render `<HistoryBoundaryToast>` via `<AweWorkspace renderBoundaryPrompt={(prompt, actions) => ...} />`.
  - Keep `DemoAppContext.Provider` wrapping `<AweWorkspace>` so React context flows into every docked, tabbed, floating, and popout panel portal with zero unmount.
- **Done when**: `Demo3App.tsx` no longer imports `useWorkspaceState`, `WorkspaceLayout`, `useWorkspaceHistory`, or `WorkspaceHistoryProvider`.

---

## Phase 2 — Replace `window` CustomEvent Bus with Typed `EventBus` / `CommandRegistry`

- **Current state**: `Demo3App.tsx` registers raw `window.addEventListener` / `window.dispatchEvent` channels (`awe:open-plugin-manager`, `awe:layout-engine-switch`, `awe:layout-engine-query`).
- **Target**:
  - Register `demo.plugins.open` and `demo.engine.switch` in `globalCommandRegistry` (`@awe/core`) or subscribe on `controller.eventBus` (`EventBus`).
  - Remove raw `window.dispatchEvent(new CustomEvent('awe:...'))` calls from `Demo3App.tsx` and the Dev Hub tabs.
- **Done when**: Zero `window.addEventListener('awe:...')` listeners remain in `Demo3App.tsx`.

---

## Phase 3 — Remove Manual Popout URL Branching

- **Current state**: `Demo3App.tsx` inspects `urlParams.get('popout') === 'true'` manually and constructs a separate `popout-workspace` layout + `Dock Back to Main` overlay button.
- **Target**: Rely on `<AweWorkspace autoHandlePopout />` (enabled by default in `mountAweWorkspace`), which detects `isPopoutWindow()` automatically and boots `PopoutHostController` with full `SeamGridView`, tabs, floating windows, undo/redo, and `AppFrameView`'s built-in **Dock Back** button (`Ctrl+Shift+R`).
- **Done when**: `buildPopoutSystemLayouts`, `handleDockPopoutBackToMain`, and `urlParams.get('popout')` checks are removed from `Demo3App.tsx`.

---

## Phase 4 — Replace `src/demos/shared-kit/` Tailwind Chrome & Modals

- **Current state**: Demo 3 depends on `src/demos/shared-kit/` Tailwind-styled headers, `PanelCreatorModal`, `PanelContextMenu`, and `StandardPanelShell`.
- **Target**:
  - Import `@awe/dom/styles.css` and map app theme tokens onto `--awe-*` CSS custom properties (either plain CSS or Praxis `praxisVars`, matching [`examples/praxis-demo`](../examples/praxis-demo)).
  - Supply custom headers/toolbars only where needed via `<AweWorkspace slots={{ appTitlebar, appMenuBar, panelTitlebar, panelHeader, panelSubheader }} />`.
  - Port `PanelCreatorModal`, `PluginManagerModal`, and panel context menus to your chosen UI library (e.g. Praxis) so `src/demos/shared-kit/` can be retired cleanly.
- **Done when**: `Demo3App.tsx` has zero imports from `../shared-kit` and zero Tailwind utility classes.
