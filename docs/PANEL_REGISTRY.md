# 📚 Panel Registry System

The Adaptive Workspace Engine provides a **Panel Registry pattern** alongside direct children composition and descriptor slots. This decouples layout persistence from the domain layer while preserving React ergonomics.

---

## The 3 Content Pathways

AWE supports 3 distinct approaches depending on requirements:
1. **Direct Children Slot**: Direct JSX nesting inside `<PanelWrapper>{children}</PanelWrapper>`.
2. **Descriptor Slot (`panel.component`)**: Direct component attached to the layout descriptor.
3. **Global Panel Registry (`globalPanelRegistry`)**: Type string mapping for JSON serialization and remote persistence.

*For full details on the resolution priority cascade, see [Component Injection & Slot Model](./COMPONENT_INJECTION.md).*

---

## 🏛️ Central Control Registry (`ControlRegistry`)

Baremetal Core provides `ControlRegistry` (`/src/toolkit/ControlRegistry.ts`) as a dedicated service managing panel button actions and enforcing hierarchical ownership:

```typescript
import { globalControlRegistry, ControlActionDef } from './toolkit';

// 1. Register a custom control button action
globalControlRegistry.register({
  id: 'pin-top',
  name: 'Pin Always on Top',
  icon: 'pin',
  description: 'Pins floating window above all workspace layers',
  defaultPlacement: 'titlebar',
  supportedVariants: ['standard', 'window'],
});

// 2. Query ownership cascade (Titlebar > Subheader > Header > Grip)
const activeRole = globalControlRegistry.resolveOwner({
  panel,
  isFloating: true,
  hasTitlebar: true,
}); // Returns 'titlebar'
```

### Hierarchical Ownership Waterfall:
1. **Titlebar** (`PanelTitlebar`): Hogs ALL control buttons when active/floating.
2. **Subheader** (`PanelSubheader`): Claims controls when Titlebar is inactive/docked.
3. **Header** (`PanelHeader`): Claims controls when Subheader is absent.
4. **Grip** (`PanelHandle`): Access via right-click context menu.

---

## 🤝 How the Registry Operates

1. **Registration Phase:** During application bootstrap, register component widgets with the central registry:
   ```tsx
   import { globalPanelRegistry } from './toolkit';
   
   globalPanelRegistry.register('inspector', InspectorWidget);
   globalPanelRegistry.register('viewport', ViewportWidget);
   ```

2. **JSON State Representation:** Layout state (e.g., managed by `useWorkspaceState`) stores lightweight, serializable strings and descriptors:
   ```json
   {
      "id": "panel-123",
      "type": "inspector",
      "zone": "right",
      "title": "Properties"
   }
   ```
   
3. **Dynamic Resolution & Rendering:** `PanelBody` resolves the descriptor's `type` against `globalPanelRegistry` when no direct child or `panel.component` slot is provided.

---

### 🛑 Crucial Registration Requirements
If you introduce **any** new structural application frame (e.g., `app-frame`) or custom generic panel (like the specialized EaZY Zone wrappers), you **MUST** register them explicitly using `globalPanelRegistry.register(<type>, <Component>)`. Failure to do so will result in an "Unregistered panel type" fallback component rendering on launch. Wait to do this during the `useEffect` initialization steps in your host application code (e.g., `registerSharedPanels()`).

**Child Constraints Check**: Structural shells like `app-frame` must not be dockable, draggable, minimize-able, or pop-out-able themselves, but their nested inner panels (e.g., `{ parentId: 'app-root' }`) **MUST ALWAYS** retain their standard drag, drop, minimize, highlights, and floating behaviors safely handed down from the layout actions.

---

## ⚖️ Trade-offs and Architecture Truths

There is no layout architecture that gives you everything in the right column simultaneously.

### The Standard Slot Approach
*Example:* `<Workspace><Panel slot="left"><MyComponent /></Panel></Workspace>`
* **The Win:** Superior ergonomics and easy state sharing. It feels like "normal" React. You can fluidly pass props and refs straight down the component tree.
* **The Loss:** Breaks instantly under the weight of dynamic requirements. You cannot easily drag-and-drop slots cross-columns dynamically, you cannot serialize `<MyComponent />` to LocalStorage, and splitting panels into floating windows is incredibly brittle. 

### Our Approach: First-Class Native Panel Registry
* **The Win:** Everything that makes AWE worth building. 
  * **Dynamic Layouts:** Panels can move across standard docking zones or detach instantly. 
  * **Persistence:** Because layout state is pure JSON strings, persisting layouts between reloads is flawless.
  * **User Customization & Plugin Systems:** Ad-hoc custom panels or third-party plugins can inject themselves simply by calling `registry.register()`.
* **The Shortcomings:**
  * **No Normal React Props or Refs:** Because `WorkspaceLayout` instantiates the widget internally, the parent app cannot pass props into them directly. 
  * **Requires Context or Globals:** State, callbacks, and app context must be consumed by generic Provider/Context wrappers (e.g., `<DemoAppContext.Provider>`) or a generic EventBus to hydrate the purely registered widgets. This adds a slight boilerplate layer but sets a solid foundation for separation of concerns.

---

## 🛠️ Usage Example

```tsx
import { globalPanelRegistry } from './toolkit/PanelRegistry';
// Our application state that provides the real logic
import { DemoAppContext, useDemoApp } from './DemoAppContext';
import { ConsolePanel } from './components/ConsolePanel';

// 1. We create a Widget wrapper that knows how to pull data from context
const ConsoleWidget = () => {
    const ctx = useDemoApp();
    return <ConsolePanel logs={ctx.logs} onExecuteCommand={ctx.onExecuteCommand} />;
};

// 2. Register it statically to the Toolkit
globalPanelRegistry.register('console', ConsoleWidget);

// 3. The Layout Engine remains completely ignorant of what a "console" is!
function App() {
  const workspace = useWorkspaceState({ systemLayouts: SYSTEM_LAYOUTS, ... });

  return (
    <DemoAppContext.Provider value={myAppState}>
        <WorkspaceLayout panels={workspace.panels} {...workspaceBindings} />
    </DemoAppContext.Provider>
  );
}
```

---

## 🏗️ Special Registry Types

While most registry entries pertain to standard leaf-node tools, the engine supports powerful structural panel types.
* **`app-frame`**: If you register a top-level workspace orchestrator (e.g., an AppFrame), it itself acts as a Panel but utilizes `parentId` queries to mount children deeply within itself. 
  ```tsx
  globalPanelRegistry.register('app-frame', AppFrame);
  ```
  *See `PANEL_VARIANTS.md` and `UBIQUITOUS_LANGUAGE.md` for `app-frame` usage guidelines.*

---

## 🏛️ The 3-Tier Registry Architecture ("Everything is a Registry")

In addition to "Everything is a Panel", the engine standardizes a 3-tier registry pattern:
1. **`PanelRegistry` (`/src/toolkit/PanelRegistry.ts`)**:
   Pure Baremetal Core catalog tracking panel definitions, constructors, categories, classification tags, and origins via `PanelSource`:
   - `'system'`: Built-in structural shells and containers (e.g. `app-frame`, `window`). Cannot be destroyed by user operations.
   - `'developer'`: Core application palettes authored by the host application development team.
   - `'user'`: Runtime-created palettes (e.g. customized palettes, cloned submenus, custom command palettes). Marked with `isUserEditable: true` by default.
   - `(string & {})`: Open for custom developer source strings (such as `plugin:audio-master`, `plugin:render-queue`) without rigid type constraints or domain coupling.
   - **Zero-Coupling Guarantee**: Core has no knowledge of "plugins", "loaders", or extension manifests. It stores generic definitions and an optional `metadata` dictionary.

2. **`PluginManager` (`/src/toolkit-extended/plugins/PluginManager.ts`)**:
   Lives in Toolkit Extended. Bridges third-party extension packages (`AwePluginManifest`) into Baremetal Core:
   - Registers panel types into `globalPanelRegistry` setting `source: manifest.id` and generic `metadata: { pluginId, pluginName, version }`.
   - Registers commands into `globalCommandRegistry` under the plugin's namespace.
   - Provides safe runtime activation, disabling, and lifecycle callbacks (`onEnable`, `onDisable`) without memory leaks, security holes, or performance overhead.
   - Opens via **`Shift + F10`** or the **Extensions** toolbar button.

3. **`CommandRegistry` (`/src/toolkit/CommandRegistry.ts`)**:
   Tracks user-executable actions, tools, objects, tags, and scripts. Provides category filtering, custom shortcut bindings, execution handlers, and drag-to-palette creation.

4. **`LayoutRegistry` (`/src/toolkit/LayoutRegistry.ts` / `useWorkspaceState.ts`)**:
   Tracks system layout presets and custom user arrangements, enabling deterministic in-memory resets (`workspace.handleResetLayouts()`).

### Universal Registry Manager & Palette Customizer (`Shift + F12`)
The **Registry Manager** (`RegistryManagerPanel`) acts as the universal visual inspector and customization engine for the entire AWE registry ecosystem (`CommandRegistry`, `PanelRegistry`, and plugins), usable both as an in-tree docked workspace panel and as a floating overlay window (`isFloating`).

Developers can configure custom titles (e.g. "Customize", "Palette Manager") and choose from **3 built-in switchable looks**:
1. **Look 1: Classic (Cinema 4D Deep Inspector)**: Full technical data grid with command names, shortcuts, numeric IDs, plugin origins, live keybinding assignment, execution, and palette creation.
2. **Look 2: Customize Grid (Affinity / Illustrator Desktop Style)**: Clean desktop tile grid focusing on practical tools and panels. Features category sidebar (**Tools**, **Toolbar**, **Panels**), column count selector (1–6), fill-context toggle, and section clustering.
3. **Look 3: Studio Hybrid (Modern Workstation Architecture)**: High-efficiency dual-pane workstation browser combining visual card catalog, deep metadata inspector, live shortcut rebinder, and interactive staging dock to build and spawn custom palettes.

Context menus on all panel handles offer **"Customize Palette..."** to open the Registry Manager directly.

### ⌨️ Standard Global Keystrokes
- **`Ctrl + Alt + R`**: Instant in-memory layout reset to factory preset without page reloads.
- **`Shift + F12`**: Opens the Registry Manager / Customize modal (with 3 switchable looks).
- **`Shift + F10`**: Opens the Extensions & Plugins manager modal.
- **`Alt + Shift + P`**: Opens the Panel Creator catalog modal.
- **`Ctrl + Tab`**: Toggles Full-Screen / Focus Mode on the active Core viewport.
- **`Alt + Shift + M`**: Opens the AWE Developer Hub modal.
- **`Alt + Shift + D`**: Toggles the Demo Switcher.
- **`Alt + Shift + H`**: Opens the Developer Architecture Documentation.
- **`Escape`**: Dismisses open dialogs, menus, and context overlays without loss of state.

