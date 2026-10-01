# Cross-Pointer Dock Cancellation Specification

A unified, multi-sensory cancellation architecture across mouse, pen, and touch pointers for aborting active dock-dragging operations and cleanly restoring panels to their pre-drag states.

---

## 1. Overview & Core Contract

When a developer or end user begins dragging a panel to dock it (via mouse header drag or touch 400ms hold), they require immediate escape hatches to change their mind.

```
┌─────────────────────────────────────────────────────────────┐
│                 ACTIVE DOCK DRAGGING STATE                  │
│               (DropZoneOverlay / Inward Zones Active)       │
└──────────────────────────────┬──────────────────────────────┘
                               │
            ┌──────────────────┼──────────────────┐
            ▼                  ▼                  ▼
       [Escape Key]      [Right Click]      [Drop On Self]
            │                  │                  │
            └──────────────────┼──────────────────┘
                               ▼
        ┌──────────────────────────────────────────────┐
        │          UNIFIED DOCK CANCELLATION           │
        │  1. Dismiss DropZoneOverlay & drop targets   │
        │  2. Reset draggedPanel = null                │
        │  3. Restore panel to pre-drag position/zone  │
        │  4. Emit 'dock:cancelled' EventBus event     │
        └──────────────────────────────────────────────┘
```

---

## 2. Core Default Triggers

Toolkit Core provides 4 default cancellation triggers that activate whenever a panel enters dock-drag mode:

| Trigger | Description | Core Default |
| :--- | :--- | :--- |
| **Escape Key (`Escape`)** | Pressing the Escape key immediately terminates dock mode and snaps the panel back. | `true` |
| **Right-Click (`button: 2`)** | Right-clicking anywhere during drag aborts docking and suppresses the browser context menu. | `true` |
| **Self-Drop / Origin Release** | Releasing pointer over the originating panel or outside any drop zone restores starting state. | `true` |
| **Window Blur (`blur`)** | Leaving or alt-tabbing away from the browser window cleanly cancels the gesture. | `true` |
| **Multi-Touch (`multi-touch`)** | Detecting secondary touch contacts while dragging. Disabled by default to avoid gesture collisions. | `false` |

---

## 3. Pre-Drag Snapshot & Pure Restoration

When a panel exceeds Touch Slop or completes the 400ms touch-hold, `useWorkspaceState` captures a pristine deep copy of the panel:

```ts
originSnapshotRef.current = JSON.parse(JSON.stringify(panel));
```

If cancellation is triggered for any reason:
1. Active cancellation listeners are torn down.
2. `draggedPanel` state is cleared to `null`.
3. The panel in the active `panels` array is restored to `originSnapshotRef.current`.
4. EventBus dispatches `dock:cancelled` with the panel ID and cancellation reason (`'escape'`, `'right-click'`, `'self-drop'`, etc.).

---

## 4. Extensibility by Design: Custom Developer Triggers

Developers can register custom cancellation triggers with the exact same first-class `(context) => teardown` contract used by Core defaults, without modifying engine internals:

```tsx
import { useWorkspaceState, DockCancellationTrigger, WorkspaceLayout } from '@/toolkit';

// Example: Custom trigger that cancels docking when the user presses 'c'
const createKeyShortcutCancelTrigger = (key = 'c'): DockCancellationTrigger => {
  return ({ cancel }) => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === key) {
        e.preventDefault();
        cancel(`custom-key-${key}`);
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  };
};

export function App() {
  const workspace = useWorkspaceState({
    systemLayouts: MY_LAYOUTS,
    dockCancellationConfig: {
      cancelOnEscape: true,
      cancelOnRightClick: true,
      cancelOnSelfDrop: true,
      cancelOnMultiTouch: false,
      customTriggers: [createKeyShortcutCancelTrigger('c')],
    },
  });

  return (
    <WorkspaceLayout
      {...workspace}
      onCancelDock={workspace.handleCancelDock}
    />
  );
}
```

---

## 5. EventBus & Telemetry Integration

Applications can subscribe to dock cancellation events from the workspace EventBus:

```ts
workspace.eventBus.subscribe('dock:cancelled', ({ panelId, reason, timestamp }) => {
  console.log(`Panel ${panelId} dock cancelled via: ${reason}`);
});
```
