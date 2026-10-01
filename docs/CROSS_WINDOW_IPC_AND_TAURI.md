# Cross-Window IPC & Tauri v2 Multi-Window Architecture

This guide details the cross-window Inter-Process Communication (IPC) architecture in the Adaptive Workspace Engine (AWE), why it is the only IPC boundary in the layout engine, and how to configure it for both web browsers and native desktop runtimes like Tauri v2.

---

## 🏛️ In-Memory vs. Cross-Window Communication

AWE runs strictly as a synchronous, in-memory engine inside the main workspace window:

| Component | Scope | Communication Mechanism |
| :--- | :--- | :--- |
| **EventBus** (`EventBus.ts`) | Main Window | In-memory synchronous pub/sub (`Set<Handler>`) |
| **Command Registry** (`CommandRegistry.ts`) | Main Window | In-memory canonical string lookup dictionary |
| **Panel Registry** (`PanelRegistry.ts`) | Main Window | In-memory `Map<string, ComponentType>` |
| **Spatial Tracker** (`SpatialTracker.ts`) | Main Window | DOM `ResizeObserver` & direct bounding client rect math |
| **Workspace Store** (`useWorkspaceState.ts`) | Main Window | Reactive state machine and layout reducers |
| **Popout Channel** (`popoutChannel.ts`) | **Cross-Window Only** | **Cross-process IPC bus (BroadcastChannel / Tauri v2 events)** |

**Key Invariant**: `popoutChannel.ts` is the **only** place in the entire layout engine that uses IPC. All other layout operations (docking, resizing, tab peeling, commands, focus elevation) execute synchronously in local memory without serialization overhead.

---

## 🔌 The Core PopoutChannel Interface (`/src/toolkit/popoutChannel.ts`)

Toolkit Core defines a transport-agnostic interface:

```typescript
export interface PopoutChannel {
  publish(event: CrossWindowEvent): void;
  subscribe(handler: (event: CrossWindowEvent) => void): () => void;
  destroy(): void;
  readonly isBroadcastChannelSupported: boolean;
}
```

### Event Contract (`CrossWindowEvent`)
```typescript
export type CrossWindowEvent =
  | {
      type: 'RETURN_PANEL';
      panelId: string;
      panelType?: string;
      panelTitle?: string;
      targetZone?: 'left' | 'right' | 'bottom' | 'center' | 'top' | 'floating';
      width?: number;
      height?: number;
      state?: any;
    }
  | {
      type: 'CLOSE_POPOUT';
      panelId: string;
    }
  | {
      type: 'CROSS_DOCK_DRAG_START';
      panelId: string;
      panelType: string;
      panelTitle: string;
      screenX: number;
      screenY: number;
      state?: any;
    }
  | {
      type: 'CROSS_DOCK_DRAG_MOVE';
      panelId: string;
      screenX: number;
      screenY: number;
    }
  | {
      type: 'CROSS_DOCK_DRAG_END';
      panelId: string;
      screenX: number;
      screenY: number;
      drop: boolean;
    }
  | {
      type: 'CROSS_DOCK_TARGET_HIGHLIGHT';
      panelId: string;
      zone: 'left' | 'right' | 'bottom' | 'center' | 'top' | null;
      inwardTargetId?: string;
      inwardPosition?: 'top' | 'bottom' | 'left' | 'right' | 'center' | null;
    }
  | {
      type: 'POPOUT_RESTORE_ACK';
      panelId: string;
      success: boolean;
    }
  | {
      type: 'PING';
      timestamp: number;
    };
```

---

## 🌐 Default Web Runtime: Zero-Dependency Transport

In standard web browsers, `createPopoutChannel()` provides dual-transport resilience:
1. **Primary Transport**: `BroadcastChannel` named `awe_popout_cross_window_channel`.
2. **Fallback Transport**: `window.localStorage` storage-event bus with monotonic sequence numbering and origin filtering for older browsers or strict iframe sandboxes.
3. **Direct Opener**: Secondary `window.opener.postMessage` handshake on window restore.

---

## 🦀 Tauri v2 Multi-Window Integration

In desktop applications built with Tauri v2, secondary windows are separate OS webviews. You can replace or back the `PopoutChannel` with Tauri v2's cross-webview event system (`@tauri-apps/api/event`) without changing any layout math or docking code.

### Step 1: Create the Tauri v2 Channel Adapter

```typescript
// src/desktop/tauriPopoutChannel.ts
import { emit, listen, UnlistenFn } from '@tauri-apps/api/event';
import { PopoutChannel, CrossWindowEvent } from '../toolkit/popoutChannel';

const TAURI_EVENT_NAME = 'awe://cross-window';

export function createTauriV2PopoutChannel(): PopoutChannel {
  const subscribers = new Set<(event: CrossWindowEvent) => void>();
  let unlistenPromise: Promise<UnlistenFn> | null = null;
  let isDestroyed = false;

  // Listen for cross-window events emitted from any Tauri webview window
  unlistenPromise = listen<CrossWindowEvent>(TAURI_EVENT_NAME, (tauriEvent) => {
    if (isDestroyed || !tauriEvent.payload) return;
    for (const handler of subscribers) {
      try {
        handler(tauriEvent.payload);
      } catch (err) {
        console.error('[TauriPopoutChannel] Handler error:', err);
      }
    }
  });

  return {
    isBroadcastChannelSupported: true,

    publish(event: CrossWindowEvent): void {
      if (isDestroyed) return;
      // Emit to all Tauri webview windows
      emit(TAURI_EVENT_NAME, event).catch((err) => {
        console.error('[TauriPopoutChannel] Emit failed:', err);
      });
    },

    subscribe(handler: (event: CrossWindowEvent) => void): () => void {
      if (isDestroyed) return () => {};
      subscribers.add(handler);
      return () => {
        subscribers.delete(handler);
      };
    },

    destroy(): void {
      if (isDestroyed) return;
      isDestroyed = true;
      subscribers.clear();
      if (unlistenPromise) {
        unlistenPromise.then((unlisten) => unlisten());
        unlistenPromise = null;
      }
    },
  };
}
```

---

### Step 2: Spawning Native Detached Windows in Tauri v2

When the user triggers `awe.panel.popout`, spawn a dedicated `WebviewWindow`:

```typescript
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { Panel } from '../toolkit/types';

export async function openTauriPopoutWindow(panel: Panel): Promise<void> {
  const windowLabel = `popout-${panel.id.replace(/[^a-zA-Z0-9-_]/g, '_')}`;
  
  // Check if window already exists
  const existing = await WebviewWindow.getByLabel(windowLabel);
  if (existing) {
    await existing.setFocus();
    return;
  }

  // Persist state to storage before opening window
  if (panel.state) {
    window.localStorage.setItem(
      `awe_popout_panel_${panel.id}`,
      JSON.stringify({ state: panel.state, customContent: panel.customContent })
    );
  }

  const queryParams = new URLSearchParams({
    popout: 'true',
    panelId: panel.id,
    panelType: panel.type,
    title: panel.title,
    variant: panel.variant || 'standard',
  });

  const webview = new WebviewWindow(windowLabel, {
    url: `index.html?${queryParams.toString()}`,
    title: panel.title,
    width: panel.floatingPos?.width || 640,
    height: panel.floatingPos?.height || 480,
    decorations: true,
    resizable: true,
    alwaysOnTop: false,
  });

  webview.once('tauri://error', (e) => {
    console.error(`Failed to create window ${windowLabel}:`, e);
  });
}
```

---

### Step 3: Handling Native Window Close in Popout Route

In the popout window entry point (`PopoutPanelContainer.tsx`), subscribe to the Tauri window close request to notify the host:

```typescript
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';

// Listen to native OS window close button
useEffect(() => {
  if (typeof window === 'undefined' || !(window as any).__TAURI_INTERNALS__) return;

  const appWindow = getCurrentWebviewWindow();
  const unlistenPromise = appWindow.onCloseRequested(async (event) => {
    // Notify host workspace that popout was closed without restoring
    channel.publish({
      type: 'CLOSE_POPOUT',
      panelId: panel.id,
    });
  });

  return () => {
    unlistenPromise.then((unlisten) => unlisten());
  };
}, [channel, panel.id]);
```

---

## ⚡ Summary of Architecture Boundaries

1. **Baremetal Core** provides the standard `PopoutChannel` contract and `createPopoutChannel()` web implementation.
2. **Toolkit Extended** provides `PopoutPanelContainer.tsx` with full tactile grip docking feedback and HUD overlays.
3. **Desktop Integrators** can swap `createPopoutChannel()` with `createTauriV2PopoutChannel()` using 1 line of code without touching layout, split math, or inward docking logic.
