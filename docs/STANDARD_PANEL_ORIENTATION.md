# Standard Panel Orientation & Developer Layout Control

Standard Panels (`variant: 'standard'`) are the primary vehicle for toolbars, action palettes, inspectors, and status strips in AWE. While the outer frame chrome can adapt between horizontal (`col`, top header) and vertical (`row`, side header) modes, the internal arrangement of the panel body is completely under developer control.

---

## 1. Frame Orientation vs. Body Content Layout

A clear boundary exists between the outer container chrome and the internal React component:

| Layer | Responsibility | Behaviors |
|---|---|---|
| **Outer Frame (`PanelWrapper` / `FloatingWindow`)** | Positions the header chrome (`Titlebar`, `Header`, `Subheader`) | In `col`, header sits on top. In `row`, header sits on the left as a 28px spine (`isSide`). |
| **Panel Body (`PanelBody`)** | Hosts the developer's React component | Provides `flex-1 w-full h-full min-w-0 min-h-0`. Content can fill, stretch, row, column, or grid. |

The engine never forces an internal DOM structure on the body component. The developer decides whether the component:
1. Reacts dynamically to frame orientation via the Zig-style orientation handshake.
2. Renders as a dedicated, locked horizontal strip (`flex-row`).
3. Renders as a dedicated vertical column (`flex-col`).

---

## 2. Dynamic Orientation Handshake (Quick Actions & Tools)

When a developer wants a panel to dynamically reorganize its tools when docking or floating, it registers an orientation responder via `registerOrientationBodyResponder`:

### Example A: QuickActionsPanel (Dynamic Row/Column)

```tsx
import React, { useEffect } from 'react';
import { Copy, Scissors, ClipboardPaste, Group, Trash2 } from 'lucide-react';
import { usePanelContext } from '../toolkit/WorkspaceContext';
import { registerOrientationBodyResponder } from '../toolkit-extended/systems/system1-unified/orientationHandshake';

export default function QuickActionsPanel() {
  const { panel } = usePanelContext();
  const isHorizontal = panel?.state?.orientation === 'row';

  useEffect(() => {
    if (!panel?.id) return;
    // Acknowledges orientation requests and supplies measured dimensions
    const unsubscribe = registerOrientationBodyResponder(panel.id, (target) => {
      const isRow = target === 'row';
      return {
        width: isRow ? 240 : 48,
        height: isRow ? 65 : 240,
      };
    });
    return () => unsubscribe();
  }, [panel?.id]);

  return (
    <div className={`w-full h-full flex ${isHorizontal ? 'flex-row items-center gap-1' : 'flex-col items-center'} p-1 bg-white dark:bg-[#1f1f1f]`}>
      <button className="p-1.5 rounded hover:bg-neutral-100" title="Copy"><Copy size={16} /></button>
      <button className="p-1.5 rounded hover:bg-neutral-100" title="Cut"><Scissors size={16} /></button>
      <button className="p-1.5 rounded hover:bg-neutral-100" title="Paste"><ClipboardPaste size={16} /></button>
      <div className={`${isHorizontal ? 'h-full w-[1px] mx-1' : 'w-full h-[1px] my-1'} bg-neutral-200 dark:bg-neutral-800`} />
      <button className="p-1.5 rounded hover:bg-neutral-100" title="Group"><Group size={16} /></button>
      <button className="p-1.5 rounded hover:bg-red-50 text-red-500" title="Delete"><Trash2 size={16} /></button>
    </div>
  );
}
```

### Example B: GraphicToolsPanel (Multi-Column Tool Palette)

In `GraphicToolsPanel.tsx`, the component supports 1-column, 2-column, and horizontal strip layouts. The component updates window dimensions directly when toggling columns while floating, and listens for layout changes when docked:

```tsx
useEffect(() => {
  if (!panelCtx?.panel?.id) return;
  const unsubscribe = registerOrientationBodyResponder(panelCtx.panel.id, (target) => {
    const isRow = target === 'row';
    if (isRow) {
      return { width: Math.max(420, TOOLS.length * 36 + 40), height: 72 };
    }
    return {
      width: isDoubleColumn ? 80 : 48,
      height: Math.max(380, TOOLS.length * 36 + 60),
    };
  });
  return () => unsubscribe();
}, [panelCtx?.panel?.id, isDoubleColumn]);
```

---

## 3. Orientation-Locked Standard Panels (Engine Status Reference)

Not all panels should change orientation. A status bar, audio transport controls, or a metrics strip is inherently horizontal.

Setting `state.lockOrientation: true` instructs the engine to **ignore peripheral docking signals and layout switches** that would otherwise flip the panel's orientation:

```tsx
import React, { useState, useEffect } from 'react';
import { Activity, Server, Database, CheckCircle, Wifi, Lock } from 'lucide-react';
import { useWorkspace, usePanelContext } from '../toolkit/WorkspaceContext';

/**
 * EngineStatusPanel (Standard Panel - Orientation Locked Reference)
 * 
 * Configured with `state: { orientation: 'row', lockOrientation: true }`.
 * Stays horizontal (`-`) regardless of docking to bottom, left, right, or floating.
 */
export default function EngineStatusPanel() {
  const { panels } = useWorkspace();
  const [uptime, setUptime] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setUptime((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="w-full h-full py-1 px-3 bg-neutral-900 border-t border-neutral-800 text-neutral-300 font-mono text-[10px] flex flex-row items-center justify-between select-none">
      <div className="flex flex-row items-center gap-6 min-w-0">
        <div className="flex items-center gap-1.5 text-emerald-400 font-semibold shrink-0">
          <Activity size={12} className="animate-pulse" />
          <span>ENGINE_ONLINE</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Server size={12} className="text-neutral-500" />
          <span>UPTIME: {uptime}s</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Database size={12} className="text-neutral-500" />
          <span>PANELS: {panels?.length || 0}</span>
        </div>
      </div>
      <div className="flex flex-row items-center gap-6 shrink-0">
        <div className="flex items-center gap-1.5 text-sky-400" title="Orientation locked to Row (-)">
          <Lock size={11} />
          <span className="text-[9px] uppercase tracking-wider text-sky-400/80">LOCKED [ROW]</span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-400">
          <Wifi size={12} />
          <span>SYNCED</span>
        </div>
        <div className="flex items-center gap-1.5 text-neutral-400">
          <CheckCircle size={12} />
          <span>READY</span>
        </div>
      </div>
    </div>
  );
}
```

---

## 4. Built-in Orientation Lock Command

The engine exposes a first-class command in `globalCommandRegistry` (`DEFAULT_AWE_COMMANDS`):

- **Command ID**: `awe.panel.toggle-orientation-lock`
- **Aliases**: `cmd:toggle-orientation-lock`, `awe.panel.lock-orientation`
- **Shortcut**: `Alt+Shift+L`
- **Numeric ID**: `1100133`
- **Validation**: `canExecute: (ctx) => ctx.activePanel?.variant === 'standard'`
- **Behavior**: Toggles `panel.state.lockOrientation`. When locked, peripheral docking (`top`, `bottom`, `left`, `right`) and spatial drop targets cannot mutate `panel.state.orientation`.

In the desktop context menu (`PanelContextMenu.tsx`):
- A toggle item `Lock Orientation` / `Unlock Orientation` is available for all Standard panels.
- When locked, `Change Orientation` is disabled and badged with `[Locked]`.
