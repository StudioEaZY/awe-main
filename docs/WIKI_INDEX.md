# Adaptive Workspace Engine: Wiki Index

Welcome to the Adaptive Workspace Engine developer documentation. Here you are provided with architectural guides and reference specifications meant for advanced layout orchestration and simulation.

## Core Architectures
- [**Lean Core Architecture (`@awe/core`, `@awe/dom`, `@awe/react`, `@awe/svelte`)**](./LEAN_ENGINE_ARCHITECTURE.md) — Pure TS core, Light-DOM container engine, `--awe-*` CSS tokens, `createTauriHostBridge`, `PopoutHost`, opt-out interleaved history, and headless circular shapes.
- [**Demo 3 Modernization Roadmap**](./DEMO3_MODERNIZATION_ROADMAP.md) — Incremental 4-phase checklist to migrate `Demo3App.tsx` off legacy `<WorkspaceLayout>` and `shared-kit` Tailwind wrappers onto `<AweWorkspace>`.
- [**AWE v2 Architecture, Sizing Laws & Customization**](./V2_ARCHITECTURE_AND_CUSTOMIZATION.md) — 3-layer zero-cost opt-out model, `definePanel()`, role-accurate docked sizing, DPI scaling, tiered icons, `awe-modules/`, arbitrary splines, deep collapse, and Extended undo/redo.
- [**Overreach & Scope Tracker**](./OVERREACH_TRACKER.md) — Logged temporary overreach items and graduation gates keeping Baremetal Core clean.
- [**Panel Anatomy, Primitives & Tab Strip**](./PANEL_ANATOMY_AND_TABS.md) — 5 decoupled building blocks, Header/Tab reservation, PanelTabStrip, and GripRegistry.
- [**Component Injection & Slot Model**](./COMPONENT_INJECTION.md) — 3 content pathways, priority cascade, and direct JSX nesting.
- [**The Docking Engine**](./DOCKING_ENGINE.md) — D&D mechanics, coordinate mapping, and drop zone behavior.
- [**The Resizing System**](./RESIZE_SYSTEM.md) — Column boundaries, cross-axis constraints, overlay injection.
- [**Floating Windows**](./FLOATING_WINDOWS.md) — Standalone z-index tracked viewport rendering with unconstrained movement.
- [**Panel Registry**](./PANEL_REGISTRY.md) — Global React registry pattern for decoupling structural viewports from payload logic.
- [**Layout Persistence**](./PERSIST_LAYOUTS.md) — Serialization formats to allow localStorage persistence/restoration of window layouts.
- [**Toolkit Architecture Requirements**](./TOOLKIT_ARCHITECTURE.md) — Event Buses, zero-jank policies, modularity requirements.
- [**Collapse Behaviors**](./COLLAPSE_BEHAVIOR.md) — Panel collapsing behaviors (header-only, icon-only, hidden, custom).
- [**Ubiquitous Language & Commands**](./UBIQUITOUS_LANGUAGE.md) — Domain terminology, concepts, and toolkit commands reference.
- [**Demo Architectures**](./DEMO_ARCHITECTURES.md) — Orchestrator decoupling and multi-demo layout configuration.
- [**Header Styles & Hierarchy**](./HEADER_STYLES.md) — Core panel header philosophy and variants.
- [**Panel Variants**](./PANEL_VARIANTS.md) — Core, Standard, and Window panel design structures.
- [**Standard Panel Orientation & Locking**](./STANDARD_PANEL_ORIENTATION.md) — Body content independence, Zig-style dynamic orientation handshake, and lockOrientation command.
- [**Refined Docking**](./REFINED_DOCKING.md) — Nested panel hierarchies and application panels.
- [**Universal Registry Manager & Layout Separators**](./REGISTRY_MANAGER_AND_SEPARATORS.md) — Universal separator primitives, 3 switchable Registry Manager looks, and detailed panel toggles.
- [**Keybinding & Shortcut Policies**](./KEYBINDING_AND_SHORTCUT_POLICIES.md) — Standard 1:1 flat mapping vs. Scoped multi-binding strategy, 4-tier resolution pipeline, tool cycling, and <3 min setup.
- [**Pointer Events & Android Touch Slop**](./POINTER_AND_TOUCH_SLOP.md) — Multi-device pointers (mouse, touch, pen), Android touch slop thresholds, tap vs drag disambiguation.
- [**Cross-Pointer Dock Cancellation**](./DOCK_CANCELLATION.md) — Unified dock-drag cancellation (Escape, Right-click, Self-drop, Multi-touch) with first-class custom trigger extensibility.
- [**Cross-Window IPC & Tauri v2 Architecture**](./CROSS_WINDOW_IPC_AND_TAURI.md) — Multi-window transport abstraction, BroadcastChannel vs Tauri v2 event adapters, and coordinate synchronization.
- [**App-Frame & Platform Architecture**](./APP_FRAME_AND_PLATFORMS.md) — 5-primitive anatomy, decoupled global menu bar (macOS), adaptive window controls, and Dev Hub simulator.
- [**Z-Index Rules**](./Z_INDEX_RULES.md) — Predictable visual stacking rules and range tiers.

> **Important**: This layout system actively bridges traditional React boundaries by simulating OS-level multi-window mechanics inside a DOM environment. Adhere strictly to the specs linked above when modifying or scaling.
