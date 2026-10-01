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
  │
  └── If isSlopExceeded === true:
        └── Apply spatial updates (DOM style left/top/width/height)
        └── Sync SpatialTracker geometry
        │
        ▼
[pointerup / pointercancel]
  │
  ├── Remove window listeners
  ├── If isSlopExceeded === true:
  │     └── Commit final coordinates to layout state (onUpdatePosition)
  │     └── Clear drag state
  └── If isSlopExceeded === false:
        └── Pure tap recognized: focus panel, select tab, or trigger double-tap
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

## 7. Toolkit Extended: Touch Mode & 400ms Dock Hold Gating (`/src/toolkit-extended/touch-mode/`)

To support touchscreens and tablets without compromising desktop precision, Toolkit Extended isolates touch windowing rules in `/src/toolkit-extended/touch-mode/`:

### Touch Mode Invariants

1. **Move vs. Dock Disambiguation**:
   Dragging anywhere on the top bar or header moves the floating window. It does not trigger docking drop zones.
2. **400ms Press-and-Hold Docking Gate (`useTouchHoldGesture`)**:
   Docking drop zones only engage when a user presses and holds a docking handle stationary for 400ms.
   - If displacement exceeds Touch Slop ($>8\text{px}$) before 400ms elapses, the timer cancels and the gesture locks into standard floating window movement. Docking cannot activate for that gesture.
   - When 400ms completes, the device dispatches a 40ms vibration pulse (`navigator.vibrate`) and activates workspace docking targets.
3. **Deterministic Close Hitbox (`TouchSafeCloseButton`)**:
   Provides an expanded 32–36px touch envelope. If a touch moves beyond Touch Slop prior to release (swiping/flicking across the screen), the close action is discarded.
4. **Visual Contact Ring (`RadialHoldIndicator`)**:
   Renders an animated SVG progress circle around the touch contact point during the 400ms countdown.
5. **Dock-Drag Decoupling**:
   When the 400ms hold completes, docking drop mode takes precedence. Floating window coordinate updates are suppressed during spatial dock-drag to avoid moving the window element underneath active drop zones.
6. **Dev Suite Visualizer (`TouchSimulatorOverlay`)**:
   Simulates touch gestures on desktop displays, rendering an 8px touch slop circle and a live 400ms countdown HUD.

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
