# Implementation Plan: Production Extended Kit & Developer Labs Re-Architecture

## 1. Executive Summary & Architectural Separation

This plan implements the clean, industry-standard distinction between **Production Component Options** (shippable, pure, zero-side-effect components in `@/toolkit-extended`) and the **Developer Playground & Diagnostics** (interactive gadgets, live switchers, dummy generators in `@/toolkit-extended/labs`).

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ DOMAIN               │ PRODUCTION EXTENDED (@/toolkit-extended) │ LABS (@/toolkit-extended/labs)│
├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────┤
│ 1. Headers & Styles  │ • DecoupledDesktopHeader (Default)       │ • SystemSwitcher (UI toggle) │
│                      │ • StandardDesktopHeader (Unified)        │ • SystemRegistry (Alt+1/2/3) │
│                      │ • CompactUnifiedHeader                   │ • SystemHeaderRouter         │
│                      │ • TabFirstDesktopHeader                  │                              │
│                      │ • HeaderRegistry (variant catalog)       │                              │
├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────┤
│ 2. Diagnostics &     │ • ContextMenuRegistry                    │ • RegistryManagerPanel       │
│    Registry          │ • ActionTargetRegistry                   │   (Shift+F12 visual studio)  │
│                      │ • ZoningRegistry                         │ • RegistryLookSwitcher       │
│                      │                                          │ • Classic/Grid/Studio Views  │
├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────┤
│ 3. Panel Creation &  │ (None — apps create real domain panels)  │ • PanelCreatorModal          │
│    Mockups           │                                          │   (Alt+Shift+P dummy panel)  │
│                      │                                          │ • LayoutBar (legacy sandbox) │
├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────┤
│ 4. Plugins Engine    │ • PluginManager.ts (Headless runtime)    │ • PluginManagerModal.tsx     │
│                      │ • PluginTypes.ts                         │   (Shift+F10 extension store)│
├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────┤
│ 5. Touch & Circle    │ • CirclePanel & RadialDialCollapse       │ • TouchSimulatorOverlay      │
│                      │ • TouchModeContext & hold gestures       │   (mouse emulator)           │
│                      │ • TouchSafeCloseButton                   │ • touch-mode/examples/       │
├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────┤
│ 6. Platform Chrome   │ • PlatformWindowControls (Win/Mac)       │ (Platform simulator live     │
│                      │ • GlobalMenuBar (native menu bar)        │  frame stays in /src/dev/)   │
│                      │ • accentResolver (OS accent colors)      │                              │
├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────┤
│ 7. Proposals &       │ (None — must graduate first)             │ • experiments/               │
│    Incubation        │                                          │   (ExperimentalZoningLab)    │
│                      │                                          │ • proposals/                 │
│                      │                                          │   (tab-stacking, plugins)    │
├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────┤
│ 8. Commands          │ DEFAULT_PRODUCTION_COMMANDS:             │ DEFAULT_LAB_COMMANDS:        │
│                      │ • close, minimize, maximize              │ • Alt+1, Alt+2, Alt+3        │
│                      │ • float, dock, popout                    │ • Alt+Shift+M (Dev Hub)      │
│                      │ • layout.reset                           │ • Shift+F12 (Registry)       │
│                      │                                          │ • Alt+Shift+P (Panel Creator)│
│                      │                                          │ • Shift+F10 (Plugin Manager) │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Detailed Workstreams

### Workstream 1: Production Headers Suite (`/src/toolkit-extended/headers/`)
- **`DecoupledDesktopHeader.tsx`**: Pure decoupled header component implementing the 4-tier structural model (`Titlebar` for host OS drag and window controls + `Header` for tab stacking + `Subheader` for action bar + `PanelHandle` for inward docking trigger). Set as default in `HeaderRegistry` (`id: 'decoupled'`).
- **`StandardDesktopHeader.tsx` & `CompactUnifiedHeader.tsx`**: Pure unified single-row desktop headers with headroom-aware title truncation and dynamic window controls.
- **`TabFirstDesktopHeader.tsx`**: Pure tab-first browser-style header where the tab strip acts as the primary header.
- **`HeaderRegistry.ts`**: Pre-registers all 3 production variants with `'decoupled'` as default. Exposes dual-channel export (both string ID preset lookup and direct named component imports).

### Workstream 2: Headless Plugins Runtime (`/src/toolkit-extended/plugins/`)
- **`PluginManager.ts` & `PluginTypes.ts`**: Headless plugin lifecycle management, registering/unregistering manifests against `globalCommandRegistry` and `globalPanelRegistry`.
- Zero UI dependencies or modal references in the production bundle.

### Workstream 3: Touch & Platform Chrome in Production
- **`touch-mode/`**: `CirclePanel`, `RadialDialCollapse`, `TouchModeContext`, `TouchSafeCloseButton`.
- **`platform/`**: `PlatformWindowControls`, `GlobalMenuBar`, `accentResolver`.

### Workstream 4: Labs Suite Re-Architecture (`/src/toolkit-extended/labs/`)
- Relocate and organize all interactive developer sandbox tools:
  - **`systems/`**: `SystemSwitcher` widget, `SystemRegistry` (localStorage-backed live switcher), `SystemHeaderRouter`.
  - **`registry-manager/`**: `RegistryManagerPanel`, `RegistryLookSwitcher`, `ClassicLookView`, `GridCustomizeLookView`, `StudioLookView`.
  - **`panel-creator/`**: `PanelCreatorModal` for mockup generation.
  - **`plugins/`**: `PluginManagerModal.tsx` for visual inspection of installed plugins.
  - **`touch-mode/`**: `TouchSimulatorOverlay.tsx` (mouse emulator).
  - **`experiments/`**: `ExperimentalZoningLab.tsx`.
  - **`proposals/`**: Experimental prototypes.
  - **`labCommands.ts`**: `DEFAULT_LAB_COMMANDS` and `registerLabCommands()`.

### Workstream 5: AppFrame & Demos Integration
- Update `AppFrame.tsx`: Defaults to `headerVariant="decoupled"` (`DecoupledDesktopHeader`), showcasing the full decoupled anatomy.
- Update `src/demos/demo3-eazy/`: Configures production header default and mounts lab commands when in development.
- Clean root barrel `src/toolkit-extended/index.ts` to export production items and `labs` namespace.

### Workstream 6: Verification & Guardrails
- Update `scripts/verify-architecture.ts` Check 5 to verify `/src/toolkit/` and production `/src/toolkit-extended/` never import from `/src/toolkit-extended/labs/`.
- Run `scripts/test-engine-invariants.ts` (all 95 invariant tests across 18 suites).
- Run `python3 tools/unslop/scripts/banned_phrase_scan.py` to ensure unslop compliance.
- Run `lint_applet` and `compile_applet`.

---

## 3. User Review & Approval

Please review the plan above. Upon your approval, we will proceed with the implementation steps in strict accordance with this specification.
