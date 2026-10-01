# Structural Constraints & Framework Rules

## 🛑 APP-FRAME Structural Constraints

When working with the `app-frame` structural component (`/src/toolkit-extended/AppFrame.tsx`):

### 1. The Outer Shell (Rigid Boundary)
* The `AppFrame` panel represents the host OS or desktop application wrapper.
* It must **NOT** be dockable, draggable, minimizable, or pop-out-able via DOM events.
* Its title bar uses `data-tauri-drag-region` to delegate window movement to the **native host OS** (Tauri/Electron).

### 2. Inner Children (`parentId: 'app-root'`)
* Nested panels inside the `app-frame` **MUST remain fully functional**.
* They retain complete DOM capabilities: drag, dock, popout, and floating behaviors.
* **Strict Rule**: You are explicitly **FORBIDDEN** from passing empty arrow functions like `() => {}` to inner drag/dock callbacks inside `AppFrame.tsx`. Floating capabilities (`onDragStart`, `onDock`, `onPopout`) must be fully wired to Context/Workspace actions.

### 3. Registry Requirement
* Specialized structural components like `app-frame` **MUST** be explicitly registered in `globalPanelRegistry`:
  ```typescript
  globalPanelRegistry.register('app-frame', AppFrame, 'core');
  ```
  during initialization (e.g., inside `/src/demos/shared-registry.ts`) to avoid "Unregistered panel type" errors on boot.

---

## 🛑 EaZYZoning Spreadsheet Mentality & Active Default
* `EaZYZoning` uses an isolated spatial relationship model per-node rather than standard global flex-basis fractions.
* **Default Active Environment**: EaZY Zoning (`Demo 3: demo3-eazy`) is the default workspace and the active baseline being refined. Other demos are treated as legacy/secondary during this phase.
* **Reference Source (`/awe_Draft0/`)**: The mathematical formulation for node addresses (`A`, `B2`, `C1.3`), proportional BSP tree weights, and Voronoi continuous drop inference is referenced from `/awe_Draft0/`. This folder is immutable and reference-only.
* **Iterative Protocol**: The developer crafts the demo to perfection, after which all missing layout capabilities are extracted back into `src/toolkit/` (Core) and `src/toolkit-extended/` (Extended).

---

## 🛠 Everything is a Panel Registration Rule
* **Never** hardcode floating UI elements outside the toolkit flow or manually append fixed absolute `div` elements next to sidebars.
* Always register new components through `globalPanelRegistry`.
* Inject into the `panels` layout object as a `zone: 'floating'` panel.
* This guarantees that all tools inherit docking bounds checks, resizing events, Popout multi-process capabilities, and state serialization automatically.
