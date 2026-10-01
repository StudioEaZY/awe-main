# Universal Registry Manager & Layout Separators

This guide specifies the Universal Layout Separators, the Universal Registry Manager, and the Command Registry 2.0 Modern Operator Pattern in the Adaptive Workspace Engine.

---

## 1. Universal Layout Separator Primitive (`UniversalSeparator.tsx`)

Layout separators are implemented in Baremetal Core (`/src/toolkit/UniversalSeparator.tsx`) without domain bias.

### Separator Roles
1. **`icon`**: Delicate 1px divider for compact tool grouping within a single domain.
2. **`group`**: Solid 2–3px division barrier delineating major functional module clusters.
3. **`fill`**: Flexible expanding spacer (`flex-1`) pushing trailing items to opposite container edges.

### Props Contract
```tsx
export type SeparatorType = 'icon' | 'group' | 'fill';

export interface UniversalSeparatorProps {
  type?: SeparatorType;
  orientation?: 'horizontal' | 'vertical';
  size?: number; // Custom thickness in pixels
  margin?: number; // Custom margin in pixels
  className?: string;
}
```

All separators are registered as first-class entries in `CommandRegistry`:
- `sep.icon-separator` (aliases: `['sep:icon-separator']`)
- `sep.group-separator` (aliases: `['sep:group-separator']`)
- `sep.fill-space` (aliases: `['sep:fill-space']`)

---

## 2. Command Registry 2.0 (Modern Operator Pattern)

AWE implements a modern Operator Model inspired by Blender (`bpy.ops`) and VS Code (`workbench.action.*`).

```
┌──────────────────────────────────────────────────────────────┐
│                    Command Registry 2.0                      │
├──────────────────────────────────────────────────────────────┤
│ 1. Static Metadata   : id, name, icon, shortcut, plugin      │
│ 2. Context Validator : canExecute(ctx) (disabled/grayed out) │
│                      : isVisible(ctx)  (completely hidden)   │
│ 3. Decoupled Handler : handler(ctx, args) -> State / void    │
│ 4. Active Context    : getActiveContext() automatic fallback │
│ 5. Dual-Map Lookup   : Canonical IDs (dot notation) + Aliases│
└──────────────────────────────┬───────────────────────────────┘
                               │
               ┌───────────────┴───────────────┐
               ▼                               ▼
       [ Focused Panel ]             [ Global State Store ]
     Provides active context         Executes pure logic 
    (e.g., activePanel: 'layers')   (Zero React closure coupling)
```

### Why Namespaced String IDs Are Canonical
1. **Self-Documenting**: `awe.panel.float` or `vector.mesh.subdivide` communicates intent immediately in logs, configs, and keybindings.
2. **Zero Collision Risk**: Namespacing (`plugin.tool.action`) prevents collisions across independent teams and third-party extensions.
3. **Registration-Order Independence**: String IDs serialize reliably across layout persistence, localStorage, and cloud workspaces.

### Namespace Freedom (Zero Forced `awe.` Prefix)
Applications integrating AWE are **never forced to use the `awe.` prefix** for their own commands:
- **`awe.*` is strictly reserved for the engine**: The built-in toolkit uses the `awe.` prefix exclusively for core layout and window lifecycle operators (`awe.layout.reset`, `awe.panel.float`, `awe.panel.dock`, `awe.palette.new`). This prevents internal engine operators from colliding with application commands.
- **Full Domain Namespace Freedom**: Your application and third-party plugins can register commands using any naming convention or domain namespace:
  ```typescript
  // Audio mastering application
  globalCommandRegistry.register({
    id: 'audio.track.normalize',
    name: 'Normalize Audio Peaks',
    handler: (ctx) => normalizeTrack(ctx),
  });

  // 3D CAD modeling application
  globalCommandRegistry.register({
    id: 'mesh.subdivide',
    name: 'Subdivide Polygon Mesh',
    handler: (ctx, args) => subdivideMesh(ctx, args),
  });

  // Vector graphics software
  globalCommandRegistry.register({
    id: 'vector.path.join',
    name: 'Join Nodes',
    handler: (ctx) => joinSelectedNodes(ctx),
  });
  ```
- **Baremetal Core Registry Contract**: The baremetal `CommandRegistry` has zero string validation or prefix requirements. Any valid string is accepted as an ID.

### Dual-Map Architecture (Canonical IDs + Backwards-Compatibility Aliases)
To support seamless upgrades, migrations, and user-defined aliases without breaking saved shortcuts or configurations, the registry maintains a dual-map structure:

1. **Canonical Map (`commands`)**: Primary store indexed by canonical string IDs (`awe.layout.reset`, `audio.track.normalize`).
2. **Alias Map (`aliasMap`)**: Fast resolution map mapping legacy identifiers, colon formats (`cmd:layout-reset`, `cmd:panel-float`), alternative naming schemes, and user aliases to canonical definitions.

#### How Aliases Work in Practice:
```typescript
globalCommandRegistry.register({
  id: 'awe.panel.float',
  aliases: ['cmd:panel-float', 'panel.undock', 'window.detach'],
  name: 'Float / Undock Panel',
  handler: (ctx) => detachPanelToFloating(ctx),
});
```
- **Transparent Resolution (`resolveId`)**: Calling `get()`, `execute()`, `canExecute()`, or `isVisible()` with `'cmd:panel-float'` or `'panel.undock'` automatically resolves to `'awe.panel.float'`.
- **Zero Runtime Overhead**: Aliases are mapped during `register()` and looked up in $O(1)$ time.
- **Backwards Compatibility**: Existing user configuration files, persisted hotkey settings, and legacy macros continue to execute without modification.

---

## 3. Context Validation & Decoupled Handlers

### Context Contract
```typescript
export interface CommandContext {
  activePanelId?: string;
  focusedPanelId?: string;
  targetPanelId?: string;
  selection?: any;
  workspace?: any;
  store?: any;
  [key: string]: any;
}
```

### Context Validators
- **`canExecute(ctx)`**: Determines whether the command is active or disabled/grayed out in context menus, toolbars, and palettes. If false, `execute()` is blocked.
- **`isVisible(ctx)`**: Determines whether the command appears at all in the active UI context (e.g., hiding presentation-mode controls).

### Decoupled Handlers vs. React Closures
Handlers receive the resolved context and optional arguments directly:
```typescript
globalCommandRegistry.register({
  id: 'mesh.subdivide',
  name: 'Subdivide Mesh',
  canExecute: (ctx) => ctx.activePanel?.type === 'viewport',
  handler: (ctx, args) => {
    // Pure logic operating on active context without React closure state leaks
    const panel = ctx.activePanelId;
    return applySubdivision(panel, args?.iterations ?? 1);
  },
});
```

### Central Active Context Fallback (`getActiveContext`)
When commands are triggered by global hotkeys (`Ctrl+Alt+R`, `Shift+F12`) or generic UI elements, the caller does not need to assemble the context. `WorkspaceLayout` registers a live provider:
```typescript
globalCommandRegistry.setContextProvider(() => ({
  focusedPanelId: activeFocusId,
  activePanel: activePanelInstance,
  panels: currentPanels,
  actions: workspaceActions,
}));
```
If `canExecute(id)`, `isVisible(id)`, or `execute(id)` is called without `ctx`, it automatically resolves the active workspace context.

---

## 5. Lifecycle Invariant & `useCommand` Leak Prevention

When components register commands using `useCommand`:
- **Static Commands (`static: true`, system, or developer)**: Definitions remain in `globalCommandRegistry` across panel unmounts so shortcuts and toolbars persist.
- **Decoupled Handler Detachment**: On component unmount, the live handler closure is safely cleared without deleting the command catalog entry or wiping assigned shortcuts.
- **Ephemeral Commands**: Transient dialog actions can pass `ephemeral: true` to fully unregister on unmount.

---

## 6. Universal Registry Manager (`RegistryManagerPanel.tsx`)

The Registry Manager is constructed strictly following the Single Source of Truth ("Everything is a Panel"). It receives **zero special treatment**:
- **Normalized Panel Contract**: Registered as a standard `core` panel (`variant: 'core'`).
- **Outer Chrome Ownership**: When floating, `FloatingWindow` provides `UpperHeader` with `PanelTitlebar`. When docked, `PanelWrapper` renders the Subheader with the grip handle and cascaded control buttons via `PanelControls host="subheader"`.
- **Zero Internal Titlebars**: Stripped of internal duplicate titlebars, custom dragging listeners, or nested portals.
- **Body Reflection**: Houses the 3 curated looks and look switcher purely within the panel body.

### 3 Curated Looks

#### Look 1: Classic (High-Density Data Table)
- **Top Menu**: File, Edit Palettes toggle, New Palette trigger, and Universal Separator buttons (`Icon Separator`, `Group Separator`, `Fill Space`).
- **Filters**: Real-time Name filter, Shortcut filter, Origin dropdown, and Type dropdown.
- **Data Table**: Sortable column headers, alternating zebra striping, active row highlights, and double-click live execution.
- **Bottom Inspector**: Live shortcut rebinding, restrict-to scope selector (`Tool Overwrite`, `Global`, `Viewport`, `Timeline`), Options Mode toggle, and action buttons (`Assign`, `Add`, `Delete`, `Execute`).

#### Look 2: Customize Grid (Desktop Workstation Customizer)
- **Left Navigation Sidebar**: App brand badge at the top, vertical navigation tabs (`Tools`, `Toolbar`, `Panels`) with active blue indicator.
- **Subheading Bar**: Context prompt ("Drag your favorite items into the toolbar..."), search input, `Reset Toolbar` button, and display mode dropdown (`Icon only`, `Text only`, `Icon and text`).
- **Toolbar Tab Body**: High-density list of toolbar items with draggable tool button clusters. Pluggable via `customToolbarItems?: CustomToolbarItem[]` with zero hardcoded domain bias in Extended.
- **Tools Tab Body**: Section-grouped tool tiles with adjustable columns (1 to 6) and fill-context toggle, reflecting live `globalCommandRegistry` entries.
- **Panels Tab Body**: Detailed list view format with panel icons, titles, role badges, descriptions, and workspace toggle switches.
- **Bottom Footer**: Clean right-aligned `Close` button.

#### Look 3: Studio Hybrid (Modern Workstation Catalog)
- **Left 60%**: Interactive card catalog with category chips (All, Tool, Command, Separator, Spacer) and staged queue count.
- **Right 40%**: Deep live inspector with entity documentation, shortcut keybind recorder, and separator geometry preview.
- **Bottom Staging Dock**: Staged items dock with custom palette naming and floating palette instantiation.

---

## 7. Global Keybinds & Layering Invariants
- **`Shift + F12`**: Opens or focuses the Registry Manager as a first-class Core workspace panel.
- **Panel Context Menu -> `Customize Palette...`**: Opens the Registry Manager.
- **10-Tier Z-Index Compliance**:
  - When instantiated as an active floating Core panel, `floatingPos.zIndex` is set to **`650` (Tier 5: Active Floating Window: `600 - 699`)**, respecting the spatial tracker normalization range.
  - When portaled as an unattached global modal dialog (`isFloating={true}`), the container is explicitly set to **`z-[9200]` (Tier 8: Global Modals & Dialogs: `9000 - 9998`)**, preventing collision with Drag HUD overlays (`z-[800]`) or Global Menus (`z-[1000]`).
- **Zero Bloat Guarantee**: Pure layout geometry remains isolated in `/src/toolkit/`, while developer compositions live in `/src/toolkit-extended/`.

---

## 8. Modular Commands Catalog & Shortcut Policy Architecture

### Strict Separation: AWE Native Commands vs Demo Tools
The command architecture enforces clean architectural isolation:
1. **AWE Native Commands (`/src/toolkit-extended/defaultCommands.ts`)**:
   Pure layout, windowing, and toolbar structure commands under the `awe.*` namespace (`WORKSPACE_COMMANDS`, `PANEL_CONTROL_COMMANDS`, `SEPARATOR_COMMANDS`). Zero domain tools baked into the toolkit.
2. **Demo Tools & Actions (`/src/demos/commands/`)**:
   Drawing, raster, vector, mesh, and demo commands under the `demo.*` namespace:
```
src/demos/commands/
  ├── index.ts            // Aggregator, re-exports all demo commands & registerDemoCommands()
  ├── edit.ts             // Undo, redo, cut, copy, paste, delete, select-all (demo.edit.*)
  ├── view.ts             // Zoom in/out, pan, reset view, grid/snap toggles (demo.view.*)
  ├── toolbar.ts          // Geometry, align, arrange, layout assistants (demo.geometry.*, demo.align.*)
  ├── vector.ts           // Pen, node, artboard, path-brush, shapes (demo.tool.vector.*)
  ├── raster.ts           // Paint brush, eraser, clone stamp, bucket fill (demo.tool.raster.*)
  └── mesh.ts             // 3D select, extrude, loop cut, bevel, knife (demo.tool.mesh.*)
```

### Swappable Shortcut Policy Strategy
`CommandRegistry` features the **Strategy Pattern** for keybinding resolution:
- **`StandardShortcutPolicy`**: 1:1 Flat mapping, immediate collision warnings, for simple apps in under 3 minutes.
- **`ScopedShortcutPolicy`**: Multi-binding lists (`Map<string, string[]>`), 4-tier focus hierarchy evaluation (User Customization > Local Scope > Runtime Guard > Cycling), consecutive keypress and `Shift+Key` tool group cycling.
- Full details, trade-offs, and runnable code examples: [Keybinding & Shortcut Policies](./KEYBINDING_AND_SHORTCUT_POLICIES.md).

