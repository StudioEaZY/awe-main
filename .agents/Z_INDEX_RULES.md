# 📐 Z-Index Architecture & Layering Specification

The Adaptive Workspace Engine bridges desktop multi-window windowing inside the DOM. To avoid visual glitches, clipped dropdowns, or windows rendering behind docking zones, every component strictly follows a 10-tier z-index scale.

---

## 🏛️ The 10-Tier Z-Index Scale

| Tier | Range | Tailwind / CSS Class | Context & Purpose | Examples |
|---|---|---|---|---|
| **0: Canvas Base** | `0 - 9` | `z-0` to `z-[9]` | Workspace background, canvas grids, empty canvas place cards | App frame root canvas, grid dots |
| **1: Docked Panels** | `10 - 99` | `z-[10]` to `z-[99]` | Static docked standard panels, split gutters, tabs | Left/Right/Bottom panels, splitter bars |
| **2: Inward Drop Targets** | `100 - 199` | `z-[100]` to `z-[199]` | Inward docking drop zones on panel borders and bodies | Inward drop zone overlays (`spatial-drop-zone`) |
| **3: In-Panel Popovers** | `200 - 299` | `z-[200]` to `z-[299]` | Panel-local dropdowns, contextual action menus | Select dropdowns, panel action menus |
| **4: Inactive Floating Windows** | `500 - 599` | `z-[500]` to `z-[599]` | Unfocused floating window viewports | Background floating tool windows |
| **5: Active Floating Window** | `600 - 699` | `z-[600]` to `z-[699]` | Focused floating window viewport (dynamically elevated) | Currently dragged or focused window |
| **6: Drag & Compass Overlays** | `800 - 899` | `z-[800]` to `z-[899]` | Live ghost window preview, directional compass cues | Docking preview highlight, ghost cards |
| **7: Global System Menu Bar** | `1000 - 1099` | `z-[1000]` to `z-[1099]` | Top-of-screen permanent system menu bar and its dropdown menus | `GlobalMenuBar` (`z-[1000]`), Menu Popovers (`z-[1050]`) |
| **8: Global Modals & Dialogs** | `9000 - 9998` | `z-[9000]` to `z-[9998]` | Modal backdrops, Dev Hub, Plugin Manager, Registry Manager | `DevHubModal`, `PanelCreatorModal` |
| **9: Critical Diagnostics** | `9999+` | `z-[9999]` | Touch Hold Ring, Touch Simulator, Toast Notifications | `RadialHoldIndicator`, `TouchSimulatorOverlay` |

---

## 🛑 Critical Stacking Context Invariants

1. **No Arbitrary Numbers**: Never use random high values like `z-[999999]` or `z-[12345]`. Map every layer into its exact functional tier.
2. **Decoupled System Menus Must Float Above Workspace**: The top-of-screen `GlobalMenuBar` lives at `z-[1000]` and its popover dropdown menus at `z-[1050]` so they remain unclipped across all docked and floating window viewports.
3. **Workspace Stacking Context**: The `<main>` workspace viewport must be explicitly positioned (`relative z-0`) so children never bleed above system-level modals or menu overlays.
4. **Dynamic Focus Normalization**: Floating window z-indices increment within the `600 - 699` range. When z-index approaches `700`, the spatial tracker re-normalizes the stack.
