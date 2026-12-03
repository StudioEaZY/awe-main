# AI Coding Agent Instructions & Context Preservation Rules

This file is automatically loaded by the AI system. It serves as your primary context repository, layout bible, and quality checklist when maintaining, refining, and scaling the **Adaptive Workspace Engine (AWE)**.

---

## 🌟 THE SINGLE SOURCE OF TRUTH: EVERYTHING IS A PANEL

Every docking system ever made can be replicated to ~90% completeness with minimal effort because every element in AWE is built on this one simple truth: **Everything is a Panel**.

### The 4 Panel Roles
1. **App Shell (`app-frame`)**: Rigid root shell; host OS/Tauri window drag (`data-tauri-drag-region`); hosts child panels; cannot undock or close.
2. **Standard Panel (`standard`)**: Action & secondary panels; customizable header & window controls; stacks into tabs on drop.
3. **Group Window Panel (`window`)**: Explicit or programmatic grouping container; orchestrates multiple child panels as 1 with a group handle.
4. **Core Panel (`core`)**: Static orientation, **forced to fill/stretch**, and **allows inward docking!** Inward drop zones active on Body by default.

### Latent Tab / Stack Capability
* **Every panel is by design a tabbed panel—just not initialized.**
* Dropping onto a panel creates a tab stack (`Stack`, not `Group`). You can choose whether that stack remains tabs or promotes to a `Group Window Panel`.

### What Makes Up a Panel (The 5 Primitives)
In the baremetal engine (`/src/toolkit/`), every panel is strictly composed of 5 decoupled building blocks arranged in a strict top-down hierarchy:
* **Default Order**: `Titlebar` -> `Header` -> `Subheader` -> `Body`.
* **Universal Hierarchy**: **Header ALWAYS goes before Subheader even in windows**.
1. **`PanelTitlebar`**: Houses all control-buttons and window drag by default (can be replaced by Header).
2. **`PanelHeader`**: **Reserved for tabs**; lives below Titlebar and ALWAYS above Subheader. Usually hidden/inactive by default, but all panels support converting to tabs. When stacked, headers form the tab strip.
3. **`PanelSubheader`**: Usually houses secondary menus, toolbars, handles, and core strips; sits between header and body.
4. **`PanelHandle`**: Docking trigger hotspot (allows docking but **NOT undocking** by default). Visual textures resolved from `GripRegistry`.
5. **`PanelBody`**: Blank box by default. **For Core only**: Inward docking zones (`top`, `bottom`, `left`, `right`, `center`) active by default.

---

## 🏛️ THE 3 RIGID ARCHITECTURAL TIERS (NEVER CHANGE)

The dependency levels are strictly directional:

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

1. **Toolkit Core (`/src/toolkit/`) = Baremetal**:
   * Pure layout, spatial geometry, and windowing primitives.
   * **Absolute Zero-Bloat Rule**: No domain coupling, no demo presets, no hardcoded panel names (`'toolbar'`, `'quick-actions'`), no hardcoded localStorage keys, and no template strings.
   * Never imports from Extended or Demos.

2. **Toolkit Extended (`/src/toolkit-extended/`)**:
   * Designed for developers to take the AWE toolkit and be up and running in a matter of minutes with production-ready UI compositions, chrome, and headers.
   * **Scope Boundary**: Pure UI/UX layout, windowing, chrome, handles, context menus, and persistence. Must NOT contain backend runtimes, app-specific business logic, or application plugin loaders.
   * **The Labs Subsystem (`/src/toolkit-extended/labs/`)**:
     * Dedicated home for developer diagnostics, live system switchers, test overlays, and incubator proposals (`experiments/`, `proposals/`, `system-switcher/`, `registry-manager/`, `touch-simulator/`).
     * **Strict Labs Isolation Rule (Check 5)**: Production components in Core and Extended must NEVER import from `labs/`. Labs tools are strictly opt-in for testing, evaluations, and dev hubs.
   * **Extension Incubation Rule**: If Extended needs to develop a layout feature not currently part of Core, it requires verification, MUST be separated into its designated folder inside Labs (`/src/toolkit-extended/labs/experiments/` or `/src/toolkit-extended/labs/proposals/`), and reported back in the agent's turn reply when done. This allows the user to review, discard, or graduate it to Core.

3. **Demos Layer (`/src/demos/` & `/src/panels/`)**:
   * Where developers implement real-world apps directly using Baremetal Core or Toolkit Extended.
   * Hosts demo layouts, domain panels, custom workflows, and demo-level application architectures (such as plugin managers in `/src/demos/plugins/`).

---

## 📐 REFERENCE ARCHITECTURE BLUEPRINT (`/awe_Draft0/`)

The directory `/awe_Draft0/` is an immutable, **Reference-Only Architectural Blueprint**.
* **Do Not Edit / Do Not Import**: Active application code (`/src/`) must never import from `/awe_Draft0/`. It is ignored by production builds and linters.

Never Modify `/awe_Draft0/`
Never Import from `/awe_Draft0/`
`/awe_Draft0/` is read Only with very useful techinques we can learn from

---

## 🎯 ACTIVE FOCAL DEMO: EAZY ZONING AS ENGINE DEFAULT

**EaZY Zoning (`Demo 3: demo3-eazy`) is the official default layout and the primary focus under active refinement.**
* **Current Status of Other Demos**: Demo 1 (Classic IDE), Demo 2 (Refined UI), and Demo 4 (Test Lab) are preserved but can be considered legacy / secondary / pending porting. They do not block or constrain EaZY Zoning iterations.
* **Why Zoning Differs Across Demos**:
  * **Classic IDE (`demo1`)**: Rigid 4-zone peripheral layout (`left`, `right`, `bottom`, `center`) with static column structures.
  * **Refined UI (`demo2`)**: Free-floating spatial canvas with unconstrained floating palettes.
  * **EaZY Zoning (`demo3`)**: Hierarchical, addressable node-based layout. Panels dock inward into the Core body, splits maintain proportional weights, and the rigid `app-frame` forms the native application shell.

---

## 🔄 THE REFINEMENT WORKFLOW: CRAFT -> EXTRACT -> RINSE & REPEAT

To maintain architectural purity without slowing down UI polish, all development follows this 3-step cycle:

1. **Step 1: Craft in Demo (`/src/demos/demo3-eazy/`)**:
   * The developer and agent iterate directly on the active EaZY Zoning demo to achieve tactile desktop perfection: drop sensitivities, compass cues, gutter handles, and tab interactions.
2. **Step 2: Extract & Harden into Core / Extended**:
   * Once perfected, missing or refined layout primitives are systematically factored out of the demo:
     * **Layout & Geometry Math** -> extracted to Baremetal Core (`/src/toolkit/`).
     * **Reusable UI & Window Chrome** -> extracted to Toolkit Extended (`/src/toolkit-extended/`).
     * **Domain Components** -> kept in `/src/panels/`.
   * Invariant scripts (`scripts/test-engine-invariants.ts`, `scripts/verify-architecture.ts`) are executed to guarantee zero-coupling and architectural compliance.
3. **Step 3: Rinse and Repeat**:
   * With the engine fortified, the next layout capability is crafted in the demo and graduated back into the core toolkit.

---

## 🧭 MODULAR SPECIFICATION MODULES (`/.agents/`)

For in-depth architectural specifications and rules, refer to the focused modules below:

* **🧩 Panel Specification Deep Dive**: [`/.agents/PANEL_SPECIFICATION.md`](./.agents/PANEL_SPECIFICATION.md)
  Full breakdown of the 4 panel roles, 4 primitives, latent tabs, and inward docking mechanics.
* **🏛️ Cognitive Alignment & Boundaries**: [`/.agents/COGNITIVE_ALIGNMENT.md`](./.agents/COGNITIVE_ALIGNMENT.md)
  Three-tier rules, extension incubation workflows, and zero-coupling enforcement.
* **🛑 Structural Constraints & AppFrame**: [`/.agents/STRUCTURAL_CONSTRAINTS.md`](./.agents/STRUCTURAL_CONSTRAINTS.md)
  Rigid outer shell rules, inner DOM drag rules (never pass empty arrow functions), and EaZY Zoning.
* **📐 Architecture Index**: [`/.agents/ARCHITECTURE_INDEX.md`](./.agents/ARCHITECTURE_INDEX.md)
  Index of developer guides in `/docs/` (docking, resizing, floating viewports, persistence).
* **📐 Z-Index Architecture & Layering Scale**: [`/.agents/Z_INDEX_RULES.md`](./.agents/Z_INDEX_RULES.md)
  10-tier z-index scale, stacking context invariants, and modal/menu layering rules.
* **🧭 Docs & Architectural Triage Helper**: [`/.agents/DOCS_TRIAGE_HELPER.md`](./.agents/DOCS_TRIAGE_HELPER.md)
  3-tier triage matrix determining Toolkit Core vs Toolkit Extended vs Demos scope on every prompt.
* **🎨 Design & Verification Workflow**: [`/.agents/DESIGN_AND_VERIFICATION.md`](./.agents/DESIGN_AND_VERIFICATION.md)
  Desktop look & feel ceiling, cursor indicators, color palettes, and `lint_applet` / `compile_applet` verification.

---

## ✍️ UNSLOP WRITING & DOCUMENTATION STANDARDS (`tools/unslop`)

All agent responses, user explanations, and developer documentation must follow the **Unslop** contract (`tools/unslop/`):

1. **Mandatory Documentation Update Rule (Post-Prompt Contract)**:
   * **Always Documented**: Developer-facing documentation is a first-class living contract that must match the codebase line-for-line.
   * **Prompt Scope Triage**: Before writing documentation, apply the 3-Tier Triage Matrix (`/.agents/DOCS_TRIAGE_HELPER.md`). Distinguish engine invariants (`/src/toolkit/`) from optional developer extensions (`/src/toolkit-extended/`) and reference demo choices (`/src/demos/`). Never document demo-specific choices as immutable engine invariants.
   * After **every prompt** or change where any engine invariant, panel primitive, slot injection model, spatial zoning, layout store, demo environment, or developer workflow is modified, added, or refactored, you MUST immediately update the corresponding developer-facing documentation in `/docs/` and `/src/dev/docs/docData.ts`.
   * Developer-facing documentation must be updated after every prompt if need be so that documentation and implementation never desynchronize.
   * If a new layout mode, slot pattern, or demo environment is introduced, write or update the relevant guide in `/docs/` and index it in both `/docs/WIKI_INDEX.md` and `/src/dev/docs/docData.ts`.

2. **Developer-Facing, Not Development-Facing**:
   * Documentation is written for the developer consuming and integrating the AWE engine.
   * Do not write meta intros ("In this document, we will explore...", "Here's the thing:", "Let that sink in").
   * Keep explanations lean, concrete, practical, and understandable. Show code, contracts, boundaries, and trade-offs directly.

3. **Crisp Voice & Zero AI Slop**:
   * Avoid generic filler, performative enthusiasm ("delve into", "testament to", "game-changer", "dive deep"), robotic summaries, and artificial rhetorical questions.
   * State what works, where it lives, what arguments it takes, and what fails if invariants are broken.

4. **Automated De-Slop Scanner**:
   * Automated verification runs `python3 tools/unslop/scripts/banned_phrase_scan.py` on documentation and context files to guarantee clean, human prose.

---

## ⚡ FAST RULES FOR CODING AGENTS
1. **Always Assume Existing Toolkit / Extended Capabilities**: Always assume Toolkit (`/src/toolkit/`) and/or Toolkit Extended (`/src/toolkit-extended/`) already provides the layout primitive, hook, or windowing feature. If not, inspect the Demos layer (`/src/demos/`) before ever writing new or redundant features. Never reinvent or duplicate existing engine primitives.
2. **Command Registry 2.0 (Modern Operator Pattern)**: Every layout mutation, docking operation, tab action, and system toggle MUST be exposed as a first-class command in `globalCommandRegistry` (`DEFAULT_AWE_COMMANDS`) using **canonical dot-notation string IDs** (e.g., `awe.panel.float`, `awe.layout.reset`). Never use runtime numeric hashing or linear probing; numeric IDs are strictly opt-in adapters for C++/Rust/Wasm interop. Commands must define:
   * **Static Metadata**: Canonical dot-notation `id`, `name`, `aliases`, `icon`, `shortcut`, and `plugin`.
   * **Context Validators**: `canExecute(ctx)` (controls disabled / grayed-out state) and `isVisible(ctx)` (controls visibility in menus).
   * **Decoupled Handler**: `handler(ctx, args)` pure logic receiving active context (`activePanelId`, `focusedPanelId`, `store`) with zero React closure coupling.
   * **Lifecycle Invariant**: Static commands (`source: 'developer' | 'system'`) are NEVER unregistered on unmount in `useCommand`. When context is omitted by global hotkeys or buttons, the registry automatically resolves it via `getActiveContext()`.
3. **Baremetal Core Rule**: Keep `/src/toolkit/` clean and free of bloat. Never import from `/src/toolkit-extended/` or `/src/demos/`.
4. **Extended Layer Rule**: No hardcoded panel names or domain coupling in Extended. Use isolated folders for incubated features.
5. **Central Panels Rule**: Keep demo domain panels in `/src/panels/` and out of Core and Extended.
6. **Mandatory Docs Rule (Every Prompt)**: Explicitly update developer-facing documentation in `/docs/` and `/src/dev/docs/docData.ts` after every prompt if need be whenever layout behaviors, APIs, demos, or invariants change.
7. **Dev Suite Synchronization Rule**: Any developer tooling, diagnostics, or global hotkeys (such as `Ctrl+Alt+R` Layout Reset, `Shift+F12` Registry Manager, `Shift+F10` Extensions, `Alt+Shift+P` Add Panels, `Alt+Shift+M` Dev Hub) must be documented in `/src/dev/` (including `DevHubModal.tsx` shortcuts) and kept strictly isolated from Core and Extended.
8. **Write React Like Zig (Explicit Control Flow & Zero Waste)**: Write deterministic code with visible costs, zero hidden allocations, and no unneeded object/array literals or inline callbacks in render paths. Avoid context or state duplication to dodge prop drilling — prop drilling is visible cost; hidden synchronization creates leaks. Avoid control flow via thrown errors or silent catches. If a function cannot be explained in one concise sentence, split it.
9. **Unslop Voice Rule**: Write lean, direct, developer-facing copy and documentation. No AI tells or conversational bloat.
10. **Always Verify**: Run `compile_applet` and `lint_applet` before finishing your turn.
11. **Strict Z-Index Hierarchy (10-Tier Scale)**: Never use magic arbitrary numbers (`z-[99999]`, `z-50`). Stacking strictly adheres to the 10 defined architectural tiers (Canvas Base `0`, Docked Panels `10-99`, Inward Drop Targets `100-199`, In-Panel Popovers `200-299`, Inactive Floating `500-599`, Active Floating `600-699`, Drag HUD `800-899`, System Global Menus `1000-1099`, Dev Hub Modals `9000-9998`, Critical Diagnostics `9999+`).
12. **Zero-Polling & Direct Tool Execution (Rate Limit Caution)**: Never run background `sleep` commands, busy-waiting loops, or rapid status polling on background tasks. Call verification tools directly (`compile_applet`, `lint_applet`). Background tasks notify automatically upon completion; artificial wait loops cause token and rate limit exhaustion.
13. **Canonical Header Variants (Zero System1/2/3 Aliases)**: Production headers in `/src/toolkit-extended/headers/variants/` are strictly named `UnifiedDesktopHeader`, `DecoupledDesktopHeader`, and `TabFirstDesktopHeader`. Never create or restore legacy `System1/2/3` aliases in production code. The dynamic switcher router (`SystemHeaderRouter`) lives strictly in `labs/system-switcher/`.
14. **Engine Scope Boundary (No App Plugin Runtimes in Extended)**: AWE is an adaptive workspace UI/UX layout engine ("focus on your app and UX, not the UI"), not an application extension host. Baremetal Core accepts arbitrary `source: string` origin tags on panels; any plugin loaders, package manifests, or extension manager modals belong strictly in the application layer (`/src/demos/plugins/`).














