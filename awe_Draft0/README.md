# Adaptive Workspace Engine — Proof of Concept

A React windowing / docking / tiling engine aimed at giving web apps the
workspace management of VS Code, Blender, Photoshop, or IntelliJ. Everything
in the workspace — sidebars, inspectors, toolbars, timelines — is a **panel**;
there are no hardcoded structural elements.

This repo is a working proof of concept for the architecture described in
the brief: continuous drop inference instead of fixed hitboxes, a real BSP
tiling tree instead of a 4-zone enum, proportional (not pixel) resizing,
8-way floating-window resize handles, and full JSON serialization of the
whole workspace.

## Try it now

Open **`dist/adaptive-workspace-engine.html`** directly in a browser — no
build step, no install. It's a single self-contained file (React, ReactDOM
and Babel Standalone loaded from cdnjs; everything else inlined).

## Run from source

```bash
npm install
npm run dev        # Vite dev server
npm run build       # production build → dist/
npm run bundle:single-file   # regenerate the standalone HTML demo
npm test             # headless checks of the engine's pure logic
```

## What to try in the demo

- Drag any tab slowly across a panel — watch the compass follow the cursor
  and the ghost preview snap between five outcomes (tab / split
  left / right / above / below). The status bar prints the resolved zone
  and a live confidence readout.
- Drag a tab past the outer edge of the workspace — it docks against the
  whole layout, not the panel under the cursor.
- Drop a tab on empty space outside the dock — it tears off into a floating
  window. Grab any edge or corner to resize (8-way); hold **Shift** on a
  corner to lock the aspect ratio.
- Drag a floating window back toward an edge — it snaps back into the tiles.
- Drag a gutter between two panels, then double-click it to even out that
  split's children.
- Resize the browser window — split ratios hold; nothing is stored in pixels.
- Open the **Terminal** panel and run `zones`, then
  `dock inspector B2 right` — the same `move-panel` action the mouse drag
  dispatches, addressed by the EaZY zone name instead of a pointer position.
- Press **Ctrl+S** to see the whole workspace as JSON — tree, split weights,
  tab order, floating-window rects, z-order — and paste it back to restore.
- Switch between the five workspace presets in the top bar (Docking demo,
  Code, 3D sculpting, Audio production, Blank) — same engine, different
  starting shapes.

## Architecture

Three strictly decoupled layers, as specified in the brief:

```
src/
  toolkit/            Engine core — layout-agnostic primitives
    tree.js             BSP tiling tree: leaf/split nodes, insert/remove/resize
    zoning.js            EaZY Zoning — spreadsheet-style node addresses (A, B2, C1.3)
    dropMath.js          Continuous Voronoi drop inference + compass + edge bands
    SpatialTracker.js    ResizeObserver-backed geometry cache for hit-testing
    reducer.js            Workspace reducer — all layout mutations, detach/attach
    serialize.js           JSON (de)serialization + localStorage persistence
    WorkspaceContext.jsx   React context + the drag controller
    DockZone.jsx            Recursive tree renderer (proportional flex weights)
    Splitter.jsx              Direct-DOM gutter dragging (no re-render jank)
    PanelWrapper.jsx          A tiled leaf: tabs + content + context menu
    FloatingWindow.jsx        8-way resizing, edge snapping, window controls
    FloatingLayer.jsx          Hosts all floats + the minimized-window tray
    DropOverlay.jsx             Ghost preview, compass, edge bands, drag proxy
    TabStrip.jsx, Menu.jsx, PanelRegistry.js, bus.js, constants.js

  toolkit-extended/    Reusable workspace chrome
    AppFrame.jsx          Structural outer shell
    LayoutBar.jsx           Presets, save/restore, theme toggle
    StatusBar.jsx             Live docking-math readout
    PanelCreator.jsx           "Add a panel" modal
    WorkspaceIO.jsx              JSON export/import modal

  panels/              Central panel contents (source of truth)
  demos/               Workspace configurations that consume the engine
    store.jsx             Example host-app state, outside the engine
    presets.js               Declarative preset-layout builder
    WorkspaceDemo.jsx          How a host app composes the engine (~20 lines)
```

See **`docs/SPATIAL-DOCKING.md`** for a full explanation of the docking
math, including how it relates to the three options sketched in the
original design brief.

## Notes on this POC

- State is plain JSON throughout — no class instances, no DOM references —
  which is what makes save/restore, undo, and preset profiles cheap.
- The single-file build (`build/bundle.js`) concatenates the same ES modules
  used by the Vite source, stripping only `import`/`export` syntax, so the
  demo you open directly and the source you read are never out of sync.
- `build/test.js` runs ~47 assertions against the tree, zoning, drop
  inference, and reducer headlessly (no browser, no React rendering) —
  useful for verifying engine changes without a UI pass.
