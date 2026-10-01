# Cognitive Alignment & Architectural Boundaries

## 🏛️ The Three-Tier Separation (Rigid Hierarchy)

The dependency levels are strictly directional and never change:

```
┌──────────────────────────────────────────────┐
│  Demos Layer (/src/demos/, /src/panels/)     │  Can import from BOTH Core & Extended
└──────────────────────▲───────────────────────┘
                       │
┌──────────────────────┴───────────────────────┐
│  Toolkit Extended (/src/toolkit-extended/)   │  Can import from Core; NEVER from Demos
└──────────────────────▲───────────────────────┘
                       │
┌──────────────────────┴───────────────────────┐
│  Toolkit Core (/src/toolkit/) - Baremetal    │  Can NEVER import from Extended or Demos
└──────────────────────────────────────────────┘
```

### 1. Toolkit Core (`/src/toolkit/`) = Baremetal
* **Role**: Pure layout, spatial geometry, and windowing primitives.
* **Contains**:
  * Primitive components: `PanelTitlebar`, `PanelHeader`, `PanelHandle`, `PanelBody`, `PanelWrapper`, `PanelNestedContainer`.
  * Spatial tracking: `SpatialTracker`, `DropZoneOverlay`.
  * Windowing & layouts: `FloatingWindow`, `WorkspaceLayout`, zoning engines (`EaZYZoning`, `ClassicZoning`, `CustomZoning`, `TabbedZoning`).
  * State & Event primitives: `WorkspaceContext`, `EventBus`, `AweStore`, `types.ts`.
* **Strict Rule**: ZERO demo-specific bloat, ZERO hardcoded panel names (e.g. `'toolbar'`, `'quick-actions'`), ZERO hardcoded presets or localStorage keys, and ZERO opinionated menu bars.

### 2. Toolkit Extended (`/src/toolkit-extended/`)
* **Role**: Rapid developer empowerment. Allows any developer to take the AWE toolkit and be up and running in a matter of minutes with ready-to-use compositions.
* **Contains**:
  * Reference header compositions: `ExtendedRichHeader`.
  * Contextual action menus: `HotspotContextMenu`.
  * Shell wrappers: `AppFrame`.
  * Control bars & tools: `LayoutBar`, `PanelCreatorModal`.
* **Strict Rule**: Extended MUST NOT contain opinionated hardcoding (e.g., hardcoded panel IDs or domain coupling). All components must accept configurable props and options.
* **🧪 Extension Incubation Rule**:
  * If Extended needs to develop a feature that is not currently part of Core, it requires verification.
  * It MUST be separated into its own designated folder inside Extended (e.g. `/src/toolkit-extended/experiments/` or `/src/toolkit-extended/proposals/`).
  * The agent MUST explicitly report it back in the conversation reply when done.
  * This allows the user to review the incubated feature, evaluate whether it should be kept, discarded, or graduated directly into Core.

### 3. Demos Layer (`/src/demos/` & `/src/panels/`)
* **Central Panels (`/src/panels/`)**: Holds the domain-specific panels (e.g. 15 studio panels + 2 floating panels) used by the demo applications.
* **Demos (`/src/demos/`)**: Configure the core engine to render demo workflows (e.g. Classic zoning, EaZY zoning).
* **Rule**: All domain logic, mockup content, and preset layouts live here.

---

## 🤖 Agent Autonomy & Pushback Rules
1. **Decide the Layer First**: Whenever you touch or add code, explicitly verify whether it belongs in Core, Extended, or Panels/Demos.
2. **Push Back on Core Bloat**: Reject putting specialized buttons, hardcoded strings, or bespoke menus into `/src/toolkit/`.
3. **Call Out Inconsistencies**: If a requested feature belongs in a different tier (or needs incubation), flag it directly to the user.

---

## ⚡ Zig Ideology
* **Explicit Over Clever**: Prefer direct, transparent code without hidden magic, invisible abstractions, or surprise control flows.
* **Build Explicit Error States**: Gracefully render unregistered panel fallbacks.
* **No Uncontextual Magic Numbers**: Avoid arbitrary pixel offsets without clear geometric reasoning.
