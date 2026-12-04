# Adaptive Workspace Engine (AWE)

> **Status: Active Development (Pre-Release)** — AWE is not production-ready yet. It is actively being built to power next-generation pro apps on mobile and desktop, and to make collapsible, customizable workspaces unobtrusive enough that everyday apps can adopt them without friction.

**Focus on your product and user experience — not on rebuilding docking math.**

AWE is a modular, zero-tax workspace and docking toolkit for React, Tauri, Electron, and Web apps. Whether you are a solo developer adding collapsible sidebars to an everyday app or a large team shipping a workstation-grade creative, CAD, DAW, or IDE suite, AWE handles the spatial layout, windowing, touch ergonomics, and view persistence so your team does not have to.

---

## Why AWE?

### Mobile & Touch Are First-Class Citizens
Most docking engines are desktop mouse systems bolted onto touchscreens as an afterthought. AWE treats mobile and touch ergonomics as core architecture:

- **1-Tap Armed Docking**: Tap any panel grip handle to arm it and illuminate every valid target across the workspace, then tap a destination to commit — no fragile long-drag gymnastics on a phone or tablet.
- **Pointer & Touch Slop Gating**: Mouse, pen, and touch gestures cleanly separate scrolling, tapping, window movement, and docking with zero accidental undocks.
- **Adaptive Radial / Circle Action Dials (`CirclePanel`)**: Frameless circular touch wheels while floating (`center`, `top`, or `frameless` headers, 1:1 aspect-locked resizing) that automatically revert to standard rectangular toolbars when docked — and snap back to radial dials when undocked.
- **Unobtrusive, Collapsible Chrome**: Panels collapse to compact icon strips, lines, or header bars (`CollapseManager`), letting customizable layouts stay completely out of the user's way until needed.

### Any Level of Docking — Zero Bundle Tax
Teams rarely agree on one docking style, and products evolve. AWE gives you a **3-Level Zero-Tax Control Ladder**:

1. **SeamGrid + 5 Built-In Spatial Rule Profiles**: One flat, non-guillotine 2D Track-Grid (`SeamGrid`) simulates five distinct docking paradigms via pure predicate rules (`SeamZoneRule[]`) with zero duplicated tree or resize math:
   - **`SeamGrid Mosaic`** *(Default)*: Non-guillotine `1P` / `2P` / `3P+` / `FULL` concentric bands + floating peer clusters + Divider Pushing (`minSize` cascade).
   - **`Split Tree + Compass`**: Classic `1P` splits + outer workspace edges driven by an interactive 5-way Docking Compass rose and perimeter paddles.
   - **`Strict Guillotine (FlexLayout)`**: Clean guillotine splits + center-body tab stacking where open-space drops cancel back to origin.
   - **`Alternating H/V BSP`**: Longest-edge binary space partitioning (wide cells split left/right; tall cells split top/bottom).
   - **`Static 2x2 Grid`**: Bounded column/row grid caps (ignoring fixed subheaders) that gracefully fall back to tab stacking when full.
2. **Composable Rules & Forkable Headless Core**: Mix or disable rules per workspace or per panel (`panel.state.seamRules`), or fork the flat, framework-agnostic TypeScript kernel in `src/toolkit/engine/` (zero React, Zustand, or DOM imports).
3. **100% Tree-Shakeable `LayoutEngineAdapter`**: Inject a standalone adapter (like `createClassicIdeLayoutEngine()` for classic peripheral rails) or your own engine. Core UI shells never import SeamGrid at runtime (enforced by automated architecture guardrails), so bundlers tree-shake unused engines completely.

### Built for Real-World App UX
- **Everything is a Panel**: Four panel roles (`app-frame`, `core`, `window`, `standard`) composed from 5 decoupled primitives (`Titlebar`, `Header`, `Subheader`, `Handle`, `Body`).
- **Contextual Tab Stacking Without Breaking Auto-Float**: Drop onto a panel's **Tab Strip** or **Panel Handle** to stack tabs (auto-promoting single panels to tabbed stacks with permanent auto-revert memory when undocked later), while open center space stays clean for auto-floating.
- **Zero-Remount View Lifetime (`PersistentViewHost`)**: WebGL canvases, video players, editors, and iframes stay mounted across dock, float, split, and tab switches with deferred settled-resize notifications.
- **Decoupled Interactive Visualizers**: Visualizers (`SeamBandsVisualizer`, `CompassDockVisualizer`, `FlexSplitVisualizer`, or custom `globalVisualizerRegistry` plugins with `resolvePointerTarget`) are completely decoupled from spatial profiles and layout engines.
- **OS-Adaptive App Shell (`AppFrame`)**: Adapts automatically between Windows/Linux in-window menu bars (5-zone shell) and macOS global menu bars (4-zone shell), with multi-window popout IPC support.

---

## Architecture (3 Strict Tiers)

```
Demos & Domain Panels   (/src/demos/, /src/panels/)       -> Demo apps & domain components
        ▲
Toolkit Extended        (/src/toolkit-extended/)          -> Production chrome, visualizers, AppFrame, CirclePanel, ClassicIDE
        ▲
Toolkit Core            (/src/toolkit/)                   -> Baremetal primitives & headless engine (/src/toolkit/engine/)
```

- **Baremetal Core (`/src/toolkit/`)**: Zero domain knowledge, zero hardcoded panel names, zero imports from Extended or Demos.
- **Headless Engine (`/src/toolkit/engine/`)**: Pure TypeScript geometry, SeamGrid math, rules, profiles, serialization (`SeamWorkspaceDocument v2`), and `ViewLifetimeManager`.
- **Automated Verification**: 7 architectural guardrails (`scripts/verify-architecture.ts`) and 122 engine invariant tests (`scripts/test-engine-invariants.ts`).

---

## Quick Start

**Prerequisites:** Node.js `v18+`

```bash
# 1. Install dependencies
npm install

# 2. Start the interactive workspace studio (http://localhost:3000)
npm run dev

# 3. Run architecture guardrails, 122 engine invariants, and typecheck
npm run lint

# 4. Build for production
npm run build
```

### Live Exploration in the Studio
Once `npm run dev` is running, open **Dev Hub (`Alt + Shift + M`)** to test everything live:
- **Environments**: Switch between all 5 SeamGrid profiles, the standalone **Classic IDE** engine, **Visualizer Overrides** (`Seam Bands`, `Compass`, `Flex Split`, `Edge [EXP]`), **OS Simulator** (`Windows`, `macOS`, `Linux`), and **Demo 3 (EaZY Default)** vs **Demo 1 (Classic IDE)**.
- **Touch Mode**: Toggle 1-click Touch Mode from the floating **Dev Pill** to test Armed Docking and touch slop gating with a mouse.
- **Viz Debug (`Alt + Shift + V` / `F8`)**: Zero-cost opt-in visualizer inspector; press `F8` mid-drag to capture and copy a structured Markdown telemetry snapshot.
- **Quick Shortcuts**: `Ctrl + Alt + R` (Reset layout), `Alt + Shift + P` (Add panels), `Alt + Shift + C` (Spawn Radial Action Dial).

---

## Documentation

Full architectural specifications, docking contracts, and developer guides live in [`/docs`](./docs):
- [Toolkit Architecture](./docs/TOOLKIT_ARCHITECTURE.md)
- [Docking Engine & Spatial Profiles](./docs/DOCKING_ENGINE.md)
- [Panel Anatomy & Tabs](./docs/PANEL_ANATOMY_AND_TABS.md)
- [Panel Variants](./docs/PANEL_VARIANTS.md)
- [Header Styles & Grips](./docs/HEADER_STYLES.md)
- [Demo Architectures](./docs/DEMO_ARCHITECTURES.md)
