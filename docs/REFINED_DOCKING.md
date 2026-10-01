# Architecture: Refined Docking & Nested Panels

The **Adaptive Workspace Engine** supports nested hierarchies within designated parent panels via the `app-frame` structural role and `AppFrame` wrapper component.

## Core Concepts

1. **The App Frame (`type: 'app-frame'`, `variant: 'app-frame'`)**
   A structural panel variant acting as a self-contained layout subsystem. In Demo 2 ("Refined UI") and Demo 3 ("EaZY Zoning"), rather than the entire browser viewport acting as the rigid top-level `WorkspaceLayout`, the layout initializes an `app-frame` panel.
   - Internal nested panels specify `parentId: 'app-root'` inside their descriptor.
   - The App Frame uses `useWorkspace()` to query for its children and mounts them into inner docks.
   - It provides its own desktop menu and titlebar with `data-tauri-drag-region`, delegating window movement to the native host OS.

2. **Panel Nesting**
   - `types.ts` defines `parentId?: string; childrenIds?: string[];` permitting hierarchical panel structures.
   - The main `WorkspaceLayout` filters out elements with `parentId` from its top-level rendering pass (`!p.parentId`), delegating their rendering to their container panel.

3. **Spatial Tracking & Inner Edges**
   - `SpatialTracker` evaluates layout geometry for the active node tree via `getBoundingClientRect()`.
   - Core panels and nested frames expose inner docking targets (`top`, `bottom`, `left`, `right`, `center`) that allow floating panels to dock directly into nested structures.

## Usage in System Layouts

To establish a nested application layout within a preset:

```typescript
const SYSTEM_LAYOUTS: Layout[] = [{
  id: 'preset-refined',
  name: 'Refined Workspace',
  leftWidth: 260,
  rightWidth: 280,
  bottomHeight: 180,
  panels: [
    { 
       id: 'app-root', 
       type: 'app-frame', 
       variant: 'app-frame',
       title: 'Studio Workspace',
       zone: 'center'
    },
    // The child explicitly points to 'app-root'
    { 
       id: 'viewport-1', 
       parentId: 'app-root', 
       type: 'viewport', 
       variant: 'core',
       title: 'Canvas',
       zone: 'center' 
    },
    {
       id: 'tools-floating',
       type: 'graphic-tools',
       variant: 'standard',
       title: 'Tools',
       zone: 'floating',
       floatingPos: { x: 80, y: 120, width: 200, height: 380, zIndex: 610 }
    }
  ]
}];
```
