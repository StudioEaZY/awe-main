# 🏛️ Core Subsystems & Pillars TODOs

## 1. Command Registry
- [ ] Centralize keyboard shortcuts and generic system actions.
- [ ] Implement a command palette interface for querying and executing registered actions.

## 2. Multiplayer, CRDTs, & History
- [ ] Design the History Manager (Hybrid USD file style / CRDT base layer). This is critical for resilient state and undo operations.
- [ ] Implement "Agent 2nd-Class Citizens"—allowing AI to mutate the system via CRDT operations synchronously alongside human cursor input without destroying layout stability.

## 3. Automation Script Editor
- [ ] Build a Blender/C4D-style embedded scripting editor to run macro automations in the background.
- [ ] Define the secure sandbox boundary to ensure user automation scripts don't crash the host UI.

## 4. Menu Manager
- [ ] Implement a contextual hierarchy tracking system. Since menus and submenus themselves are modeled as low-level panels under the hood, they must dynamically update based on the currently focused panel layout and capabilities, coordinating active selection states cleanly.
