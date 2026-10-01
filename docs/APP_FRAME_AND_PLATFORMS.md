# App-Frame & Platform-Adaptive Architecture

The root application shell in AWE (`variant: 'app-frame'`) conforms to the engine invariant **Everything is a Panel**, while adapting to desktop operating system conventions across macOS, Windows, and Linux.

---

## 1. The 5 Primitives in App-Frame

Every panel in the Baremetal Core (`/src/toolkit/`) is composed of 5 decoupled building blocks arranged in top-down hierarchy:

```
┌────────────────────────────────────────────────────────┐
│  [1] PanelTitlebar   (OS-level drag / data-tauri-drag) │
├────────────────────────────────────────────────────────┤
│  [2] PanelHeader     (Reserved for Root Tabs)          │
├────────────────────────────────────────────────────────┤
│  [3] PanelSubheader  (Application Menu Bar & Tools)    │
├────────────────────────────────────────────────────────┤
│  [4] PanelHandle     (Docking Invariant / Hotspot)     │
├────────────────────────────────────────────────────────┤
│  [5] PanelBody       (Root Inward Docking & Split Tree)│
└────────────────────────────────────────────────────────┘
```

1. **`PanelTitlebar` (Upper-Header / OS Window Controls)**:
   - Houses window controls and window drag regions.
   - For `variant: 'app-frame'`, it binds `data-tauri-drag-region` by default, delegating window moves to the host desktop environment (Tauri / Electron).
   - Adapts button placement: traffic lights on the **left** for macOS, window controls on the **right** for Windows and Linux.
2. **`PanelHeader` (Tabs)**:
   - Reserved strictly for tabs; lives below `PanelTitlebar` and above `PanelSubheader`.
   - Used for workspace switchers or multi-project tabs, or hidden when running a single workspace.
3. **`PanelSubheader` (Menus & Secondary Toolbars)**:
   - Positioned between `PanelHeader` and `PanelBody`.
   - On Windows and Linux, it houses the in-window menu bar (`File`, `Edit`, `View`, `Layout`, `Window`, `Help`).
   - On macOS, when the menu bar is decoupled to the top-of-screen global bar, `PanelSubheader` suppresses redundant in-window menus.
4. **`PanelHandle` (Docking Invariant / Hotspot)**:
   - Outward undocking is blocked by invariant (`invariants.ts`): the root `app-frame` cannot be undocked or torn off.
   - The handle can serve as an inward docking drop hotspot for incoming panels.
5. **`PanelBody` (Inward Docking Root Host)**:
   - Designates the root canvas housing child panels (`parentId: 'app-root'`) or mounting the hierarchical `EaZYZoning` split-tree.
   - Core body nodes have inward docking zones active by default.

---

## 2. Decoupled Global Menu Bar (macOS Convention)

Desktop platforms handle application menus differently:
* **Windows & Linux**: Applications traditionally place their menu bar directly inside each window frame below the titlebar.
* **macOS (and system status bars)**: The window frame is decoupled from its menu bar; menus live inside the permanent system menu bar at the top of the screen.

AWE provides the `GlobalMenuBar` component in Toolkit Extended (`/src/toolkit-extended/platform/GlobalMenuBar.tsx`). When `menuBarMode: 'global'` is active:
1. `AppFrame` suppresses the in-window menu bar.
2. The viewport renders `<GlobalMenuBar />` at the top (`h-7`).
3. The application workspace offsets by `28px` (`top-7`) to fill the remaining screen real estate.
4. Menu actions execute canonical commands (`awe.layout.reset`, `awe.workspace.registry-manager`) via `globalCommandRegistry`.

---

## 3. Platform Configuration & Presets

Platform state is managed via `PlatformRegistry` in Toolkit Core (`/src/toolkit/platform.ts`):

```typescript
export interface PlatformConfig {
  readonly platform: 'macos' | 'windows' | 'linux';
  readonly controlsPosition: 'left' | 'right';
  readonly useTrafficLights: boolean;
  readonly menuBarMode: 'global' | 'in-window';
  readonly titleAlignment: 'left' | 'center';
}
```

Pre-computed presets:
* **macOS**: `controlsPosition: 'left'`, `useTrafficLights: true`, `menuBarMode: 'global'`, `titleAlignment: 'center'`.
* **Windows**: `controlsPosition: 'right'`, `useTrafficLights: false`, `menuBarMode: 'in-window'`, `titleAlignment: 'left'`.
* **Linux**: `controlsPosition: 'right'`, `useTrafficLights: false`, `menuBarMode: 'in-window'`, `titleAlignment: 'left'`.

---

## 4. Dev Hub Simulator (`Alt+Shift+M`)

Developers can test cross-platform layouts directly in the browser without rebooting or switching operating systems:
1. Open the **Dev Hub** (`Alt+Shift+M` or click the floating Dev Pill).
2. Navigate to the **Demos & Layouts** tab.
3. Under **Platform & OS Environment Simulator**, select:
   * **Auto**: Automatically detects host OS from `navigator`.
   * **macOS**: Switches to top-of-screen global menu bar and left traffic lights.
   * **Windows**: Switches to in-window menu bar and right-aligned `─ ▢ ✕` buttons.
   * **Linux**: Switches to in-window menu bar with standard desktop controls.
4. Layout mutations update in real time without refreshing the page.

---

## 5. Zig-First Principles & Customization

`AppFrame.tsx` is written with explicit costs and modular sections:
* **Zero Hidden Allocations**: All styles and layout presets are static literals; render passes avoid ad-hoc array allocations.
* **Stripping Down Menus**: If your app does not require menus, delete Section 2 or set `menuBarMode: 'global'`.
* **Custom Child Layouts**: Section 3 handles child partitioning. You can replace the default Left/Center/Right/Bottom distribution with `EaZYZoning` or custom CSS grid layouts while preserving the root `app-frame` invariant.
