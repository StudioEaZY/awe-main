# Design Fidelity & Continuous Verification

## 📏 Desktop UI/UX Ceiling

Preserve uniform, eye-safe, high-end engineering desktop interfaces:
* **Anti-Slop / Anti-Flash**: Zero generic gradient buttons, zero rainbow accents, and zero distracting animations.
* **Palette Style**:
  * Dark Slate `#121212` / `#181818` matched with crisp Sky Blue (`sky-500`) accents.
  * Off-white high-contrast light mode with clean negative space and hair-thin borders (`border-neutral-200 dark:border-neutral-800`).
* **Desktop Cursor Standards**:
  * Moving windows: `cursor-move` or `cursor-grab` / `active:cursor-grabbing`.
  * Docking handles: `cursor-crosshair`.
  * Resizing splitters: `cursor-col-resize` and `cursor-row-resize`.
  * 8-Way window handles: `cursor-n-resize`, `cursor-s-resize`, `cursor-e-resize`, `cursor-w-resize`, `cursor-nw-resize`, `cursor-ne-resize`, `cursor-sw-resize`, `cursor-se-resize`.
  * Inward drop zones: `cursor-cell` or `cursor-copy`.

---

## 🔍 Continuous Verification Process

Always verify changes systematically:
1. **Type & Lint Validation**:
   ```bash
   npm run lint # Runs tsc --noEmit
   ```
2. **Compilation**:
   Call `compile_applet` to ensure Vite/React builds with zero errors.
3. **Documentation Obligation (Every Prompt Contract)**:
   Whenever adding or modifying layout primitives, configuration types, demo environments, or architectural patterns, update the relevant files in `/.agents/`, `/docs/`, and `/src/dev/docs/docData.ts` immediately after every prompt. Documentation is a living contract that must match the codebase line-for-line.
4. **Dev Suite & Hotkey Synchronization**:
   Whenever developer features, debugging aids, or global keystrokes (such as `Ctrl+Alt+R` Layout Reset, `Shift+F12` Command Manager, `Ctrl+Shift+P` Add Panels, `Alt+Shift+M` Dev Hub) are introduced, document them immediately inside `/src/dev/` (e.g. `DevHubModal.tsx` shortcuts tab) while keeping dev utilities isolated from Core and Extended.
