import { DocPage } from '../types';

export const CORE_ARCHITECTURE_PAGES: DocPage[] = [
  {
    id: 'lean-engine-architecture',
    slug: 'lean-engine-architecture',
    title: 'Lean Core Architecture (@awe/core, @awe/dom, @awe/react, @awe/svelte)',
    category: 'Core Architecture',
    description: 'Framework-agnostic Light-DOM container engine, pure CSS --awe-* tokens, Tauri v2 bridge, and thin React/Svelte adapters.',
    content: `
# Lean Core Architecture

AWE separates **spatial containers and layout physics** from **application UI controls**:

- **\`@awe/core\`**: 100% pure TypeScript engine (\`SeamGrid\`, \`projectFullscreenSeamGrid\`, \`WorkspaceController\`, \`DynamicSignalStore\` / \`DynamicProfileRegistry\` + opt-in profile factories, \`ShapeRegistry\` + \`CIRCLE_SHAPE_ADAPTER\` + \`circleMath\`, \`InterleavedHistoryCoordinator\`, \`createTauriHostBridge\`, \`PopoutChannel\`). Zero React, DOM, Tailwind, or Lucide imports.
- **\`@awe/dom\`**: Imperative Light-DOM container engine (\`mountAweWorkspace\`, \`AppFrameView\`, \`SeamGridView\`, \`PanelContainerView\`, \`PanelBodyPool\`, \`FloatingWindowView\`, \`SameOriginPopoutManager\`, \`PopoutHostController\`, \`KeyboardDispatcher\`) and flat \`@layer awe\` CSS (\`awe.css\`) themed via \`--awe-*\` CSS custom properties.
- **\`@awe/react\` & \`@awe/svelte\`**: Thin portal/mount bridges mounting React or Svelte components into persistent \`bodyEl\` containers with zero remounts across dock, tab, float, and live browser popout transitions.

## Chromeless Independent Windows, Cross-Window Docking & Floating Policy

- **Chromeless Popouts**: Browser workspaces promote \`isPopoutRoot\` \`SeamGrid\` roots via \`SameOriginPopoutManager\` without remounts; Tauri workspaces boot \`PopoutHostController\` with \`windowChrome: 'none'\` and zero duplicate chrome or Dock Back buttons.
- **Bidirectional Cross-Window Docking**: Dragging across \`Main <-> Popout <-> Popout\` runs live \`SeamGrid\` & tab-strip hit-testing inside the hovered window and auto-closes emptied popouts.
- **Close & Floating Policies**: \`popoutCloseBehavior\` (\`'return' | 'close'\`), \`popoutFloatingBehavior\` (\`'route-to-main' | 'popout-new-window' | 'local'\`), and \`floatingMode\` (\`'auto' | 'in-window' | 'native-window'\` on Tauri desktop).
- **Non-Destructive Fullscreen**: \`projectFullscreenSeamGrid\` suppresses non-target docked panels strictly inside \`AppFrame\`, keeps docked \`visibleInFocusMode: true\` panels and floating panels (unless \`visibleInFocusMode === false\`) visible, and restores exact layout weights.
- **Fixed Axis Locks**: \`panel.state.fixedWidth\` / \`fixedHeight\` lock matching \`SeamGrid\` tracks and floating resize edges per axis.
- **Dynamic Standard Profiles**: \`DynamicSignalStore\` + \`evaluateDynamicProfile\` drive conditional standard panels from ordered \`if / else if\` signal rules with zero baked-in domain baggage.

## Starter Chrome vs. Full Slot Customization

\`@awe/dom\`'s default panel titlebar (\`PanelContainerView\`) is a zero-config starter fallback, not a fixed skin:

- Replace any primitive via \`appFrameSlots\` / \`panelSlots\` (\`mountAweWorkspace\` & \`AweWorkspace.svelte\`) or \`slots\` (\`@awe/react\` \`<AweWorkspace>\`).
- Filter or remove default buttons via \`panel.state.controlFilter\` (\`string[] | null\`).
- Hide the default role pill with \`.awe-panel-role-tag { display: none; }\` or a custom \`panelTitlebar\` slot.
- Mark custom drag/dock handles with \`data-awe-move-handle="true"\` and \`data-awe-dock-handle="true"\`.
    `
  },
  {
    id: 'demo3-modernization-roadmap',
    slug: 'demo3-modernization-roadmap',
    title: 'Demo 3 Modernization Roadmap',
    category: 'Core Architecture',
    description: '4-phase checklist to migrate Demo3App.tsx from legacy WorkspaceLayout and shared-kit Tailwind wrappers onto @awe/react.',
    content: `
# Demo 3 (\`Demo3App.tsx\`) Modernization Roadmap

1. **Phase 1 — Replace Legacy \`<WorkspaceLayout>\` + \`useWorkspaceState\`**: Switch to \`<AweWorkspace history={{ documentAdapter }} renderBoundaryPrompt={...} />\` backed by \`WorkspaceController\`.
2. **Phase 2 — Replace \`window\` CustomEvent Bus**: Move \`awe:open-plugin-manager\`, \`awe:layout-engine-switch\`, and \`awe:layout-engine-query\` to \`CommandRegistry\` / \`controller.eventBus\`.
3. **Phase 3 — Remove Manual Popout URL Branching**: Drop manual \`urlParams.get('popout')\` handling in favor of \`<AweWorkspace autoHandlePopout />\` (\`PopoutHostController\`).
4. **Phase 4 — Retire \`src/demos/shared-kit/\` Tailwind Chrome**: Style containers via \`@awe/dom/styles.css\` + \`--awe-*\` tokens and port Demo 3 modals/context menus to a standalone UI kit or Praxis.
    `
  },
  {
    id: 'wiki-index',
    slug: 'index',
    title: 'Adaptive Workspace Engine: Developer Index',
    category: 'Core Architecture',
    description: 'Entry point to the developer-facing architecture and API reference.',
    content: `
# Adaptive Workspace Engine (AWE) Documentation

Welcome to the developer-facing documentation for the Adaptive Workspace Engine.

AWE bridges traditional React component borders to provide workstation-grade multi-window docking, split panes, floating containers, and recursive nested layouts.

---

## 🌟 The Core Contract: Everything is a Panel

Every docking model—from IDEs to creative suites—maps back to one structural concept: **Everything is a Panel**.

Panels assume one of four explicit architectural roles:

1. **App Shell (\`app-frame\`)**: Root desktop container. Hosts native window dragging via \`HostWindowBridge\` (Tauri \`data-tauri-drag-region\`, CEF + winit IPC \`startWindowDrag\`, or CSS \`-webkit-app-region\`). Cannot be undocked or closed.
2. **Standard Panel (\`standard\`)**: Secondary or tool pane. Supports dynamic flexbox orientation (\`col\` or \`row\`). Placed into grid zones (\`left\`, \`right\`, \`bottom\`) or floats freely.
3. **Group Window Panel (\`window\`)**: Logical container managing multiple grouped child panels as one movable unit. Strictly locked to vertical column flexbox layout pointing up (\`orientation: 'col'\`), preserving its alternative aesthetic handle.
4. **Core Panel (\`core\`)**: Main stage/viewport pane. Fills available viewport space and exposes **inward docking target zones**. Strictly locked to vertical column flexbox layout pointing up (\`orientation: 'col'\`).

---

## 🧭 Architectural Tiers

1. **Headless Engine (\`/src/toolkit/engine/\`)**: Pure TypeScript \`LayoutEngineAdapter\` contract (\`layoutEngineAdapter.ts\`), non-guillotine 2D SeamGrid math (\`seamGrid.ts\`), composable rules & 5 spatial profiles (\`seamRules.ts\`, \`seamProfiles.ts\`), drop zone solver (\`seamZoneEngine.ts\`), Single-JSON \`v2\` serialization (\`seamSerialization.ts\`), mount-once slot coordinator (\`ViewLifetimeManager\`), and \`VisualizerRegistry\`. Zero React or Zustand imports.
2. **Toolkit Core (\`/src/toolkit/\`)**: Engine-agnostic React shell (\`WorkspaceLayout\`, \`PersistentViewHost\`, \`PanelWrapper\`, \`FloatingWindow\`), \`definePanel()\`, \`ShapeRegistry\`, \`CollapseManager\`, \`IconRegistry\`, DPI normalization (\`dpi.ts\`), plus tree-shakeable opt-in \`createSeamLayoutEngine\` (\`seamEngineAdapter.tsx\`).
3. **Toolkit Extended (\`/src/toolkit-extended/\`)**: Production shells, \`createStandardWorkspace\`, standalone \`engines/classicIdeEngine.tsx\` and \`engines/tabbedStackEngine.tsx\`, \`WorkspaceHistoryAdapter\`, \`awe-modules/\` loader, headers, and dev-gated context menus.
4. **Demos Layer (\`/src/demos/\`)**: Concrete application implementations injecting the chosen \`LayoutEngineAdapter\` at the call site.
    `
  },
  {
    id: 'component-injection',
    slug: 'component-injection',
    title: 'Component Injection & Slot Model',
    category: 'Core Architecture',
    description: 'The 3 pathways for rendering panel content and the resolution priority cascade.',
    content: `
# Component Injection & Slot Model

AWE supports 3 distinct pathways for rendering panel content without mandatory boilerplate:

## 1. Direct Children Slot (Direct JSX)
Pass standard React children directly into \`<PanelWrapper />\`. Best when composing panels statically in JSX.

\`\`\`tsx
<PanelWrapper panel={panel}>
  <MyCustomContent user={currentUser} />
</PanelWrapper>
\`\`\`

## 2. Descriptor Component Slot (\`panel.component\`)
Attach a React component or render function directly to the \`PanelDescriptor\` object in state. Best for dynamic layouts without global registration.

\`\`\`tsx
const metricsPanel: PanelDescriptor = {
  id: 'system-metrics',
  type: 'metrics',
  title: 'System Metrics',
  zone: 'right',
  component: () => <LiveMetricsView refreshInterval={1000} />,
};
\`\`\`

## 3. Global Panel Registry (\`globalPanelRegistry\`)
Register component constructors against a string type key. Best for layouts serialized to JSON or \`localStorage\`.

\`\`\`tsx
import { globalPanelRegistry } from './toolkit';

globalPanelRegistry.register('metrics', LiveMetricsView);
\`\`\`

---

## Content Resolution Pipeline

When rendering a panel, \`PanelBody\` resolves content using this strict precedence cascade:

1. **Direct JSX Children** (\`<PanelWrapper>{children}</PanelWrapper>\`)
2. **Component Prop** (\`<PanelBody Component={CustomComponent} />\`)
3. **Descriptor Slot** (\`panel.component\`)
4. **Global Registry Lookup** (\`globalPanelRegistry.get(panel.type)\`)
5. **Custom Content Fallback** (\`panel.customContent\`)
6. **Unregistered Fallback UI** (\`"Unregistered panel type: <type>"\`)

---

## Header Slot Resolution Pipeline (Zig-Style Explicit Precedence)

In accordance with strict deterministic design (no hidden magic, explicit control flow), \`PanelHeaderComponent\` resolves header chrome through an exact 4-step cascade:

1. **Direct Slot Override** (\`panel.headerComponent\`): Explicit slot on the descriptor. Gives hardliners 100% full control over header rendering with zero runtime registry dependencies.
2. **Custom Registry Hook** (\`globalHeaderRegistry.get(panel.headerVariant).render\`): Executes user-registered header render functions.
3. **Built-in Variant Handler** (\`'unified'\` | \`'app-shell'\` | \`'custom'\` | \`'none'\`): Built-in deterministic handlers.
4. **Role-Based Default** (\`WindowHeader\` | \`StandardHeader\` | \`CoreHeader\`): Default 3-header pipeline.
    `
  },
  {
    id: 'registries-and-extensions',
    slug: 'registries-and-extensions',
    title: 'The 3 Registries & Extensions System',
    category: 'Core Architecture',
    description: 'Baremetal catalog (Panels, Commands, Layouts) and Tier 2 PluginManager for modular add-ons.',
    content: `
# The 3-Tier Registry Architecture & Extensions

In addition to "Everything is a Panel", AWE introduces the principle that **every user-facing entity is a registry**. This prevents the layout engine's blank canvas from remaining uninformed, turning it into a typed, addressable system without coupling to domain business logic.

---

## 1. Baremetal Panel Registry (\`PanelRegistry\`)
Located at \`/src/toolkit/PanelRegistry.ts\`.

Stores component constructors, categories, classification tags, and origin metadata via \`PanelSource\`:
- **\`system\`**: Structural containers (\`app-frame\`, \`window\`). Rigid outer boundaries that cannot be undocked or closed by users.
- **\`developer\`**: Built-in application panels created by the core engineering team.
- **\`user\`**: User-created or cloned palettes (e.g. tear-off submenus, custom command toolbars). Default to \`isUserEditable: true\`.
- **Extensible Strings (\`(string & {})\`)**: Custom origin tags (e.g., \`plugin:audio-master\`, \`marketplace\`) accepted natively by Core.
- **Zero-Coupling Guarantee**: Core has **zero knowledge** of plugin loaders or manifests. It stores generic panel definitions and an optional \`metadata\` bag, treating all valid sources with identical docking, spatial geometry, and layout priority.

\`\`\`tsx
import { globalPanelRegistry } from './toolkit';

// Host developer panel
globalPanelRegistry.register('color-wheels', ColorWheelsComponent, 'standard', {
  source: 'developer',
  title: 'Color Grading',
  tags: ['color', 'grading', 'tools'],
});
\`\`\`

---

## 2. Extensions & Add-ons Architecture (\`PluginManager\` Reference Pattern)
Demonstrated in \`/src/demos/plugins/PluginManager.ts\`.

AWE focuses strictly on UI/UX workspace layout, windowing, and chrome. Core's \`PanelRegistry\` accepts any arbitrary \`source: string\` origin. For applications that require modular extensions, the demo layer provides a reference implementation (\`PluginManager\`):
- Bridges directly into Baremetal Core without security risks, memory leaks, or performance overhead.
- When enabled, \`PluginManager\` registers panels into \`globalPanelRegistry\` with \`source: manifest.id\` and registers commands into \`globalCommandRegistry\`.
- When disabled, panels and commands are immediately unregistered, leaving no lingering event listeners or memory references.
- Visual inspection modal accessible via **\`Shift + F10\`** in Demo 3.

\`\`\`tsx
import { globalPluginManager } from '../demos/plugins';

// Register modular plugin bundle
globalPluginManager.register({
  id: 'audio-master',
  name: 'Audio Mastering Suite',
  version: '1.0.0',
  panels: [
    {
      type: 'audio-visualizer',
      component: AudioVisualizerComponent,
      title: 'Audio Spectrum Analyzer',
    }
  ],
  commands: [
    {
      id: 'audio.normalize',
      name: 'Audio: Normalize Peaks',
      canExecute: (ctx) => ctx.activePanelId === 'audio-visualizer',
      handler: (ctx) => normalizeAudioTracks(),
    }
  ],
});
\`\`\`

---

## 3. Command Registry 2.0 (Modern Operator Pattern)
Located at \`/src/toolkit/CommandRegistry.ts\`.

Central catalog of executable actions, tools, operators, and scripts modeled on Blender (\`bpy.ops\`) and VS Code (\`workbench.action.*\`).
- **Canonical Namespaced Strings**: Primary identity is always a dot-notation string (e.g. \`awe.panel.float\`, \`awe.layout.reset\`, \`vector.mesh.subdivide\`). Eliminates runtime hashing and linear probing collisions entirely.
- **Namespace Freedom (Zero Forced \`awe.\` Prefix)**: Applications integrating AWE are **never forced to use the \`awe.\` prefix**. The \`awe.*\` namespace is reserved exclusively for the engine's built-in operators. Application and plugin code can register commands using any domain namespace (e.g. \`audio.track.normalize\`, \`cad.mesh.extrude\`, \`code.editor.format\`).
- **Dual-Map Architecture & Aliases**:
  - \`commands\`: Canonical map indexed by dot-notation primary IDs.
  - \`aliasMap\`: Backwards-compatibility and alternative alias lookup map. Resolves legacy colon IDs (\`cmd:panel-float\`, \`cmd:layout-reset\`), alternative names, and user shortcuts directly to canonical definitions with zero performance penalty.
- **Context Validators**:
  - \`canExecute(ctx)\`: Returns false to disable or gray out commands in context menus, toolbars, and palettes.
  - \`isVisible(ctx)\`: Returns false to completely hide commands from specific view modes or scopes.
- **Decoupled Handlers**: Handlers accept \`(ctx: CommandContext, args?: any)\` pure state context (\`activePanelId\`, \`focusedPanelId\`, \`selection\`, \`store\`) without React component closure state leaks.
- **Single Unified Registry with Swappable Shortcut Strategy (\`IShortcutPolicy\`)**:
  - \`StandardShortcutPolicy\`: 1:1 direct flat mapping with immediate collision detection for simple apps (<3 min setup).
  - \`ScopedShortcutPolicy\`: Multi-binding lists (\`Map<string, string[]>\`), 4-tier focus hierarchy evaluation (User > Scope Depth > Runtime Guard > Cycling), consecutive keypress and \`Shift+Key\` tool group cycling for pro desktop suites.
  - Configured explicitly via \`globalCommandRegistry.setShortcutPolicy('standard' | 'scoped')\` or in constructor options.
- **Separated Command Architecture**:
  - **AWE Native Commands (\`/src/toolkit-extended/defaultCommands.ts\` & \`index.ts\`)**: Strictly native layout, windowing, and toolbar structures (\`WORKSPACE_COMMANDS\`, \`PANEL_CONTROL_COMMANDS\`, \`SEPARATOR_COMMANDS\`) under canonical \`awe.*\` IDs. Zero domain tools baked into the toolkit.
  - **Demo Tools & Commands (\`/src/demos/commands/\`)**: Drawing, raster, vector, mesh, and demo commands (\`vector.ts\`, \`raster.ts\`, \`mesh.ts\`, \`edit.ts\`, \`view.ts\`, \`toolbar.ts\`) isolated in the Demos layer under \`demo.*\` IDs.
- **Central Active Context Fallback (\`getActiveContext\`)**: Registered by \`WorkspaceLayout\`. If global shortcuts or headless scripts trigger a command without passing \`ctx\`, the registry resolves active context automatically.
- **Pure Dot-Notation ID Architecture**: Every command is addressed by its canonical namespaced dot-notation ID (e.g. \`awe.panel.float\`, \`awe.layout.reset\`). Zero numeric ID dependencies or collisions.
- **Lifecycle Invariant (\`useCommand\`)**: Static commands (\`static: true\`, system, or developer) are never unregistered when panels unmount. Live React handlers are safely detached without blowing away keybindings or toolbar configurations.
- **Registry Manager (\`Shift + F12\`)**: Built strictly as a Floating Demo 3 Core Panel with tactile docking handle (\`PanelHandle\`), titlebar (\`PanelTitlebar\`), active shortcut policy toggle (\`Standard\` vs \`Scoped\`), shared shortcut warning badges, and customizable look switcher (\`Classic\`, \`Customize\`, \`Studio\`). Look 2 Toolbar Customization supports pluggable \`customToolbarItems\` with zero domain coupling baked into Extended.

---

## 4. Layout Registry & Persistence (\`useWorkspaceState\` / \`LocalStoragePersistenceAdapter\`)
Located at \`/src/toolkit/useWorkspaceState.ts\` and \`/src/toolkit-extended/persistence/\`.

Maintains default factory templates alongside custom user layout configurations in persistent storage.
- **Pluggable Persistence Adapter**: Core accepts a \`persistenceAdapter?: WorkspacePersistenceAdapter\` contract (\`loadSnapshot\`, \`saveSnapshot\`, \`clearSnapshot\`), keeping Baremetal Core completely uncoupled from storage APIs.
- **Debounced Auto-Persistence Addon**: Extended provides \`createLocalStoragePersistenceAdapter\` to automatically serialize user panel adjustments, floating coordinates, split dimensions, and tab stacks to browser \`localStorage\` across page reloads.
- **Instant In-Memory Reset (\`Ctrl + Alt + R\`)**: Clears the persisted snapshot and restores factory defaults without reloading the page.

---

## 5. Workspace Actions Decoupling & High-Frequency Render Isolation
Located at \`/src/toolkit/WorkspaceContext.tsx\` and consumed via \`useWorkspaceActions()\`.

Adheres to Rule 8 (*"Write React Like Zig — visible costs, zero hidden allocations, no magic"*):
- **Split Context Hierarchy**: Decouples mutating layout coordinate state (\`panels\`, \`columns\`, \`draggedPanelId\`) from static layout mutation callbacks (\`onClose\`, \`onDock\`, \`onPopout\`, \`onToggleFullScreen\`, \`onSelectTab\`).
- **Targeted Renders**: Structural containers (\`EaZYZoning\`, \`PanelNestedContainer\`) and hotspot menus (\`HotspotContextMenu\`) subscribe strictly to \`useWorkspaceActions()\`, avoiding re-render passes when adjacent panels move, resize, or update bounds.
- **Pointer Event Consolidation**: Eliminates duplicate \`mousemove\`/\`mouseup\` listeners, standardizing on Pointer Events (\`pointermove\`, \`pointerup\`, \`pointercancel\`) across \`useWorkspaceState\` and \`usePopoutState\`.
- **Gated Cross-Window I/O**: Multi-window spatial IPC (\`popoutChannel.ts\`) streams continuous drag events over \`BroadcastChannel\` in-memory, gating synchronous disk I/O (\`localStorage.setItem\`) strictly to disconnected fallbacks.

---

## 6. Engine Invariant Test Architecture (\`/scripts/invariants/\`)
Located at \`/scripts/invariants/\` and executed via \`npm run test:invariants\`.

Enforces structural invariants, role permissions, spatial math, and boundary rules across all architectural tiers using Separation of Concerns:
- **16 Domain-Isolated Suites**: Panel roles (\`01-panel-roles.ts\`), spatial geometry (\`02-spatial-geometry.ts\`), component registry (\`03-panel-registry.ts\`), command operator pattern (\`04-command-registry.ts\`), handle grips (\`05-panel-grips.ts\`), tab stacking/peeling (\`06-tab-manager.ts\`), zoning (\`07-zoning.ts\`), touch slop (\`08-pointer-slop.ts\`), dock cancellation (\`09-dock-cancellation.ts\`), persistence (\`10-persistence.ts\`), window popout IPC (\`11-popout-ipc.ts\`), platform OS profiles (\`12-platform.ts\`), circle panel (\`13-circle-panel.ts\`), variant retention (\`14-tab-variants.ts\`), docking integrity (\`15-dock-integrity.ts\`), and collapse engine (\`16-collapse-engine.ts\`).
- **Granular Execution**: Every suite can run standalone (e.g. \`npm run test:invariants:commands\`) or aggregated into the master runner (\`npm run test:invariants\`).
- **Zero-Coupling Contract**: Verifies that Core never imports outside itself and that Extended remains unopinionated.

---

## ⌨️ Global Engine Shortcuts
- **\`Alt + 1\`**: Switch to System 1 (Unified Desktop - EaZY).
- **\`Alt + 2\`**: Switch to System 2 (Decoupled Multi-Tier Classic).
- **\`Alt + 3\`**: Switch to System 3 (Tab-First Stacking).
- **\`Ctrl + Alt + R\`**: Reset Layout to factory defaults in-memory.
- **\`Shift + F12\`**: Open Registry Manager (floating Core Panel with docking handle).
- **\`Shift + F10\`**: Open Extensions & Plugins Manager.
- **\`Alt + Shift + P\`**: Open Panel Creator catalog.
- **\`Ctrl + Tab\`**: Toggle Full-Screen / Focus Mode on active Core viewport.
- **\`Alt + Shift + M\`**: Open Developer Hub modal.
- **\`Alt + Shift + D\`**: Open Demo Workspace Switcher.
- **\`Alt + Shift + H\`**: Open Architecture Documentation.
- **\`Escape\`**: Dismiss active modal dialogs and popup menus.
    `
  },
  {
    id: 'floating-windows',
    slug: 'floating-windows',
    title: 'Floating Windows & Coordinates',
    category: 'Core Architecture',
    description: 'Multi-window coordinate tracking, z-index elevation, and edge resizing.',
    content: `
# Floating Windows & Coordinates

Floating windows render in absolute space, breaking out of static grid constraints while maintaining synchronization with the layout store.

## Position & Size Model

\`\`\`typescript
export interface FloatingPosition {
  x: number;       // Horizontal left offset in pixels
  y: number;       // Vertical top offset in pixels
  width: number;   // Window current width
  height: number;  // Window current height
  zIndex: number;  // Focus stack depth coordinate
}
\`\`\`

## Navigation & Movement

- **Header Grab**: Dragging initiates from \`PanelTitlebar\` or \`PanelHeader\`.
- **Focus Elevation**: Clicking anywhere in a floating window brings it to the top of the floating z-index tier (600–699).
- **Edge Resizing**: Handled via corner resizer node or bottom-right grab node (\`.se-resize\`).
    `
  },
  {
    id: 'registry-manager-customize',
    slug: 'registry-manager-customize',
    title: '3-Tier Registry & Registry Manager (Customize)',
    category: 'Core Architecture',
    description: 'The 3-tier registry model (Panels, Commands, Layouts) and Universal Registry Manager with 3 switchable looks.',
    content: `
# 3-Tier Registry & Registry Manager Architecture

AWE extends "Everything is a Panel" to "Everything is a Registry":

## The 3 Core Registries

1. **PanelRegistry (\`/src/toolkit/PanelRegistry.ts\`)**:
   - Manages panel definitions, open source origins (\`developer\`, \`user\`, \`system\`, or third-party plugins), and default variants.
   - Pure baremetal with zero application or plugin coupling.

2. **CommandRegistry (\`/src/toolkit/CommandRegistry.ts\`)**:
   - Manages all executable commands, tools, objects, tags, and scripts.
   - Provides shortcut assignment, category and section filtering, live execution, and drag-to-palette creation.

3. **LayoutRegistry (\`/src/toolkit/LayoutRegistry.ts\`)**:
   - Stores factory layout presets and custom user workspace arrangements.
   - Powers deterministic in-memory resets without page reloads (\`Ctrl+Alt+R\`).

---

## Universal Registry Manager (\`Shift + F12\`)

The Registry Manager provides a unified, customizable catalog for exploring, executing, and organizing all registered tools, commands, and panels.

### 3 Built-in Switchable Looks

1. **Look 1: Classic (Cinema 4D Deep Inspector)**:
   - Full technical data table detailing Command Name, Assigned Shortcut, Command ID / Aliases, Plugin Origin, and Documentation.
   - Live shortcut assignment and instant command execution.
   - Direct "New Palette" generation from highlighted tools.

2. **Look 2: Customize Grid (Affinity / Illustrator Desktop Style)**:
   - Tones down raw technical IDs to focus on creative toolbars and palettes.
   - Navigation sidebar with **Tools**, **Toolbar**, and **Panels** categories.
   - Sectioned card grid with centered icons and clear typography.
   - Responsive column dropdown selector (1 to 6 columns) and fill-context toggle.

3. **Look 3: Studio Hybrid (Modern Workstation Architecture)**:
   - True to AWE's philosophy: a high-efficiency dual-pane workstation browser.
   - Left 60%: Interactive visual catalog with quick category chips and staged queue indicators.
   - Right 40%: Deep live Inspector showing full entity metadata, shortcut recorder, and live execution.
   - Bottom Staging Dock: Stage multiple tools into a queue, name the palette, and spawn it as an independent floating palette.
    `
  },
  {
    id: 'keybinding-policies',
    slug: 'keybinding-policies',
    title: 'Keybinding Policies (Standard vs Scoped Strategy)',
    category: 'Core Architecture',
    description: 'Single CommandRegistry core with swappable ShortcutPolicy strategy (Standard 1:1 flat vs Scoped multi-binding with tool cycling).',
    content: `
# Keybinding & Shortcut Policies (Standard vs. Scoped Strategy)

AWE scales from lightweight 3-minute utility tools to complex, pro-grade desktop creative suites (Blender, Photoshop, CAD).

Rather than fragmenting the API with multiple divergent registries (\`SimpleCommandRegistry\` vs. \`ProCommandRegistry\`), AWE uses a **Single Unified CommandRegistry with a Swappable Shortcut Strategy** (\`IShortcutPolicy\`).

---

## 1. Architectural Strategy Matrix

\`\`\`
                    ┌─────────────────────────┐
                    │     CommandRegistry     │
                    │   (Unified Single Core) │
                    └────────────┬────────────┘
                                 │ delegates shortcut resolution
                 ┌───────────────┴───────────────┐
                 ▼                               ▼
       [ Standard Policy ]               [ Scoped Policy ]
       - 1:1 Flat mapping                - Multi-binding lists (Map<string, string[]>)
       - Zero scope/depth math           - Focus-chain & active context traversal
       - Immediate collision alerts      - canExecute runtime guards & tool cycling
       - Opt-in for simple apps (<3 min) - Out-of-the-box ready for pro creative suites
\`\`\`

---

## 2. Choosing Your Policy: Deciding for Yourself

AWE does not enforce duplicate keys or complex scope traversal. Developers choose whether to use 1:1 standard bindings or multi-context scoping based on their project needs.

### Option A: Standard 1:1 Policy (Simple App in <3 Minutes)

If your app does not require shared keys, multiple canvas modes, or tool cycling, opt into the standard policy on startup:

\`\`\`typescript
import { globalCommandRegistry, StandardShortcutPolicy } from '@awe/toolkit';

// 1. Explicitly opt into standard 1:1 flat mapping
globalCommandRegistry.setShortcutPolicy(new StandardShortcutPolicy());

// 2. Register straightforward global hotkeys
globalCommandRegistry.registerMany([
  {
    id: 'app.file.save',
    name: 'Save File',
    shortcut: 'Ctrl+S',
    handler: () => saveFile(),
  },
  {
    id: 'app.edit.find',
    name: 'Find',
    shortcut: 'Ctrl+F',
    handler: () => openFindDialog(),
  },
]);
\`\`\`

---

### Option B: Scoped Policy (Context-Aware Multi-Binding)

In professional applications, the same key intentionally triggers different tools depending on the active workspace or panel.

For example, pressing \`B\`:
- In a **Vector Artboard**: Activates the Vector Path Brush.
- In a **Raster Canvas**: Activates the Pixel Paint Brush.
- In a **3D Viewport**: Activates Texture Paint.

\`\`\`typescript
import { globalCommandRegistry, ScopedShortcutPolicy } from '@awe/toolkit';

// 1. Enable scoped policy (default out-of-the-box)
globalCommandRegistry.setShortcutPolicy(new ScopedShortcutPolicy());

// 2. Register the same key 'B' for different workspace panels
globalCommandRegistry.registerMany([
  {
    id: 'awe.tool.vector.path-brush',
    name: 'Vector Path Brush',
    shortcut: 'B',
    restrictTo: 'vector-viewport',
    handler: (ctx) => activateVectorBrush(ctx),
  },
  {
    id: 'awe.tool.raster.brush',
    name: 'Paint Brush Tool',
    shortcut: 'B',
    restrictTo: 'raster-canvas',
    handler: (ctx) => activateRasterBrush(ctx),
  },
  {
    id: 'awe.tool.mesh.paint',
    name: '3D Texture Painter',
    shortcut: 'B',
    restrictTo: '3d-viewport',
    handler: (ctx) => activateTexturePaint(ctx),
  },
]);
\`\`\`

---

### Option C: Tool Group Cycling in the Same Workspace

In creative suites like Photoshop and Illustrator, multiple related tools intentionally share the same key within the exact same workspace. Pressing \`B\` repeatedly or pressing \`Shift+B\` cycles through all tools in that group.

\`\`\`typescript
import { globalCommandRegistry, ScopedShortcutPolicy } from '@awe/toolkit';

globalCommandRegistry.setShortcutPolicy(new ScopedShortcutPolicy());

// Register a group of painting tools sharing 'B' in the same canvas:
globalCommandRegistry.registerMany([
  {
    id: 'awe.tool.raster.brush',
    name: 'Paint Brush',
    shortcut: 'B',
    restrictTo: 'canvas',
    handler: () => selectTool('brush'),
  },
  {
    id: 'awe.tool.raster.pencil',
    name: 'Pencil Tool',
    shortcut: 'B',
    restrictTo: 'canvas',
    handler: () => selectTool('pencil'),
  },
  {
    id: 'awe.tool.raster.mixer',
    name: 'Mixer Brush',
    shortcut: 'B',
    restrictTo: 'canvas',
    handler: () => selectTool('mixer'),
  },
]);

// User Interaction Flow:
// 1. First 'B' press  -> Activates Paint Brush
// 2. Second 'B' press -> Cycles to Pencil Tool
// 3. Shift+B press    -> Cycles to Mixer Brush
// 4. Fourth 'B' press -> Wraps around to Paint Brush
\`\`\`

---

## 3. The 4-Tier Resolution Pipeline (Scoped Mode)

\`\`\`
┌────────────────────────────────────────────────────────┐
│ 1. Source Authority (User Customization > Default)     │
├────────────────────────────────────────────────────────┤
│ 2. Focus Hierarchy / Scope Depth (Local > Global)       │
├────────────────────────────────────────────────────────┤
│ 3. Runtime Guard (canExecute / poll check)             │
├────────────────────────────────────────────────────────┤
│ 4. Tie-Breaker (Tool Cycling or Explicit Weight)       │
└────────────────────────────────────────────────────────┘
\`\`\`
    `
  },
  {
    id: 'toolkit-architecture',
    slug: 'toolkit-architecture',
    title: 'Toolkit Architecture & 3-Tier Separation',
    category: 'Core Architecture',
    description: 'Directional dependency rules across Core, Extended, and Demos layers.',
    content: `
# Toolkit Architecture & 3-Tier Separation

The Adaptive Workspace Engine enforces a strict directional dependency graph:

\`\`\`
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
\`\`\`

## 1. Baremetal Core (\`/src/toolkit/\`)
Pure spatial geometry, window math, EventBus, SpatialTracker, and the 4 panel primitives. Absolutely zero application domain knowledge.

## 2. Toolkit Extended (\`/src/toolkit-extended/\`)
Productivity wrappers designed for fast integration (\`AppFrame\`, \`PhotoshopFrame\`). No hardcoded domain panel names.

## 3. Demos Layer (\`/src/demos/\` & \`/src/panels/\`)
Implementation layer hosting domain panels, interactive canvas elements, and application layouts.
    `
  },
  {
    id: 'demo-architectures',
    slug: 'demo-architectures',
    title: 'Demo Environments & Refinement Cycle',
    category: 'Core Architecture',
    description: 'Demo 3 (EaZY Zoning Default), Demo 1 (Classic IDE), and Draft0 Blueprint.',
    content: `
# Demo Environments & Refinement Architecture

AWE ships two reference workspaces validating both docking engines against the shared toolkit:

## 1. Demo 3: EaZY Zoning (\`demo3\`) — [PRIMARY DEFAULT FOCUS]
- **Status**: Official default workspace and active development focus.
- **Model**: Rigid AppFrame container with flat 2D SeamGrid Track-Grid, composable rule profiles, inward Core panel docking, and contextual handle/tab-strip tab stacking.
- **Role**: Primary desktop workspace supporting live swapping between the 5 SeamGrid spatial profiles and the standalone zero-SeamGrid Classic IDE engine.

## 2. Demo 1: Classic IDE (\`demo1\`) — [REFERENCE]
Classic multi-rail workspace (\`ClassicIdeZoning\`) with \`top\`, \`left\`, \`right\`, \`bottom\` perimeter rails and a central Core canvas.

---

## 🎯 Why Zoning Differs Across Demos
- **Peripheral Zoning (Classic IDE)**: Static border rails (\`top\`, \`left\`, \`right\`, \`bottom\`, \`center\`).
- **EaZY Zoning (Modern Desktop / SeamGrid)**: Recursive flat 2D Track-Grid per container with symmetric interior seams, protected Core subheader chrome, proportional weight preservation, and pluggable \`LayoutEngineAdapter\` injection.

---

## 🔄 The Refinement Cycle: Craft -> Extract -> Rinse & Repeat
1. **Craft in Demo**: Iterate directly in \`demo3-eazy\` to dial in UX, drag physics, and gutter interactions.
2. **Extract to Core/Extended**: Factor out pure layout logic to Baremetal Core (\`/src/toolkit/\`) and reusable controls to Extended (\`/src/toolkit-extended/\`).
3. **Rinse & Repeat**: Repeat for subsequent windowing features.

---

## 📐 Reference Architecture Blueprint (\`/awe_Draft0/\`)
An immutable, reference-only blueprint documenting baseline mathematical algorithms:
- Proportional BSP tiling tree (\`tree.js\`)
- EaZY Zoning node addressing (\`zoning.js\`)
- Continuous Voronoi drop inference (\`dropMath.js\`)
- Pure JSON state mutations (\`reducer.js\`)
- Direct-DOM splitter dragging (\`Splitter.jsx\`)
    `
  },
  {
    id: 'pointer-touch-slop',
    slug: 'pointer-touch-slop',
    title: 'Pointer Events & Android Touch Slop Architecture',
    category: 'Core Architecture',
    description: 'Multi-device pointer interactions (mouse, pen, touch), Android Touch Slop thresholds, tap vs drag disambiguation.',
    content: `
# Pointer Events & Android Touch Slop Architecture

Toolkit Core provides unified multi-device pointer interaction handling across mouse, pen/stylus, and touch screens.

---

## The Touch Slop Problem

Human fingers and stylus pens have physical contact areas wider than a single pixel. Even a deliberate tap introduces natural wobble (1–6px) during contact and release.

If an engine initiates drag or resize on the first movement pixel:
1. Taps on panel headers to focus windows accidentally displace the window.
2. Taps on tabs to switch views trigger drag-reorder states instead of tab selection.
3. Edge grips and corner dot handles jitter container dimensions during graze touches.

Android addresses this via \`ViewConfiguration.getScaledTouchSlop()\`. Movement is assumed to be a swipe or drag only after spatial displacement exceeds the Touch Slop threshold. Displacements below this threshold are treated as taps upon release.

---

## Threshold Specifications

Toolkit Core defines standard Touch Slop thresholds in \`/src/toolkit/touchSlop.ts\`:

- **Touch (finger)**: \`8px\` (Standard Android touch slop)
- **Pen (stylus)**: \`4px\` (Accommodates slight nib wobble on down/up)
- **Mouse**: \`2px\` (High-precision pointer; filters micro-jitter on click)
- **Default**: \`8px\` (Fallback for unknown or synthesized pointer sources)

Displacement is checked using Euclidean distance: \`Math.hypot(dx, dy) >= slop\`.

---

## Gesture Lifecycle

1. **pointerdown**: Record initial coordinates, pointerId, and pointerType. Set \`isSlopExceeded = false\`.
2. **pointermove**: Compute displacement. If displacement < slop, ignore micro-wobble. Once displacement >= slop, set \`isSlopExceeded = true\` and engage drag/resize.
3. **pointerup**: If \`isSlopExceeded\` was true, commit final coordinates to layout state. If \`isSlopExceeded\` was false, treat as tap/click (focus window, select tab, or check for double-tap).

---

## Double-Tap Detection for Touch and Pen

Browsers do not reliably fire \`dblclick\` for touch and stylus inputs. \`PanelTitlebar\` and \`PanelHeader\` implement double-tap detection:
- Successive taps occurring within 40ms to 350ms.
- Successive tap displacement within the pointer's touch slop radius.
- Triggers \`onDoubleClick\` cleanly without initiating drag displacement.

---

## Touch Action Isolation (\`touch-none\`)

All draggable handles, resize edges, and tab strips include \`touch-none\` (\`touch-action: none\`) to prevent mobile browsers from triggering native page scrolling or pinch zoom during workspace interaction.

---

## Toolkit Extended: Touch Mode & Armed Docking Architecture (\`/src/toolkit-extended/touch-mode/\`)

1. **Move vs. Dock Disambiguation (Universal Header Routing)**: In Touch Mode, dragging anywhere on the header toolbar (including dragging directly on the grip handle across all header variants: Unified, Decoupled, TabFirst, Standard, CyberHud) defaults cleanly to window move dragging (\`onMoveDragStart\`). Accidental drags never initiate premature docking.
2. **Armed Docking Mode (WCAG 2.5.7 Compliant)**:
   - **Step I (Tap to Arm)**: Tapping the grip handle (tap, not drag) arms the panel for docking (\`onArmDock\`), emitting haptic feedback and illuminating all dockable drop targets across the workspace.
   - **Step II (Single-Tap Commit or Cancel)**: Tapping any illuminated drop zone instantly commits the dock. Tapping the grip again, tapping the panel body, or tapping the backdrop cleanly cancels and disarms without mutating layout.
   - **Step III (Tactile Drag-to-Dock Continuation)**: Dragging the header or grip while armed continues directly into spatial dock-drag.
3. **Zero-Deadzone Gesture Handoff (\`startImmediate\`)**: Exceeding the touch slop threshold during a grip gesture hands off to docking drag with \`startImmediate = true\`, bypassing the secondary 8px window gate for zero-latency movement tracking.
4. **Self-Drop Release Guard (\`armTimestampRef\`)**: Window self-drop cancellation ignores pointer release events within 150ms of arming, ensuring the tap used to arm the panel does not cancel itself.
5. **Inward Drop Target Illumination (\`showInwardZones\`)**: Inward zones on Core panels render visible boundaries and stack labels during armed mode without requiring cursor hover, allowing immediate tap-to-dock target selection on touchscreens.
6. **Deterministic Close Targets**: 32–36px touch envelope with swipe-cancellation.
7. **Visual Contact Ring & Armed Indicator**: Armed floating windows display a pulsing sky-blue ring (\`ring-2 ring-sky-400 animate-pulse\`) and illuminated grip handle.
8. **Dock-Drag Decoupling**: Spatial drop zones take priority when armed or dragging, preventing the floating window container from translating underneath drop zones.
9. **Dev Suite Visualizer**: Desktop simulated touch cursor with 38px footprint and 8px touch slop circle.
    `
  },
  {
    id: 'dock-cancellation',
    slug: 'dock-cancellation',
    title: 'Cross-Pointer Dock Cancellation',
    category: 'Core Architecture',
    description: 'Universal docking cancellation triggers (Escape, Right-click, Self-drop, Multi-touch) with first-class custom trigger extensibility.',
    content: `
# Cross-Pointer Dock Cancellation

A unified cancellation architecture across all pointer types (mouse, pen, touch) allowing users to safely abort an active dock-drag operation and restore panels to their exact starting geometry.

---

## Core Cancellation Triggers

Toolkit Core provides 4 default cancellation triggers that activate whenever a panel enters dock-drag mode:

1. **Escape Key (\`Escape\`)**: Immediately terminates dock mode and snaps the panel back.
2. **Right-Click (\`button: 2\`)**: Right-clicking anywhere during drag aborts docking and suppresses the browser context menu.
3. **Self-Drop / Origin Release**: Releasing the pointer over the originating panel or outside any drop zone restores the pre-drag position.
4. **Window Blur (\`blur\`)**: Cleanly cancels the gesture if the user switches apps or tabs away.
5. **Multi-Touch (\`multi-touch\`)**: Secondary finger touch cancellation (disabled by default, configurable).

---

## Pre-Drag Snapshot & Pure Restoration

When dock drag begins, \`useWorkspaceState\` captures a deep snapshot:
\`\`\`ts
originSnapshotRef.current = JSON.parse(JSON.stringify(panel));
\`\`\`

Upon cancellation:
- Active cancellation listeners are torn down.
- \`draggedPanel\` state is reset to \`null\`.
- The panel in state is restored to its exact pre-drag coordinates and zone.
- EventBus emits \`dock:cancelled\` with the panel ID and cancellation reason.

---

## Extensible by Design: Custom Developer Triggers

Developers can create custom cancellation triggers with the exact same first-class \`(context) => teardown\` contract used by Core defaults:

\`\`\`tsx
import { useWorkspaceState, DockCancellationTrigger, WorkspaceLayout } from '@/toolkit';

const createCustomKeyCancelTrigger = (key = 'c'): DockCancellationTrigger => {
  return ({ cancel }) => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === key) {
        e.preventDefault();
        cancel(\`custom-key-\${key}\`);
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  };
};

export function App() {
  const workspace = useWorkspaceState({
    systemLayouts: MY_LAYOUTS,
    dockCancellationConfig: {
      cancelOnEscape: true,
      cancelOnRightClick: true,
      cancelOnSelfDrop: true,
      cancelOnMultiTouch: false,
      customTriggers: [createCustomKeyCancelTrigger('c')],
    },
  });

  return (
    <WorkspaceLayout
      {...workspace}
      onCancelDock={workspace.handleCancelDock}
      onArmDock={workspace.handleArmDock}
    />
  );
}
\`\`\`

---

## 🛑 Docking vs. Move Dragging Isolation

Floating windows and panels contain two separate drag capabilities:
1. **Window Move Dragging**: Repositions the floating window viewport across the desktop. Triggered by header toolbars or titlebars (\`data-move-handle="true"\`, \`data-tauri-drag-region\`).
2. **Dock Dragging**: Engages spatial drop zones, compass HUD, and perimeter docking targets. Triggered strictly by \`PanelHandle\` (\`data-dock-handle="true"\`).

### Isolation Invariants
- **Grip Touch Isolation**: In touch mode, touching or dragging \`PanelHandle\` strictly initiates spatial docking. It never falls back to or triggers window move dragging.
- **Move Suppression During Docking**: When dock drag initiates, \`useWorkspaceState\` broadcasts \`DOCK_DRAG_START\`. \`FloatingWindow\` immediately aborts active window move listeners, locks DOM coordinates in place, and sets \`isDragging\` to false.
- **Self-Drop Cancellation**: Because the originating floating window stays in place and carries \`data-panel-id\`, releasing the pointer over the originating panel container triggers \`self-drop\` cancellation, restoring the panel cleanly.

---

## 📑 Tab Stacking & Peeling Role Preservation

When standard panels stack into docked containers (even when stacked directly into a Core panel):
- \`TabItem.variant\` and \`state.originalVariant\` are preserved in memory.
- Peeling or undocking an active tab (\`undock-active-tab\` or tab drag) restores the original variant from \`tab.variant\` or the component's category in \`PanelRegistry\`. Standard panels never mutate into \`core\` panels.
- Auto-resolving single remaining tabs (\`TabManager.resolveSingleTabStackIfFloating\`) preserves the tab's original variant and orientation.
    `
  },
  {
    id: 'app-frame-platforms',
    slug: 'app-frame-platforms',
    title: 'App-Frame & Platform Architecture',
    category: 'Core Architecture',
    description: '5-primitive anatomy, decoupled global menu bar (macOS), adaptive window controls, and Dev Hub simulator.',
    content: `
# App-Frame & Platform-Adaptive Architecture

The root application shell in AWE (\`variant: 'app-frame'\`) conforms to the engine invariant **Everything is a Panel**, while adapting to desktop operating system conventions across macOS, Windows, and Linux.

---

## 1. The 5 Primitives in App-Frame

Every panel in Baremetal Core (\`/src/toolkit/\`) is composed of 5 decoupled building blocks arranged in top-down hierarchy:

\`\`\`
┌────────────────────────────────────────────────────────┐
│  [1] PanelTitlebar   (OS-level drag / data-tauri-drag) │
├────────────────────────────────────────────────────────┤
│  [2] PanelHeader     (Reserved for Root Tabs)          │
├────────────────────────────────────────────────────────┤
│  [3] PanelSubheader  (Application Menu Bar & Tools)    │
├────────────────────────────────────────────────────────┤
│  [4] PanelHandle     (Docking Invariant / Hotspot)     │
├────────────────────────────────────────────────────────┤
│  [5] PanelBody       (Root Inward Docking & Split Tree)│
└────────────────────────────────────────────────────────┘
\`\`\`

1. **\`PanelTitlebar\` (Upper-Header / OS Window Controls)**:
   - Houses window controls and window drag regions.
   - For \`variant: 'app-frame'\`, it binds \`data-tauri-drag-region\` by default, delegating window moves to the host desktop environment (Tauri / Electron).
   - Adapts button placement: traffic lights on the **left** for macOS, window controls on the **right** for Windows and Linux.
2. **\`PanelHeader\` (Tabs)**:
   - Reserved strictly for tabs; lives below \`PanelTitlebar\` and above \`PanelSubheader\`.
   - Used for workspace switchers or multi-project tabs, or hidden when running a single workspace.
3. **\`PanelSubheader\` (Menus & Secondary Toolbars)**:
   - Positioned between \`PanelHeader\` and \`PanelBody\`.
   - On Windows and Linux, it houses the in-window menu bar (\`File\`, \`Edit\`, \`View\`, \`Layout\`, \`Window\`, \`Help\`).
   - On macOS, when the menu bar is decoupled to the top-of-screen global bar, \`PanelSubheader\` suppresses redundant in-window menus.
4. **\`PanelHandle\` (Docking Invariant / Hotspot)**:
   - Outward undocking is blocked by invariant (\`invariants.ts\`): the root \`app-frame\` cannot be undocked or torn off.
   - The handle can serve as an inward docking drop hotspot for incoming panels.
5. **\`PanelBody\` (Inward Docking Root Host)**:
   - Designates the root canvas housing child panels (\`parentId: 'app-root'\`) or mounting the hierarchical \`EaZYZoning\` split-tree.
   - Core body nodes have inward docking zones active by default.

---

## 2. Decoupled Global & In-Window Menu Bar

Desktop platforms and applications handle menus in diverse ways:
* **Windows & Linux**: Applications traditionally place their menu bar directly inside each window frame below the titlebar.
* **macOS (and system status bars)**: The window frame is decoupled from its menu bar; menus live inside the permanent system menu bar at the top of the screen (\`<GlobalMenuBar />\`).
* **Menu-Less / Utility Apps**: Applications (such as game engines, CAD viewports, single-purpose utilities, or touch kiosks) can disable the menu bar entirely via \`showMenuBar={false}\`, \`menuItems={[]}\` / \`menuItems={null}\`, or \`menuBarMode: 'hidden'\`.

### AppFrame Menu Bar Configuration Props

\`\`\`typescript
export interface AppFrameProps {
  /** Window title */
  readonly title?: string;

  /**
   * Application menu items (e.g. ['File', 'Edit', 'View', 'Layout', 'Window', 'Help']).
   * Pass [] (empty array), null, or false to omit menus completely.
   */
  readonly menuItems?: (string | { id: string; label: string; action?: () => void })[] | null | false;

  /**
   * Explicit toggle to enable or disable the in-window menu bar.
   * Set to false to hide the entire menu bar strip.
   */
  readonly showMenuBar?: boolean;

  /**
   * Custom slot to replace the menu bar with a developer-defined toolbar, search input, or breadcrumbs.
   */
  readonly menuBarSlot?: React.ReactNode;

  /**
   * Custom actions rendered on the right side of the menu bar.
   */
  readonly menuBarActionSlot?: React.ReactNode;

  /**
   * Whether to render the default right-hand action buttons (Extensions & Add Panels).
   */
  readonly showMenuBarActions?: boolean;

  /** Custom click handler for menu items */
  readonly onMenuItemClick?: (item: string) => void;
}
\`\`\`

---

## 3. Platform Configuration & Presets

Platform state is managed via \`PlatformRegistry\` in Toolkit Core (\`/src/toolkit/platform.ts\`):

\`\`\`typescript
export type AccentColor = 
  | 'sky' 
  | 'blue' 
  | 'indigo' 
  | 'purple' 
  | 'pink' 
  | 'emerald' 
  | 'amber' 
  | 'rose' 
  | 'slate' 
  | 'system' 
  | (string & {});

export interface PlatformConfig {
  readonly platform: 'macos' | 'windows' | 'linux';
  readonly controlsPosition: 'left' | 'right';
  readonly useTrafficLights: boolean;
  readonly menuBarMode: 'global' | 'in-window' | 'hidden';
  readonly titleAlignment: 'left' | 'center';
  readonly accentColor: AccentColor;
}
\`\`\`

Pre-computed presets:
* **macOS**: \`controlsPosition: 'left'\`, \`useTrafficLights: true\`, \`menuBarMode: 'global'\`, \`titleAlignment: 'center'\`, \`accentColor: 'blue'\`.
* **Windows**: \`controlsPosition: 'right'\`, \`useTrafficLights: false\`, \`menuBarMode: 'in-window'\`, \`titleAlignment: 'left'\`, \`accentColor: 'sky'\`.
* **Linux**: \`controlsPosition: 'right'\`, \`useTrafficLights: false\`, \`menuBarMode: 'in-window'\`, \`titleAlignment: 'left'\`, \`accentColor: 'emerald'\`.

---

## 4. Dynamic OS Accent Color System

To support modern OS accent styling without layout bloat:
* **Core Contract**: \`PlatformConfig.accentColor\` accepts open-string tokens (\`'sky'\`, \`'blue'\`, \`'emerald'\`, \`'purple'\`, custom \`#hex\`, \`rgb(...)\`, or CSS \`var(...)\`).
* **Extended Injection**: \`getAccentCssVars(accent)\` in Toolkit Extended (\`/src/toolkit-extended/platform/accentResolver.ts\`) maps tokens to root CSS variables:
  * \`--awe-accent\`: Primary accent color for focus rings, indicators, and buttons.
  * \`--awe-accent-hover\`: Hover state color.
  * \`--awe-accent-muted\`: Subtle 12% opacity tint for active backgrounds.
  * \`--awe-accent-border\`: Highlight border color.
* **DOM Mounting**: Applied at the \`AppFrame\` root element so all child components can reference \`var(--awe-accent)\` consistently.

---

## 5. Dev Hub Simulator (\`Alt+Shift+M\`)

Developers can test cross-platform layouts and accent tones directly in the browser without rebooting or switching operating systems:
1. Open the **Dev Hub** (\`Alt+Shift+M\` or click the floating Dev Pill).
2. Navigate to the **Demos & Layouts** tab.
3. Under **Platform & OS Environment Simulator**, select:
   * **Auto**: Automatically detects host OS from \`navigator\`.
   * **macOS**: Switches to top-of-screen global menu bar, left traffic lights, and macOS Blue accent.
   * **Windows**: Switches to in-window menu bar, right-aligned \`─ ▢ ✕\` buttons, and Windows Sky Blue.
   * **Linux**: Switches to in-window menu bar with Emerald accent.
4. Under **OS Accent Color & Visual Tone**, pick any palette (System, Sky, Blue, Indigo, Purple, Pink, Emerald, Amber, Rose, Graphite/Slate) to dynamically theme the shell.
5. Layout mutations and theme updates apply in real time without refreshing the page.
    `
  },
  {
    id: 'z-index-rules',
    slug: 'z-index-rules',
    title: 'Z-Index Hierarchy & Layering Standards',
    category: 'Core Architecture',
    description: '10-tier z-index scale, stacking context invariants, and modal/menu layering rules.',
    content: `
# Architecture: Z-Index Hierarchy & Layering Standards

To maintain predictable visual stacking across the Adaptive Workspace Engine, all z-index properties strictly adhere to a 10-tier range scale.

---

## The 10-Tier Z-Index Scale

| Tier | Range | Tailwind / CSS Class | Context & Purpose | Description & Examples |
|---|---|---|---|---|
| **0: Canvas Base** | \`0 - 9\` | \`z-0\` to \`z-[9]\` | Base App Background | Workspace canvas background, persistent root grids, particle effects. |
| **1: Docked Panels** | \`10 - 99\` | \`z-[10]\` to \`z-[99]\` | Docked Layout Panels & Gutters | All static / docked standard or core panels and splitters. Docked panels always remain behind floating viewports. |
| **2: Inward Drop Targets** | \`100 - 199\` | \`z-[100]\` to \`z-[199]\` | Inward Drop Hotspots | Inward drop zone overlays on core bodies (\`spatial-drop-zone\`). |
| **3: In-Panel Popovers** | \`200 - 299\` | \`z-[200]\` to \`z-[299]\` | Inline Popups & Dropdowns | In-panel context menus, local tooltips, custom comboboxes that should not escape the window. |
| **4: Inactive Floating Windows** | \`500 - 599\` | \`z-[500]\` to \`z-[599]\` | Unfocused Floating Viewports | Floating window panels that are currently out of focus. |
| **5: Active Floating Window** | \`600 - 699\` | \`z-[600]\` to \`z-[699]\` | Focused Floating Viewport | The currently active/focused floating window. Increments locally based on interaction. |
| **6: Drag & Compass Overlays** | \`800 - 899\` | \`z-[800]\` to \`z-[899]\` | Drag & Drop HUD / Compass | Ghost panels being dragged, docking drop-zone highlights, spatial compass indicators. |
| **7: Global System Menu Bar** | \`1000 - 1099\` | \`z-[1000]\` to \`z-[1099]\` | System Menu Bar & Menus | Top-of-screen system menu bar (\`z-[1000]\`) and its active dropdown menus (\`z-[1050]\`). |
| **8: Global Modals & Popouts** | \`9000 - 9998\` | \`z-[9000]\` to \`z-[9998]\` | Global Dialogs & Suites | Global settings modals, Dev Hub, "Create Panel" overlays, screen-blocking alerts. |
| **9: Critical Diagnostics** | \`9999+\` | \`z-[9999]\` | System Critical Diagnostics | Touch hold indicators, virtual cursor simulators, toast notifications, error boundaries. |

---

## Architectural Invariants & Stacking Contexts

### 1. No Arbitrary Numbers
Never use arbitrary numbers (e.g. \`z-50\`, \`z-[99999]\`, \`z-[12345]\`). Always map visual layers to their designated tier.

### 2. Global Menu Bar Layering
The \`GlobalMenuBar\` renders at \`relative z-[1000]\` and its menu popovers at \`absolute z-[1050]\`. This guarantees menus float above all docked panels (\`z-[10]\`), inward drop hotspots (\`z-[100]\`), and floating windows (\`z-[600]\`).

### 3. Floating Window Z-Index Tracking
The workspace store and spatial tracker keep a running integer that increments the active floating window's \`zIndex\` starting at \`600\`. When z-indices approach \`699\`, the spatial tracker normalizes the stack back to \`600\` while preserving relative order.

### 4. Isolating Parent Stacking Contexts
Root application shells (\`AppFrame\`, \`WorkspaceLayout\`) and \`<main>\` containers must be structured with explicit relative positioning (\`relative z-0\`) so child elements do not unintentionally escape into global viewport layers.
    `
  },
  {
    id: 'keybinding-and-shortcut-policies',
    slug: 'keybinding-and-shortcut-policies',
    title: 'Keybinding & Shortcut Policies',
    category: 'Core Architecture',
    description: 'Standard 1:1 flat mapping vs. Scoped multi-binding strategy, ActiveContextStore, ActionTargetRegistry, and useCommandDispatcher.',
    content: `
# Keybinding & Shortcut Policies (Standard vs. Scoped Strategy)

AWE scales from lightweight utility tools to complex, pro-grade desktop creative suites (such as Blender, Photoshop, and CAD software).

Rather than fragmenting the API with multiple divergent registries, AWE utilizes a **Single Unified CommandRegistry with a Swappable Shortcut Strategy** (\`IShortcutPolicy\`).

---

## 1. Architectural Strategy Matrix

\`\`\`
                    ┌─────────────────────────┐
                    │     CommandRegistry     │
                    │   (Unified Single Core) │
                    └────────────┬────────────┘
                                 │ delegates shortcut resolution
                 ┌───────────────┴───────────────┐
                 ▼                               ▼
       [ Standard Policy ]               [ Scoped Policy ]
       - 1:1 Flat mapping                - Multi-binding lists (Map<string, string[]>)
       - Zero scope/depth math           - Focus-chain & active context traversal
       - Immediate collision alerts      - canExecute runtime guards & tool cycling
       - Opt-in for simple apps (<3 min) - Out-of-the-box ready for pro creative suites
\`\`\`

| Dimension | Standard Policy (\`StandardShortcutPolicy\`) | Scoped Policy (\`ScopedShortcutPolicy\`) |
| :--- | :--- | :--- |
| **Lookup Model** | $O(1)$ direct flat map (\`shortcut -> commandId\`) | Multi-binding list per shortcut with context evaluation |
| **Duplicate Keys** | Forbidden; flags collision warnings in console/UI | Allowed; resolved via 4-tier focus hierarchy |
| **Context Overhead** | Zero; global execution only | Traverses active panel, focused panel, and activeContextId |
| **Tool Group Cycling**| None | Automatic cycling on repeated keypress or \`Shift+Key\` |
| **Ideal For** | Simple utility dashboards, text tools (<3 min setup) | Photoshop/Blender-grade multi-canvas creative suites |

---

## 2. Choosing Your Policy

### Option A: Standard 1:1 Policy (Simple App in <3 Minutes)

\`\`\`typescript
import { globalCommandRegistry, StandardShortcutPolicy } from '@awe/toolkit';

globalCommandRegistry.setShortcutPolicy(new StandardShortcutPolicy());

globalCommandRegistry.registerMany([
  { id: 'app.file.save', name: 'Save File', shortcut: 'Ctrl+S', handler: () => saveFile() },
  { id: 'app.edit.find', name: 'Find', shortcut: 'Ctrl+F', handler: () => openFindDialog() },
]);
\`\`\`

### Option B: Scoped Policy (Context-Aware Multi-Binding)

\`\`\`typescript
import { globalCommandRegistry, ScopedShortcutPolicy } from '@awe/toolkit';

globalCommandRegistry.setShortcutPolicy(new ScopedShortcutPolicy());

globalCommandRegistry.registerMany([
  {
    id: 'awe.tool.vector.path-brush',
    name: 'Vector Path Brush',
    shortcut: 'B',
    activeContext: 'vector',
    handler: (ctx) => activateVectorBrush(ctx),
  },
  {
    id: 'awe.tool.raster.brush',
    name: 'Paint Brush Tool',
    shortcut: 'B',
    activeContext: 'raster',
    handler: (ctx) => activateRasterBrush(ctx),
  },
]);
\`\`\`

---

## 3. Target Scope vs. Input Focus Scope (\`focusPanel\` vs \`activeContext\`)

In professional desktop applications, keyboard focus is decoupled from the active document/canvas context:
- **\`focusedPanelId\` (Input Scope)**: Where physical keyboard focus resides (e.g. \`layers\`, \`outliner\`).
- **\`activeContextId\` (Target Scope)**: What document or viewport domain is current (e.g. \`raster\`, \`vector\`, \`mesh\`).

When a user focuses the \`Layers\` panel and presses \`B\`:
- The Layers panel is not a canvas.
- However, tool selection (\`B\` for brush) is a document-level concern.
- The command declares \`activeContext: 'raster'\`, not \`focusPanel: 'raster'\`.
- The Scoped Shortcut Policy resolves \`B\` against \`ctx.activeContextId\`, activating the Paint Brush even while keyboard focus remains in Layers.
- Panel-specific actions (e.g. \`F2\` to inline-rename an item) declare \`focusPanel: 'outliner'\`. When focus is in Layers, pressing \`F2\` returns \`undefined\`, allowing default browser behavior.

---

## 4. The 6-Rule Active Scope Model (\\\`ActiveScopeStore\\\` / \\\`ActiveContextStore\\\`)

Managed via \\\`globalActiveScopeStore\\\` (aliased as \\\`globalActiveContextStore\\\`) in Toolkit Extended:
1. **User Origin Only**: Only user-initiated selections write context. Programmatic updates and undo/redo do not.
2. **Single Kind Invariant**: Empty, mixed-kind, or kindless selections are no-ops. Deselecting never clears context.
3. **Dev Diagnostics**: State writes are logged in development mode (\\\`[ctx] raster → vector (selection)\\\`).
4. **Active Target Derivation**: Prefers storing a reference to an active target (\\\`targetId\\\` / \\\`viewportId\\\`) and deriving kind dynamically.
5. **Lazy Recovery**: If an active target closes, \\\`get()\\\` lazily recovers to another open target, then workspace default, then \\\`undefined\\\`.
6. **Last Write Wins**: The most recent valid write sets the state.

---

## 5. Open Action Delegation Provider Pattern (\\\`ActionTargetRegistry\\\`)

Global edit commands (\\\`Delete\\\`, \\\`Copy\\\`, \\\`Cut\\\`, \\\`Paste\\\`, \\\`Select All\\\`, \\\`Duplicate\\\`, or custom actions) remain global and dumb. Panels implement and register an \\\`IActionTarget\\\` supporting both standard semantic methods and the open capability model (\\\`executeAction\\\` / \\\`canExecuteAction\\\`):

\\\`\\\`\\\`typescript
import { useActionTarget } from '@awe/toolkit-extended';

export function ConsolePanel({ onClear }) {
  useActionTarget('console', {
    canExecuteAction: (id) => id === 'clear',
    executeAction: (id) => { if (id === 'clear') onClear(); return true; },
  });

  return <div data-panel-id="console">...</div>;
}
\\\`\\\`\\\`

The global \\\`awe.edit.delete\\\` command delegates directly to \\\`globalActionTargetRegistry.get(ctx.focusedPanelId)\\\`. Custom commands can execute arbitrary capabilities via \\\`globalActionTargetRegistry.execute(panelId, actionId, payload)\\\`.

---

## 6. Headless Opt-In Keyboard Dispatcher (\`useCommandDispatcher\`)

Mounted at the top of \`AppFrame\` (and exportable for custom shells):
1. **Input-Field Exclusion**: Never intercepts keystrokes inside \`<input>\`, \`<textarea>\`, or \`contenteditable\` fields.
2. **Runtime Guard Evaluation**: Only calls \`e.preventDefault()\` if a matching command exists and passes \`canExecute(ctx)\`.
3. **Automatic Lifecycle Cleanup**: Cleans up handlers without memory leaks or duplicate bindings.

---

## 7. Document-Wide Transaction History (\`TransactionHistoryStore\`)

AWE decouples panel-bound selection actions from document-wide transaction history:
- **Selection Actions (Delete, Copy, Cut, Paste, Duplicate, Select All)**: Naturally panel-scoped. Delegated locally via \`ActionTargetRegistry.get(focusedPanelId)\`.
- **Transaction History (Undo, Redo)**: Inherently document/workspace-scoped. Managed centrally via \`TransactionHistoryStore\` in Toolkit Extended.

\`\`\`typescript
import { globalTransactionHistoryStore } from '@awe/toolkit-extended';

// Viewport pushes an undoable transaction
globalTransactionHistoryStore.push({
  id: 'del-elem-1',
  panelId: 'viewport',
  description: 'Delete Shape',
  undo: () => addElement(savedElement),
  redo: () => deleteElement('elem-1'),
});
\`\`\`

\`awe.edit.undo\` and \`awe.edit.redo\` query \`globalTransactionHistoryStore\` first, ensuring pressing \`Ctrl+Z\` from the Layers panel cleanly reverts canvas actions without focus traps.

---

## 8. Zig-First Architecture Principles (Visible Costs & Zero Magic)

1. **Visible Costs & Fixed Bounds**: \`TransactionHistoryStore\` enforces a fixed maximum depth (\`maxDepth = 100\`), shifting older records to prevent unbounded memory growth.
2. **Deterministic Control Flow**: Linear chronological stack with $O(1)$ push, undo, and redo operations. Pushing invalidates the redo branch unconditionally.
3. **Zero Hidden Allocations**: Normalized lowercase shortcut keys, reusable token arrays, and clean detaching of live React closures on component unmount.
4. **No Stale Focus Leaks**: \`handleClosePanel\` and \`handlePopoutPanel\` in \`useWorkspaceState\` explicitly validate \`focusedPanelId === id\` and reset it to \`null\`.

---

## 9. Side-Effect-Free Modular Slices, Command Isolation & Pure Reflection
- **Strict Command Isolation**: Toolkit Extended (\`defaultCommands.ts\`) contains strictly native layout and windowing commands (\`WORKSPACE_COMMANDS\`, \`PANEL_CONTROL_COMMANDS\`, \`SEPARATOR_COMMANDS\`) under the \`awe.*\` namespace. Domain drawing and raster/vector tools live strictly in the Demos layer (\`src/demos/commands/\`) under the \`demo.*\` namespace.
- **Pure Reflection in Registry Manager**: \`RegistryManagerPanel\` displays only what is currently registered in \`globalCommandRegistry\` with zero automatic registration on mount. It provides an explicit "Load Default Preset Tools" button for user-driven registration.
- **Direct Adapter Injection**: \`AppFrame\` accepts \`historyAdapter\` and \`clipboardAdapter\` props, routing \`Ctrl+Z\`, \`Ctrl+Shift+Z\`, and clipboard shortcuts directly to the provided host engine without registry overhead or dummy commands.
    `
  },
  {
    id: 'v2-architecture',
    slug: 'v2-architecture',
    title: 'v2 Architecture, Sizing Laws & Undo/Redo',
    category: 'Core Architecture',
    description: 'Zero-Cost Opt-Out 3-layer stack, definePanel(), role-accurate docked sizing, splines, deep collapse, and Extended workspace history.',
    content: `
# AWE v2 Architecture & Customization

## 1. Three-Layer Zero-Cost Stack
- **Layer 0 (Toolkit Core)**: Pure \`SeamGrid\` math, \`LayoutEngineAdapter\`, \`SeamEdgeLineVisualizer\`, \`definePanel()\`, tiered \`IconRegistry\` (zero Lucide imports), \`ShapeRegistry\` + \`splineMath\`, \`CollapseManager\`, and DPI normalization (\`dpi.ts\`).
- **Layer 1 (Toolkit Extended)**: Opt-in chrome, \`createClassicIdeLayoutEngine\`, \`createTabbedStackEngine\`, \`DEFAULT_ICON_PACK\`, \`WorkspaceHistoryAdapter\` / \`useWorkspaceHistory\` / \`usePanelBodyHistory\`, \`loadAweModules\`, and \`devMode\`-gated right-click context menus.
- **Layer 2 (\`createStandardWorkspace\`)**: Preset factory configuring engine, \`controls: null | ControlButtonId[]\`, bounded history, tabs/floating/popout/deepCollapse flags, and optional \`awe-modules/\` loading.

## 2. Role-Accurate Docked Sizing Laws & Protection
- **Docked \`Standard\`**: Intrinsic or discrete sizing (\`fixedPx\`, e.g. \`[46, 80]\`) with zero forced \`80px\` minimum. Flexible \`Standard\` panels docked inward into \`Core\` open at \`>= 44%\` weight (\`140px\` min col / \`100px\` min row). Floating \`Standard\` remains freely resizable.
- **Docked \`Core\`**: Flexible fill with custom \`minPx\` (supports \`0\` opt-out). Inward \`Core\`-inside-\`Core\` docking is blocked by default (\`allowCoreInCore = false\`) so \`Core\` panels split parent containers instead of stacking nested \`CORE\` headers; \`Standard\` and \`Window\` panels still dock inward into \`Core\`.
- **Docked \`Window\`**: Hybrid solver (\`computeWindowMinSize\` + \`syncSharedIntrinsicTracks\`): \`standard\` children hold intrinsic widths and expose empty body canvas when resized larger; mixing \`core\` with \`standard\` unlocks shared columns/rows so \`core\` fills remaining flex space without voids.
- **Protected \`app-frame\`**: \`variant === 'app-frame'\` and \`type === 'app-frame'\` reject collapse, deep-collapse, close, float/undock, fullscreen, popout, and drag actions unless \`state.allowAppFrameActions = true\`.

## 3. Arbitrary Shapes, 4-Side Tabs & Topology-Aware Deep Collapse
- \`ShapeRegistry\` + \`splineMath\` handle Catmull-Rom splines, polygons, SVG paths, and point hit-testing with zero hardcoded \`isCircle\` checks.
- Canonical panel templates (\`PanelTemplates.ts\`: \`defineCorePanel\`, \`defineStandardRailPanel\`, \`defineStandardStripPanel\`, \`defineWindowPanel\`, \`defineShapedPanel\`) and \`StandardPanelShell\` keep panel authoring uniform.
- All variants support 4-side \`tabPosition\` (\`top | bottom | left | right\`); \`window\` containers support 4-side \`handleLocation\`.
- Normal Collapse (\`Alt+Z\` / Double-Click handle) collapses to header/tab-strip; Deep Collapse (\`Alt+Shift+Z\` / \`Shift+Double-Click\` handle / Context Menu) resolves topology-aware axes (\`resolveCollapseAxis(panel, hostGrid)\` folds split columns horizontally so sibling cells are never crushed) down to a \`16px\` \`dots-2x-inf\` rail and returns freed flex space to sibling tracks.

## 4. Unified Interleaved Document + Layout Undo/Redo
- \`WorkspaceHistoryAdapter\` filters \`zIndex\` focus updates, coalesces drag/resize gestures into single transactions, restores panels + \`containerLayouts\` without unmounting \`PersistentViewHost\`, and supports \`usePanelBodyHistory\` for body-level customizations.
- Pipe any host document undo stack via \`useWorkspaceHistory({ documentAdapter })\` + \`<HistoryBoundaryToast />\` (\`InterleavedHistoryCoordinator\`): trailing layout undos run immediately, Layout→Document crossings warn once with a 15s session (redo streams straight through), and buried Document→Layout boundaries let users press \`↑\`/\`↓\` (or click) to enter layout undo or \`Ctrl+Z\` to continue document undo. Rebind defaults via \`undoShortcut\` / \`redoShortcut\` or \`globalCommandRegistry.assignShortcut\`.
    `
  }
];


