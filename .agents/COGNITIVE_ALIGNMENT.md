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
* **Role**: Rapid developer empowerment. Allows any developer to take the AWE layout toolkit and be up and running in a matter of minutes with production-ready UI compositions, chrome, and headers.
* **Contains**:
  * Production header variants: `UnifiedDesktopHeader`, `DecoupledDesktopHeader`, `TabFirstDesktopHeader`.
  * Contextual action menus: `HotspotContextMenu`, `PanelContextMenu`.
  * Shell wrappers: `AppFrame`.
  * Chrome primitives: `CollapseLine`, `ExtendedPanelHandle`.
  * Persistence & touch: `LocalStoragePersistenceAdapter`, `touchFeedback`.
* **Strict Scope Rule**: Extended is strictly UI/UX layout, chrome, and windowing. It MUST NOT contain backend runtimes, app-specific business logic, or extension/plugin loaders. (Plugin systems belong in `/src/demos/plugins/`).
* **🧪 The Labs Subsystem (`/src/toolkit-extended/labs/`)**:
  * Home for developer diagnostics, live system switchers (`system-switcher/`), visual registry managers (`registry-manager/`), touch simulators (`touch-simulator/`), mock creators (`panel-creator/`), and incubators (`experiments/`, `proposals/`).
  * **Strict Isolation Invariant**: Production code in Core and Extended must NEVER import from `labs/`.
  * If Extended incubates a feature not currently part of Core, it MUST reside in `/src/toolkit-extended/labs/experiments/` or `/src/toolkit-extended/labs/proposals/` and be reported in the turn reply.

### 3. Demos Layer (`/src/demos/` & `/src/panels/`)
* **Central Panels (`/src/panels/`)**: Holds the domain-specific panels used by the demo applications.
* **Demos (`/src/demos/`)**: Configure the core engine to render demo workflows (e.g. Classic zoning, EaZY zoning).
* **Application Architecture Showcases**: Host-level features (such as extension managers in `/src/demos/plugins/`) live strictly here.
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
