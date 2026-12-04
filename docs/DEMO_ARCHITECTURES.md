# Architecture: Demo Environments

The Adaptive Workspace Engine provides a multi-demo configuration system for validating different docking, zoning, and component-injection patterns against the same baremetal engine.

---

## Directory Structure & Orchestration

`App.tsx` acts as the root orchestrator and mounts the isolated development suite (`<DevRoot />` from `src/dev/`). Demos live in independent directories under `src/demos/`:

```
src/demos/
├── demo1-classic/     # Traditional multi-column IDE layout (5 peripheral zones + center deck)
├── demo3-eazy/        # EaZY Zoning with rigid App Frame root (Primary Default)
├── shared-registry.ts # Shared panel component registrations
└── demoPayloadOptions.tsx
```

---

## Configured Demos

### 1. Demo 3: EaZY Zoning (`demo3-eazy`) — [PRIMARY DEFAULT FOCUS]
- **Status**: **Default Active Workspace**. Currently under active refinement by the developer.
- **Model**: App-Frame-first architecture where the outer shell represents the rigid desktop window.
- **Zoning Model**: Addressable SeamGrid 2D Track-Grid layout (`SeamZoneRule[]` profiles). Panels dock inward into Core panel bodies (`top`, `bottom`, `left`, `right`, contextual header/handle tab stacking), splits maintain proportional weights across Divider Pushing cascades, and floating windows auto-float in open space or form transient SeamClusters.
- **Features**: Rigid OS-adaptive host shell (`app-frame`), inward core canvas docking, contextual handle/tab-strip tab promotion with permanent auto-revert memory, full-screen viewport toggling, and multi-process popout.

### 2. Demo 1: Classic IDE (`demo1-classic`) — [REFERENCE]
- **Status**: Preserved reference layout.
- **Model**: Fixed multi-rail docking (`ClassicIdeZoning`) with resizable dividers.
- **Zones**: Peripheral `top`, `left`, `right`, and `bottom` layout rails alongside a central core deck.
- **Features**: Tab stacking on drop, tab drag-out to floating window, double-click tab undocking, and persistent column widths.

---

## 🎯 Why Zoning Differs Across Demos

Zoning reflects two complementary spatial models:
- **Peripheral Zoning (Classic IDE)**: Divides the workspace into fixed border rails (`top`, `left`, `right`, `bottom`, `center`). Panels attach to perimeter rails.
- **EaZY Zoning (Modern Desktop / SeamGrid)**: Uses a recursive flat 2D Track-Grid per container with symmetric interior seams, protected Core subheader chrome, proportional weight preservation, and pluggable `LayoutEngineAdapter` swapping.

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
