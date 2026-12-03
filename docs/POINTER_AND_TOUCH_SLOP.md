# Pointer Events & Android Touch Slop Architecture

This document specifies the unified pointer input architecture in Toolkit Core (`/src/toolkit/touchSlop.ts`). It covers multi-device input (`mouse`, `touch`, `pen`), Android-aligned Touch Slop gesture gating, tap vs drag disambiguation, and touch-action isolation.

---

## 1. The Touch Slop Problem

Human fingers and stylus pens have physical contact widths significantly larger than a single mouse pixel. Even a deliberate tap or click introduces natural micro-wobbles (1–6px) during contact and release.

If an engine initiates drag or resize on the first detected movement pixel:
1. Taps on panel headers to focus windows accidentally displace the window by 1–2px.
2. Taps on tabs to switch views trigger drag-reorder states instead of tab selection.
3. Edge grips and corner dot handles jitter container dimensions during accidental graze touches.

Android addresses this via `ViewConfiguration.getScaledTouchSlop()`. A gesture is treated as an intentional swipe or drag only when spatial displacement exceeds the Touch Slop threshold. Displacements below this threshold are treated as taps or clicks upon release.

---

## 2. Threshold Specifications

Toolkit Core defines standard Touch Slop thresholds in `/src/toolkit/touchSlop.ts`:

```ts
export const TOUCH_SLOP = {
  mouse: 2,   // High-precision pointer; filters single-pixel click jitter
  pen: 4,     // Stylus contact; accommodates slight nib wobble on down/up
  touch: 8,   // Standard Android finger touch slop (8px)
  default: 8, // Fallback for unknown or synthesized pointer sources
} as const;
```

Displacement is computed using Euclidean distance:

$$\text{distance} = \sqrt{\Delta x^2 + \Delta y^2}$$

```ts
export function hasExceededTouchSlop(
  dx: number,
  dy: number,
  pointerTypeOrSlop: string | number = 'touch'
): boolean {
  const slop = typeof pointerTypeOrSlop === 'number'
    ? pointerTypeOrSlop
    : getTouchSlop(pointerTypeOrSlop);
  return Math.hypot(dx, dy) >= slop;
}
```

---

## 3. Gesture Lifecycle

Every draggable or resizable primitive follows this deterministic lifecycle:

```
[pointerdown]
  │
  ├── Record start coordinates (startX, startY), pointerId, and pointerType
  ├── Resolve slop threshold: getTouchSlop(pointerType)
  ├── Set isSlopExceeded = false (do NOT enter active drag)
  └── Attach window pointermove, pointerup, and pointercancel listeners
        │
        ▼
[pointermove]
  │
  ├── Compute dx = clientX - startX, dy = clientY - startY
  ├── If isSlopExceeded === false:
  │     └── If Math.hypot(dx, dy) < slop: RETURN (ignore micro-wobble)
  │     └── If Math.hypot(dx, dy) >= slop: Set isSlopExceeded = true, start drag state
  │         (Mouse pointers and handed-off gestures start immediately on pixel 1 with 0ms delay)
  │
  └── If isSlopExceeded === true:
        └── Apply spatial updates directly to DOM style (style.left / style.top) without layout reflow
        │
        ▼
[pointerup / pointercancel]
  │
  ├── Remove window listeners
  ├── If isSlopExceeded === true:
  │     └── Commit final coordinates to layout state (onUpdatePosition)
  │     └── Synchronize SpatialTracker geometry (syncPanelPosition) once on gesture completion
  │     └── Clear drag state
  └── If isSlopExceeded === false:
        └── Pure tap recognized: focus panel, select tab, or trigger Tap-to-Arm (togglePanelArm)
```

---

## 4. Double-Tap Detection for Touch and Pen

Native browsers do not reliably emit `dblclick` events for touch and stylus inputs. `PanelTitlebar` and `PanelHeader` implement high-precision double-tap detection:

- Successive `pointerup` events occurring within 40ms to 350ms.
- Successive tap displacement within the pointer's touch slop radius.
- Triggers `onDoubleClick` cleanly without initiating drag displacement.

---

## 5. Touch Action Isolation (`touch-none`)

By W3C Pointer Events specifications, browsers trigger default touch actions (pan scrolling, pull-to-refresh, pinch zoom) unless instructed otherwise.

All draggable handles, resize edges, and tab strips include `touch-none` (`touch-action: none`):
- `PanelTitlebar`: Drag region enforces `touch-none`.
- `PanelHandle`: Crosshair docking grip enforces `touch-none`.
- `CornerDotResizeHandle` & Edge Hitboxes: Resize zones enforce `touch-none`.
- `PanelHeader`: Multi-tab reorder strip enforces `touch-none`.
- Split Separators: Resizing dividers enforce `touch-none`.

---

## 6. Public APIs & Types

Exported from `@/toolkit`:

| Export | Type | Description |
|---|---|---|
| `PanelDragEvent` | `React.PointerEvent \| React.MouseEvent` | Interchangeable event type accepted across all toolkit drag props |
| `TOUCH_SLOP` | `const object` | Standard thresholds: `{ mouse: 2, pen: 4, touch: 8, default: 8 }` |
| `getTouchSlop` | `(pointerTypeOrEvent?) => number` | Resolves slop in pixels from event or string |
| `hasExceededTouchSlop` | `(dx, dy, threshold?) => boolean` | Checks Euclidean displacement against threshold |
| `getPointerType` | `(eventOrString?) => 'mouse' \| 'touch' \| 'pen'` | Normalizes pointer source |
| `isPrimaryPointer` | `(event) => boolean` | Validates primary button / single touch pointer |

---

## 7. Toolkit Extended: Touch Mode & Armed Docking Architecture (`/src/toolkit-extended/touch-mode/`)

To support touchscreens and tablets without compromising desktop precision or conflicting with native OS long-press context menus, Toolkit Extended implements the **Armed Docking Mode (Option A + Option B Hybrid)** in `/src/toolkit-extended/touch-mode/`:

### Touch Mode Invariants

1. **Move vs. Dock Disambiguation & Move Fallback**:
   In Touch Mode, dragging anywhere on the header toolbar (including touching directly on the grip handle) starts immediate **window move dragging**. Accidental drags never initiate premature docking or trap the window.
2. **Armed Docking Mode (WCAG 2.5.7 Compliant single-pointer activation)**:
   Docking is initiated through an explicit, zero-latency 2-step flow that completely eliminates the 400ms hold timer conflict with OS-native long-press context menus:
   - **Step I (Tap to Arm)**: Tapping the grip handle (tap, not drag) arms the panel for docking (`onArmDock`), emitting a light haptic tick and illuminating all dockable drop targets (`DropZoneOverlay`, inward core targets, and split dividers) across the entire workspace.
   - **Step II (Single-Tap Commit or Cancel)**:
     - Tapping any illuminated drop zone instantly commits the dock into that zone (Option A).
     - Tapping the grip again, tapping the panel body, clicking the indicator X, or tapping the darkened backdrop cleanly cancels and disarms without mutating layout.
   - **Step III (Tactile Drag-to-Dock Continuation)**: Dragging the header or grip while armed continues directly into spatial dock-drag (Option B).
3. **Zero-Deadzone Gesture Handoff (`startImmediate`)**:
   When `handleGripPointerDown` detects displacement beyond the touch slop threshold, it hands off the active move event to `handlePanelDragStart` with `startImmediate = true`. This bypasses the secondary 8px window deadzone gate, eliminating perceived drag latency and ensuring instant 1-to-1 tracking from pixel 1.
4. **Self-Drop Release Guard (`armTimestampRef`)**:
   When arming a panel, the engine records an arm timestamp (`armTimestampRef = Date.now()`). Pointer release events occurring within 150ms of arming are ignored by the window self-drop cancellation listener, preventing the tap that armed the panel from immediately canceling its own armed state.
5. **Inward Drop Target Illumination (`showInwardZones`)**:
   During armed mode, inward drop zones on Core panels (`top`, `bottom`, `left`, `right`, `center`) render visible accent boundaries (`border-sky-400/40`) and stack badges (`opacity-75`) without requiring mouse hover, allowing immediate tap-to-dock target selection on touchscreens.
6. **Deterministic Close Hitbox (`TouchSafeCloseButton`)**:
   Provides an expanded 32–36px touch envelope. If a touch moves beyond Touch Slop prior to release (swiping/flicking across the screen), the close action is discarded.
7. **Visual Contact Ring & Armed Indicator**:
   When a panel is armed, its floating container pulses with an active sky-blue indicator ring (`ring-2 ring-sky-400 animate-pulse`), and the grip handle lights up.
8. **Dock-Drag Decoupling**:
   When armed or during spatial dock-drag, floating window translation listeners are decoupled, preventing the floating window container from translating underneath active drop zones.
9. **Dev Suite Visualizer (`TouchSimulatorOverlay`)**:
   Simulates touch gestures on desktop displays, rendering a 38px contact footprint and an 8px touch slop circle. Automatically activates when Touch Mode is toggled on desktop without hardware touch.
10. **Touch-to-Desktop Teardown Sync (`awe:touch-mode-disabled`)**:
    When Touch Mode is toggled to OFF, `TouchModeContext` dispatches the `awe:touch-mode-disabled` event on the window. `useWorkspaceState` catches this event and immediately cancels any pending armed panel state (`handleCancelDock('touch-mode-disabled')`), preventing armed indicators or drop target illumination from leaking into desktop mouse mode.

### Desktop Mode vs. Touch Mode Invariant Matrix

The interaction model is governed strictly by the active workspace mode (**Desktop Mode** vs. **Touch Mode**), ensuring seamless behavior on desktop workstations equipped with pen tablets (e.g. Wacom Cintiq) or touchscreens (e.g. Microsoft Surface):

| Action | Desktop Mode (Touch Mode OFF) | Touch Mode (Touch Mode ON) |
|---|---|---|
| **Drag Grip Handle** | **Direct Dock Drag** across all devices (`mouse`, `pen`, `touch`). Filtered by device-specific slop (mouse 2px, pen 4px, touch 8px). | If un-armed: falls back to window move drag (`onMoveDragStart`). If armed: live spatial dock drag (`startImmediate: true`). |
| **Drag Header Toolbar** | Moves floating window | Moves floating window (or docks if armed) |
| **Click / Tap Grip Handle** | **NEVER ARMS**. Clicking or tapping within slop without dragging is a clean no-op; right-click opens context menu | Arms/disarms panel (`togglePanelArm`), illuminating workspace drop targets |
| **Tooltip (`getGripTooltip`)** | `"Drag to dock (Right-click for options)"` | `"Armed for docking. Tap to disarm or drag to dock."` or `"Drag to move. Tap to arm docking."` |
| **Active Slop Gate** | Device-specific (`mouse`: 2px, `pen`: 4px, `touch`: 8px) via `getTouchSlop(e)` | Device-specific (`mouse`: 2px, `pen`: 4px, `touch`: 8px) via `getTouchSlop(e)` |
| **Pen / Touch Screen on Desktop** | Dragging grip docks immediately; tapping never arms. Header drag moves window. | Tapping grip arms; un-armed drag moves window; armed drag docks. |

---

### Feedback Recipes & Extension Model (`/src/toolkit-extended/touch-mode/examples/`)

Developers can customize vibration profiles, audio blips, and status notifications without modifying Core or Extended engine files:

```tsx
import { TouchModeProvider } from '@/toolkit-extended/touch-mode';
import { VIBRATION_PATTERNS, dispatchHapticFeedback, playSyntheticAudioPip } from '@/toolkit-extended/touch-mode/examples';

export function App() {
  const handleFeedback = (event) => {
    if (event.type === 'dock_engaged') {
      const didVibrate = dispatchHapticFeedback(VIBRATION_PATTERNS.dockEngaged);
      if (!didVibrate) {
        // Fallback for laptops/desktops without physical vibration motors
        playSyntheticAudioPip(640, 0.05);
      }
    }
  };

  return (
    <TouchModeProvider defaultTouchMode={true} onFeedback={handleFeedback}>
      <Workspace />
    </TouchModeProvider>
  );
}
```
