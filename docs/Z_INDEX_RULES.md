# Architecture: Z-Index Hierarchy & Layering Standards

To maintain predictable visual stacking across the Adaptive Workspace Engine, all z-index properties strictly adhere to a 10-tier range scale.

---

## The 10-Tier Z-Index Scale

| Tier | Range | Tailwind / CSS Class | Context & Purpose | Description & Examples |
|---|---|---|---|---|
| **0: Canvas Base** | `0 - 9` | `z-0` to `z-[9]` | Base App Background | Workspace canvas background, persistent root grids, particle effects. |
| **1: Docked Panels** | `10 - 99` | `z-[10]` to `z-[99]` | Docked Layout Panels & Gutters | All static / docked standard or core panels and splitters. Docked panels always remain behind floating viewports. |
| **2: Inward Drop Targets** | `100 - 199` | `z-[100]` to `z-[199]` | Inward Drop Hotspots | Inward drop zone overlays on core bodies (`spatial-drop-zone`). |
| **3: In-Panel Popovers** | `200 - 299` | `z-[200]` to `z-[299]` | Inline Popups & Dropdowns | In-panel context menus, local tooltips, custom comboboxes that should not escape the window. |
| **4: Inactive Floating Windows** | `500 - 599` | `z-[500]` to `z-[599]` | Unfocused Floating Viewports | Floating window panels that are currently out of focus. |
| **5: Active Floating Window** | `600 - 699` | `z-[600]` to `z-[699]` | Focused Floating Viewport | The currently active/focused floating window. Increments locally based on interaction. |
| **6: Drag & Compass Overlays** | `800 - 899` | `z-[800]` to `z-[899]` | Drag & Drop HUD / Compass | Ghost panels being dragged, docking drop-zone highlights, spatial compass indicators. |
| **7: Global System Menu Bar** | `1000 - 1099` | `z-[1000]` to `z-[1099]` | System Menu Bar & Menus | Top-of-screen system menu bar (`z-[1000]`) and its active dropdown menus (`z-[1050]`). |
| **8: Global Modals & Popouts** | `9000 - 9998` | `z-[9000]` to `z-[9998]` | Global Dialogs & Suites | Global settings modals, Dev Hub, "Create Panel" overlays, screen-blocking alerts. |
| **9: Critical Diagnostics** | `9999+` | `z-[9999]` | System Critical Diagnostics | Touch hold indicators, virtual cursor simulators, toast notifications, error boundaries. |

---

## Architectural Invariants & Stacking Contexts

### 1. No Arbitrary Numbers
Never use arbitrary numbers (e.g. `z-50`, `z-[99999]`, `z-[12345]`). Always map visual layers to their designated tier.

### 2. Global Menu Bar Layering
The `GlobalMenuBar` renders at `relative z-[1000]` and its menu popovers at `absolute z-[1050]`. This guarantees menus float above all docked panels (`z-[10]`), inward drop hotspots (`z-[100]`), and floating windows (`z-[600]`).

### 3. Floating Window Z-Index Tracking
The workspace store and spatial tracker keep a running integer that increments the active floating window's `zIndex` starting at `600`. When z-indices approach `699`, the spatial tracker normalizes the stack back to `600` while preserving relative order.

### 4. Isolating Parent Stacking Contexts
Root application shells (`AppFrame`, `WorkspaceLayout`) and `<main>` containers must be structured with explicit relative positioning (`relative z-0`) so child elements do not unintentionally escape into global viewport layers.
