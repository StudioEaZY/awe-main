# Architecture: Demo Environments

The Adaptive Workspace Engine provides a multi-demo configuration system for validating different docking, zoning, and component-injection patterns against the same baremetal engine.

---

## Directory Structure & Orchestration

`App.tsx` acts as the root orchestrator and mounts the isolated development suite (`<DevRoot />` from `src/dev/`). Demos live in independent directories under `src/demos/`:

```
src/demos/
├── demo1-classic/     # Traditional multi-column IDE layout
├── demo2-refined/     # Spatial floating viewport with minimal handle styling
├── demo3-eazy/        # EaZY Zoning with rigid App Frame root
├── demo4-testing/     # Interactive Component Injection & Slot Testing Lab
├── shared-registry.ts # Shared panel component registrations
└── demoPayloadOptions.tsx
```

---

## Configured Demos

### 1. Demo 3: EaZY Zoning (`demo3-eazy`) — [PRIMARY DEFAULT FOCUS]
- **Status**: **Default Active Workspace**. Currently under active refinement by the developer.
- **Model**: App-Frame-first architecture where the outer shell represents the rigid desktop window.
- **Zoning Model**: Hierarchical, addressable node-based layout. Panels dock inward into the Core panel body (`top`, `bottom`, `left`, `right`, `center`), multi-pane splits maintain proportional weights, and floating windows operate with zero layout shift.
- **Features**: Rigid host shell (`app-frame`), inward core canvas docking, full-screen viewport toggling, and multi-process popout.

### 2. Demo 1: Classic IDE (`demo1-classic`) — [LEGACY / REFERENCE]
- **Status**: Preserved historical reference layout.
- **Model**: Fixed multi-column docking with resizable edge dividers.
- **Zones**: Dedicated peripheral `left`, `right`, and `bottom` layout columns alongside a central core canvas.
- **Features**: Tab stacking on drop, tab drag-out to floating window, double-click tab undocking, and persistent column widths.

### 3. Demo 2: Refined Spatial Canvas (`demo2-refined`) — [CANVAS FOCUS]
- **Status**: Secondary canvas sandbox.
- **Model**: Canvas-first workspace with unconstrained floating tool windows.
- **Features**: Minimalist top-edge grab handles, icon-only toolbar collapse, coordinate tracking, and window layering.

### 4. Demo 4: Component Injection & Slot Testing Lab (`demo4-testing`) — [TEST LAB]
- **Status**: Architectural test bench.
- **Model**: Architectural verification workspace for testing panel content resolution.
- **Features**: Live validation of the 3 injection pathways (Direct Children Slot, Descriptor Slot `panel.component`, and Global Registry lookup), runtime inward docking toggle, live floating coordinate inspection, and instant layout state resetting.

---

## 🎯 Why Zoning Differs Across Demos

Zoning is fundamentally different depending on the demo's architectural intent:
- **Peripheral Zoning (Classic IDE)**: Divides the screen into 4 fixed border zones (`left`, `right`, `bottom`, `center`). Panels can only attach to their respective perimeter columns.
- **Floating Spatial Mode (Refined UI)**: Ignores fixed zones in favor of floating window coordinates and z-index ordering across a full-screen canvas.
- **EaZY Zoning (Modern Desktop)**: Uses an isolated, recursive spatial relationship model per-node. Leaves and splits are addressed locally (e.g. `A`, `B2`, `C1.3`), proportional weights are preserved across browser window resizing, and the core panel allows recursive inward splits without disrupting sibling containers.

---

## 🔄 The Refinement Workflow: Craft -> Extract -> Rinse & Repeat

To maintain strict separation of concerns while rapidly polishing UX:
1. **Craft in Demo**: The developer iterates directly in the default EaZY Zoning demo (`demo3-eazy`), perfecting mouse tracking, drop thresholds, compass feedback, and gutter behavior.
2. **Extract to Core & Extended**: Once dialed in, pure spatial algorithms and data structures are extracted into `Toolkit Core` (`/src/toolkit/`), while reusable UI controls and modals move to `Toolkit Extended` (`/src/toolkit-extended/`).
3. **Rinse & Repeat**: The next layout requirement is created in the demo and graduated back into the engine.

---

## 📐 Reference Architecture Blueprint (`/awe_Draft0/`)

The repository includes `/awe_Draft0/` as an immutable, **Reference-Only Architectural Blueprint**.
It documents the baseline mathematical algorithms for:
- Proportional BSP tiling tree (`tree.js`)
- EaZY Zoning node addresses (`zoning.js`)
- Continuous Voronoi drop inference (`dropMath.js`)
- Pure JSON state reducer (`reducer.js`)
- Direct-DOM gutter dragging (`Splitter.jsx`)

Production application source code does not import from `/awe_Draft0/`. Active development iterates in `/src/demos/demo3-eazy/` and extracts into `/src/toolkit/` and `/src/toolkit-extended/`.


---

## Developer Controls & Dev Hub

The engine provides global developer shortcuts handled by `DevRoot` (`src/dev/`):
- `Alt + Shift + M`: Open the complete Dev Hub modal with shortcuts, demos, docs, and localStorage inspection.
- `Alt + Shift + D`: Open the quick demo switcher to toggle active workspaces.
- `Alt + Shift + H`: Jump directly to the embedded architecture documentation viewer.
- `Escape`: Close any active dev modal or overlay.

The active demo identifier is saved in `localStorage` under `AWE_ACTIVE_DEMO`.

---

## Shared Registry Layer

Shared panel widgets (Explorer, Properties, Console, Layers, Viewport) are registered once in `src/demos/shared-registry.ts` using `globalPanelRegistry.register(type, Component)`. Demos can instantiate any widget through standard type descriptors without duplicating code.
