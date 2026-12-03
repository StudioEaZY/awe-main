# Keybinding & Shortcut Policies (Standard vs. Scoped Strategy)

AWE is engineered to scale across the entire spectrum: from lightweight 3-minute utility tools to complex, pro-grade desktop creative suites (such as Blender, Photoshop, and CAD software).

Rather than fragmenting the API with multiple divergent registries (`SimpleCommandRegistry` vs. `ProCommandRegistry`), AWE utilizes a **Single Unified CommandRegistry with a Swappable Shortcut Strategy** (`IShortcutPolicy`).

---

## 1. Architectural Strategy Matrix

```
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
```

| Dimension | Standard Policy (`StandardShortcutPolicy`) | Scoped Policy (`ScopedShortcutPolicy`) |
| :--- | :--- | :--- |
| **Lookup Model** | $O(1)$ direct flat map (`shortcut -> commandId`) | Multi-binding list per shortcut with context evaluation |
| **Duplicate Keys** | Forbidden; flags collision warnings in console/UI | Allowed; resolved via 4-tier focus hierarchy |
| **Context Overhead** | Zero; global execution only | Traverses active panel, focused panel, and toolMode |
| **Tool Group Cycling**| None | Automatic cycling on repeated keypress or `Shift+Key` |
| **Ideal For** | Simple utility dashboards, text tools (<3 min setup) | Photoshop/Blender-grade multi-canvas creative suites |

---

## 2. Choosing Your Policy: Deciding for Yourself

AWE does not enforce duplicate keys or complex scope traversal. Developers choose whether to use 1:1 standard bindings or multi-context scoping based on their project needs.

### Option A: Standard 1:1 Policy (Simple App in <3 Minutes)

If your app does not require shared keys, multiple canvas modes, or tool cycling, opt into the standard policy on startup:

```typescript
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

// If another command registers 'Ctrl+S', the engine immediately issues a collision warning:
// [AWE Shortcut Collision] Shortcut "Ctrl+S" registered for "app.file.save-as" overwrote existing command "app.file.save".
```

---

### Option B: Scoped Policy (Context-Aware Multi-Binding)

In professional applications, the same key intentionally triggers different tools depending on the active workspace or panel.

For example, pressing `B`:
- In a **Vector Artboard**: Activates the Vector Path Brush.
- In a **Raster Canvas**: Activates the Pixel Paint Brush.
- In a **3D Viewport**: Activates Texture Paint.

```typescript
import { globalCommandRegistry, ScopedShortcutPolicy } from '@awe/toolkit';

// 1. Enable scoped policy (default out-of-the-box)
globalCommandRegistry.setShortcutPolicy(new ScopedShortcutPolicy());

// 2. Register the same key 'B' for different workspace panels
globalCommandRegistry.registerMany([
  {
    id: 'awe.tool.vector.path-brush',
    name: 'Vector Path Brush',
    shortcut: 'B',
    restrictTo: 'vector-viewport', // Active only when vector canvas is focused
    handler: (ctx) => activateVectorBrush(ctx),
  },
  {
    id: 'awe.tool.raster.brush',
    name: 'Paint Brush Tool',
    shortcut: 'B',
    restrictTo: 'raster-canvas', // Active only when raster layer panel is focused
    handler: (ctx) => activateRasterBrush(ctx),
  },
  {
    id: 'awe.tool.mesh.paint',
    name: '3D Texture Painter',
    shortcut: 'B',
    restrictTo: '3d-viewport', // Active only in 3D viewport
    handler: (ctx) => activateTexturePaint(ctx),
  },
]);
```

#### How Resolution Works:
When the user presses `B`:
1. If the focused panel has `id: 'vector-viewport'`, `awe.tool.vector.path-brush` executes.
2. If the user clicks into `raster-canvas` and presses `B`, `awe.tool.raster.brush` executes.
3. If no panel is focused, global fallback commands execute.

---

### Option C: Tool Group Cycling in the Same Workspace

In creative suites like Photoshop and Illustrator, multiple related tools intentionally share the same key within the exact same workspace. Pressing `B` repeatedly or pressing `Shift+B` cycles through all tools in that group.

```typescript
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
```

---

## 3. The 4-Tier Resolution Pipeline (Scoped Mode)

When a shortcut is triggered, `ScopedShortcutPolicy` evaluates matching candidate commands through four deterministic tiers:

```
┌────────────────────────────────────────────────────────┐
│ 1. Source Authority (User Customization > Default)     │
├────────────────────────────────────────────────────────┤
│ 2. Focus Hierarchy / Scope Depth (Local > Global)       │
├────────────────────────────────────────────────────────┤
│ 3. Runtime Guard (canExecute / poll check)             │
├────────────────────────────────────────────────────────┤
│ 4. Tie-Breaker (Tool Cycling or Explicit Weight)       │
└────────────────────────────────────────────────────────┘
```

1. **Source Authority**: User keybindings (`source: 'user'`) override developer and system defaults, ensuring user preferences are never overridden by new tool installations.
2. **Scope Depth**: Candidates matching `ctx.activePanelId`, `ctx.focusedPanelId`, `ctx.activePanel.type`, or `ctx.toolMode` score higher than global (unrestricted) commands.
3. **Runtime Guard (`canExecute`)**: Any candidate returning `false` from `cmd.canExecute(ctx)` is disqualified.
4. **Tie-Breaker / Tool Group Cycling**: If multiple candidates remain in the exact same scope, consecutive keypresses (within 1.5 seconds) or `Shift+Key` advance through the candidates sequentially.

---

## 4. User Keybinding Overrides Example

```typescript
// A user customizes their keybindings in Settings or Registry Manager:
globalCommandRegistry.register({
  id: 'user.custom.export',
  name: 'Quick Export PNG',
  shortcut: 'B', // Replaces default 'B'
  source: 'user', // Tier 1: Highest authority
  handler: () => triggerQuickExport(),
});

// Because source === 'user', pressing 'B' immediately triggers Quick Export,
// overriding both vector brush and raster brush developer defaults.
```

---

## 5. UI Diagnostics in Registry Manager (`Shift+F12`)

The Universal Registry Manager (`RegistryManagerPanel.tsx`) reflects active policy states:
- **Policy Switcher**: Displays `Policy: SCOPED` or `Policy: STANDARD` in the header with a 1-click toggle.
- **Shared Badges**: When in Scoped mode, shared keys display a yellow badge (e.g., `Shared (2)`) with a tooltip detailing all bound tools and scopes.
- **Collision Badges**: When in Standard mode, conflicting keys display a red `Conflict` badge.
- **Inspector Diagnostics**: The bottom inspector pane explains whether the selected key is unique, shared, or colliding.

---

## 6. Target Scope vs. Input Focus Scope (`focusPanel` vs `activeContext`)

In professional desktop applications, keyboard focus must be decoupled from the active document/canvas context:
- **`focusedPanelId` (Input Scope)**: Where the physical keyboard focus currently resides (e.g. `layers`, `outliner`, `properties`).
- **`activeContextId` (Target Scope)**: What document or viewport domain is current (e.g. `raster`, `vector`, `mesh`).

When a user focuses the `Layers` panel and presses `B`:
- The Layers panel is not a canvas.
- However, tool selection (`B` for brush) is a document-level concern.
- The command declares `activeContext: 'raster'`, not `focusPanel: 'raster'`.
- The Scoped Shortcut Policy resolves `B` against `ctx.activeContextId` (derived from the active canvas), activating the Paint Brush even while the keyboard focus remains in Layers.
- Panel-specific actions (e.g. `F2` to inline-rename an item) declare `focusPanel: 'outliner'`. When focus is in Layers, pressing `F2` returns `undefined`, allowing default browser behavior or hotkey propagation.

```typescript
// Document-scoped tool (works from sidebars, outliner, or viewport)
globalCommandRegistry.register({
  id: 'awe.tool.raster.brush',
  name: 'Paint Brush Tool',
  shortcut: 'B',
  activeContext: 'raster',
  handler: (ctx) => selectBrushTool(ctx),
});

// Panel-scoped action (strictly restricted to outliner)
globalCommandRegistry.register({
  id: 'awe.outliner.rename',
  name: 'Rename Element',
  shortcut: 'F2',
  focusPanel: 'outliner',
  handler: (ctx) => startOutlinerRename(ctx),
});
```

---

## 7. The 6-Rule Active Scope Model (`ActiveScopeStore` / `ActiveContextStore`)

The active entity or document context is tracked via `globalActiveScopeStore` (aliased as `globalActiveContextStore` in `/src/toolkit-extended/context/ActiveContextStore.ts`) following 6 deterministic rules:

1. **User Origin Only**: Only user-initiated selections write context. Programmatic updates, undo/redo, and paste-select do not.
2. **Single Kind Invariant**: Empty, mixed-kind, or kindless selections are no-ops. Deselecting an item never clears or corrupts the active context.
3. **Dev Diagnostics**: Every state write is logged in development mode with its origin source (`[ctx] raster → vector (selection)`).
4. **Active Target Derivation**: Prefers storing a reference to an active target (`targetId` / `viewportId`) and deriving its kind dynamically over hardcoding static strings.
5. **Lazy Recovery**: If an active target closes, `get()` lazily recovers to another open target, then the workspace default, and finally `undefined`.
6. **Last Write Wins**: The most recent valid write sets the state. No arbitrary precedence tables or timestamp races.

```typescript
import { globalActiveScopeStore } from '@awe/toolkit-extended';

// Active target click/focus (entity-agnostic: editors, terminals, canvases, dashboards)
globalActiveScopeStore.fromActiveTarget({ id: 'editor-1', kind: 'code', scopeId: 'doc-1' });

// Backwards-compatible viewport alias
globalActiveScopeStore.fromViewport({ id: 'viewport-1', kind: 'vector' });

// User selection in Tree, Inspector, or Outliner
globalActiveScopeStore.fromSelection(selectedItems, 'user');
```

---

## 8. Open Action Delegation Provider Pattern (`ActionTargetRegistry`)

Global commands (`Delete`, `Copy`, `Cut`, `Paste`, `Select All`, `Duplicate`, or custom actions like `refresh`, `clear`, `export-csv`) remain global and dumb. They must not contain panel-specific switch statements.

Instead, individual panels register an open capability `IActionTarget`:

```typescript
export interface IActionTarget {
  // Open capability execution
  executeAction?(actionId: string, payload?: any): boolean | void;
  canExecuteAction?(actionId: string): boolean;

  // Standard semantic convenience methods
  canDelete?(): boolean;
  delete?(): void;
  canCopy?(): boolean;
  copy?(): void;
  canCut?(): boolean;
  cut?(): void;
  canPaste?(): boolean;
  paste?(): void;
  canSelectAll?(): boolean;
  selectAll?(): void;
  canDuplicate?(): boolean;
  duplicate?(): void;
  canUndo?(): boolean;
  undo?(): void;
  canRedo?(): boolean;
  redo?(): void;
}
```

Panels register their target via the `useActionTarget` hook:

```typescript
import { useActionTarget } from '@awe/toolkit-extended';

export function LayersPanel({ selectedId, onDelete, elements }) {
  useActionTarget('layers', {
    canDelete: () => Boolean(selectedId),
    delete: () => { if (selectedId) onDelete(selectedId); },
    canSelectAll: () => elements.length > 0,
    selectAll: () => selectAllLayers(),
  });

  return <div data-panel-id="layers">...</div>;
}
```

The global `awe.edit.delete` command delegates directly to the focused panel:

```typescript
{
  id: 'awe.edit.delete',
  shortcut: 'Del',
  canExecute: (ctx) =>
    !ctx.isTextInputFocused &&
    Boolean(globalActionTargetRegistry.get(ctx.focusedPanelId)?.canDelete?.()),
  handler: (ctx) => {
    globalActionTargetRegistry.get(ctx.focusedPanelId)?.delete?.();
  },
}
```

---

## 9. Headless Opt-In Keyboard Dispatcher (`useCommandDispatcher`)

Keyboard events are intercepted by a single opt-in window listener mounted in `AppFrame`:

```typescript
import { useCommandDispatcher } from '@awe/toolkit-extended';

export function AppShell() {
  useCommandDispatcher(); // Mounts central keyboard dispatcher
  return <div>...</div>;
}
```

### The 3 Golden Invariants
1. **Input-Field Exclusion**: Pressing keys inside `<input>`, `<textarea>`, `<select>`, or `contenteditable` elements always yields to native browser behavior. Keystrokes are never intercepted while typing.
2. **Runtime Guard Evaluation**: If a matching command returns `false` from `canExecute(ctx)`, `e.preventDefault()` is not called, allowing the keypress to bubble naturally.
3. **Automatic Lifecycle Cleanup**: When panels unmount, dynamic commands and action targets are cleaned up immediately without leaking shortcuts or leaving orphaned handlers.

---

## 10. Document-Wide Transaction History (`TransactionHistoryStore`)

A common architectural trap in multi-window environments is binding `Undo` and `Redo` strictly to `focusedPanelId`. If a user draws on a canvas, clicks the Layers panel to inspect names, and presses `Ctrl+Z`, querying the focused panel fails to undo the canvas modification.

AWE establishes a clean architectural separation:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   Selection Actions vs. Transaction History            │
├───────────────────────────────────┬────────────────────────────────────┤
│   Selection Actions               │   Transaction History              │
│   (Delete, Copy, Cut, Paste)      │   (Undo, Redo)                     │
├───────────────────────────────────┼────────────────────────────────────┤
│ • Naturally panel-scoped.         │ • Inherently DOCUMENT / WORKSPACE  │
│ • "Delete" means delete selected  │   scoped.                          │
│   layer in Layers panel, or       │ • "Undo" reverts the last action   │
│   selected shape in Viewport.     │   across the document, regardless  │
│ • Handled via                     │   of which sidebar is focused.     │
│   `ActionTargetRegistry`.         │ • Handled via central              │
│                                   │   `TransactionHistoryStore`.       │
└───────────────────────────────────┴────────────────────────────────────┘
```

### The Transaction Contract
```typescript
import { globalTransactionHistoryStore } from '@awe/toolkit-extended';

// Viewport pushes an undoable transaction
globalTransactionHistoryStore.push({
  id: `del-elem-${id}`,
  panelId: 'viewport',
  description: 'Delete Shape',
  undo: () => addElement(savedElement),
  redo: () => deleteElement(id),
});
```

### Command Wiring
In `src/toolkit-extended/commands/edit.ts`:
- `awe.edit.undo` checks `globalTransactionHistoryStore.canUndo()` first. If true, it calls `globalTransactionHistoryStore.undo()`. If false, it falls back to `globalActionTargetRegistry.get(ctx.focusedPanelId)?.undo?.()`.
- `awe.edit.redo` applies the exact same priority, guaranteeing document changes are never trapped behind sidebar focus.

---

## 11. Zig-First Architecture Principles (Visible Costs & Zero Magic)

Every layer of the shortcut and command system adheres to explicit systems programming standards:

1. **Visible Costs & Memory Bounds**:
   - `TransactionHistoryStore` enforces a fixed maximum stack depth (`maxDepth = 100`). Older transactions are shifted out, preventing unbounded array growth and memory leaks during long editing sessions.
   - Shortcut lookups in `CommandRegistry` are $O(1)$ through normalized lowercase lookup keys.
2. **Deterministic Control Flow**:
   - Zero control flow via thrown errors or silent catches.
   - Pushing a new transaction unconditionally clears the redo branch in $O(1)$ time, maintaining strict linear history.
3. **Zero Hidden Allocations**:
   - `formatShortcutFromEvent` operates on static strings and pre-allocated token arrays.
   - Static commands are preserved in the catalog across component unmounts; only live execution closures are cleared.
4. **No Stale Focus Leaks**:
   - When a panel is closed via `handleClosePanel` or detached via `handlePopoutPanel`, `useWorkspaceState` explicitly validates `focusedPanelId === id` and resets it to `null`. Stale panel IDs never persist to corrupt downstream action delegation.

---

## 12. Side-Effect-Free Modular Slices, Command Isolation & Direct Adapter Injection

In accordance with Rule 8 ("Write React Like Zig — visible costs, zero hidden allocations"), importing commands or toolkit modules never causes eager module side-effects:

### 1. Strict Engine vs Demo Command Isolation
Toolkit Extended (`src/toolkit-extended/defaultCommands.ts`) contains strictly native layout and windowing commands under the `awe.*` namespace:
- `WORKSPACE_COMMANDS`: Layout reset, full-screen, system switcher, panel creator, dev hub.
- `PANEL_CONTROL_COMMANDS`: Minimize, maximize, float, dock, duplicate, orientation lock, tab positioning, inward docking.
- `SEPARATOR_COMMANDS`: Icon, group, and fill space separators.

Domain-specific drawing and editing tools (vector, raster, mesh, canvas tools) do not exist in Toolkit Extended or Core. They live in the Demos layer (`src/demos/commands/`) under the `demo.*` namespace:
- `DEMO_VECTOR_TOOLS`: Pen, node, pencil, shapes, contour, corner, knife (`demo.tool.vector.*`).
- `DEMO_RASTER_TOOLS`: Color picker, paint brush, eraser, bucket, clone (`demo.tool.raster.*`).
- `DEMO_MESH_TOOLS`: 3D model, polygon, extrude (`demo.tool.mesh.*`).
- `DEMO_EDIT_COMMANDS`: Canvas cut, copy, paste, delete, duplicate (`demo.edit.*`).
- `DEMO_VIEW_COMMANDS`: Canvas zoom in, zoom out, fit, wireframe, grid (`demo.view.*`).

```typescript
// Toolkit Extended exports ONLY native AWE commands:
import { 
  DEFAULT_AWE_COMMANDS,
  WORKSPACE_COMMANDS,
  PANEL_CONTROL_COMMANDS,
  SEPARATOR_COMMANDS,
} from '@awe/toolkit-extended';

// Demos import demo-specific tools from the demos layer:
import { 
  DEMO_COMMANDS,
  DEMO_VECTOR_TOOLS,
  DEMO_RASTER_TOOLS,
  registerDemoCommands,
} from '../demos/commands';
```

### 2. Pure Reflection in RegistryManagerPanel
`RegistryManagerPanel` operates on pure reflection:
- On mount, it only displays commands and panels currently registered in `globalCommandRegistry` and `globalPanelRegistry`.
- It never executes eager mutations or automatic registration on component load.
- It provides an explicit, user-triggered action ("Load Default Preset Tools") so users or developers decide when and whether preset domain tools populate the registry.

### 3. Direct Adapter Injection
Core plumbing such as history and clipboard state can be injected directly into `AppFrame` or `useCommandDispatcher`:

```tsx
import AppFrame, { HistoryAdapter, ClipboardAdapter } from '@awe/toolkit-extended';

export function Workspace() {
  return (
    <AppFrame
      historyAdapter={myHistoryEngine}
      clipboardAdapter={myClipboardEngine}
    />
  );
}
```

When adapters are provided:
- `Ctrl+Z` routes directly to `historyAdapter.undo()`.
- `Ctrl+Shift+Z` / `Ctrl+Y` routes directly to `historyAdapter.redo()`.
- `Ctrl+X` / `Ctrl+C` / `Ctrl+V` routes directly to `clipboardAdapter`.
- Bypasses command registry lookups and dispatch overhead entirely, providing direct, deterministic execution.



