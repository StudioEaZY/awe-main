# Docs & Architectural Triage Helper

Use this decision matrix on every prompt to classify whether a change is targeting the **Toolkit Engine** or the **Demos Layer**, and ensure documentation stays clean, developer-facing, and general.

---

## 🧭 The 3-Tier Triage Matrix

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. Is the request about core layout math, primitives, or registries?        │
│    └── YES ➔ TIER 1: TOOLKIT CORE (/src/toolkit/)                           │
├─────────────────────────────────────────────────────────────────────────────┤
│ 2. Is the request about reusable UI chrome, context menus, or proposals?   │
│    └── YES ➔ TIER 2: TOOLKIT EXTENDED (/src/toolkit-extended/)               │
├─────────────────────────────────────────────────────────────────────────────┤
│ 3. Is the request about demo layouts, domain panels, mockups, or workflows? │
│    └── YES ➔ TIER 3: DEMOS LAYER (/src/demos/, /src/panels/)                │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🏛️ Tier Breakdown & Rules

### 1. Tier 1: Toolkit Core (`/src/toolkit/`)
* **Scope**: Spatial geometry, window coordinates, drop zone locators, 5 panel primitives (`PanelTitlebar`, `PanelHeader`, `PanelSubheader`, `PanelHandle`, `PanelBody`), `PanelWrapper`, `WorkspaceLayout`, `EventBus`, `AweStore`, and Baremetal Registries (`PanelRegistry`, `CommandRegistry`, `GripRegistry`, `HeaderRegistry`, `LayoutRegistry`).
* **Rule**: Absolute zero domain bloat. No hardcoded panel names (`'toolbar'`, `'quick-actions'`), no app-specific business logic, no hardcoded localStorage keys.
* **Docs Action**: Update Core Architecture guides in `/docs/` and `src/dev/docs/docData.ts`. Explain primitives as decoupled standalone building blocks that can be rendered individually or orchestrated via `PanelWrapper`.

### 2. Tier 2: Toolkit Extended (`/src/toolkit-extended/`)
* **Scope**: Reusable productivity wrappers, `AppFrame`, `LayoutBar`, `PanelContextMenu`, `HotspotContextMenu`, `defaultCommands`, `iconRegistry`, and incubated feature proposals in `/src/toolkit-extended/proposals/`.
* **Rule**: Must be domain-agnostic and fully configurable via props. Any new experimental capability must be placed in a dedicated proposal folder and reported to the user.
* **Docs Action**: Document as optional, battery-included developer tools. Show how developers can adopt or replace them with custom implementations.

### 3. Tier 3: Demos Layer (`/src/demos/` & `/src/panels/`)
* **Scope**: Concrete demo applications (`demo1-classic`, `demo2-refined`, `demo3-eazy`), preset layout descriptors (`preset-eazy-v5`), domain panels (`/src/panels/`), and demo-specific workflows.
* **Rule**: Exploratory iteration playground. This is where tactile desktop behaviors (drop sensitivities, compass cues, layout presets) are crafted before being extracted to Core or Extended.
* **Docs Action**: Document purely as *"Reference Implementations"* or *"Workflow Examples"*. **NEVER** present demo-specific choices (e.g. Photoshop-style toolbars, specific preset IDs, or demo color schemes) as rigid engine constraints.

---

## 📝 Documentation Safeguards ("Baremetal Is Always Decoupled")

When updating developer documentation (`/docs/` and `src/dev/docs/docData.ts`):

1. **Automated Registry Documentation Pipeline**:
   - Never manually document commands, grips, headers, panels, or zoning engines by hand.
   - Run `npm run docs:generate` (`scripts/generate-registry-docs.ts`) to programmatically extract and sync `globalCommandRegistry` (`DEFAULT_AWE_COMMANDS`), `globalGripRegistry`, `globalHeaderRegistry`, `globalPanelRegistry`, and `globalZoningRegistry` directly into `/docs/REGISTRY_CATALOG.md` and `/src/dev/docs/docData.ts`.
2. **Distinguish Engine Invariant vs. Demo Choice**:
   - *Engine Invariant*: The 5-primitive hierarchy (`Titlebar` -> `Header/Tabs` -> `Subheader` -> `Body`), inward docking on Core bodies, and spatial event contracts.
   - *Demo Choice*: Showing only `x` on standard panels in Demo 3, using `preset-eazy-v5` as default layout, or styling grips with specific CSS classes.
3. **Explicitly Remind Developers of Flexibility**:
   - Highlight that developers can use just 1, any combination, or all 5 primitives.
   - Note that `PanelWrapper` is an optional reference pipeline, and headless custom compositions are first-class citizens.
4. **No Slop, Lean Technical Prose**:
   - Adhere strictly to `tools/unslop` standards: clear code examples, exact prop tables, zero performative intros, and scannable technical summaries.
