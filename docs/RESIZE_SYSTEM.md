# Resizing System: Multi-Pane Splitters and Dividers

This document specifies the mechanical implementation of interactive column splitters and horizontal spacers. It explains how to track real-time mouse movements relative to the browser viewport edges to resize complex panels without lagging or layout jitter.

---

## 📐 CODES & METRICS OF PANES

Panels are divided by vertical and horizontal bars. The central column layout acts as a fluid fill container, resizing dynamically based on the widths and heights of its neighboring columns.

```
       [LEFT COLUMN]            [CENTER COLUMN]             [RIGHT COLUMN]
         Fixed px                 Fluid Flex                  Fixed px
      |------------| <--------- |=============| ---------> |------------|
                   ^                                       ^
              Left Splitter                           Right Splitter
              (col-resize)                            (col-resize)
```

---

## 🖱️ MOUSE EVENTS CAPTURING ALGORITHM

To prevent mouse coordinate loss during rapid drag movements, resizing operations are mounted on the **global window object**, rather than the divider element alone.

### 1. Activating the Resizer Handle
A thin `div` handle is positioned absolutely along the bounds of the columns. 

```tsx
{/* Left Column Divider Handle */}
<div
  onMouseDown={(e) => startResizing(e, 'left')}
  className="absolute top-0 bottom-0 right-0 w-1 bg-transparent hover:bg-sky-500/50 cursor-col-resize active:bg-sky-500 z-10"
/>
```

### 2. Tracking Global Mouse Moves
When mouse down registers on a divider handle, event listeners are bound to `window`:

```typescript
const startResizing = (e: React.MouseEvent, zone: 'left' | 'right' | 'bottom') => {
  e.preventDefault();
  setResizingZone(zone); // Stores current resizing segment
};

useEffect(() => {
  const handleGlobalMouseMove = (e: MouseEvent) => {
    if (!resizingZone) return;

    if (resizingZone === 'left') {
      // LEFT COMPRESSION MATH: Maps directly against window absolute x coordinate
      const newWidth = Math.max(0, Math.min(450, e.clientX));
      setLeftWidth(newWidth);
    } else if (resizingZone === 'right') {
      // RIGHT COMPRESSION MATH: Subtracts absolute x from overall viewport width
      const newWidth = Math.max(0, Math.min(450, window.innerWidth - e.clientX));
      setRightWidth(newWidth);
    } else if (resizingZone === 'bottom') {
      // BOTTOM ROW MATH: Subtracts absolute y from overall viewport height
      const newHeight = Math.max(0, Math.min(400, window.innerHeight - e.clientY));
      setBottomHeight(newHeight);
    }
  };

  const handleGlobalMouseUp = () => {
    if (resizingZone) {
      setResizingZone(null); // Unbind state
    }
  };

  if (resizingZone) {
    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);
  }

  return () => {
    window.removeEventListener('mousemove', handleGlobalMouseMove);
    window.removeEventListener('mouseup', handleGlobalMouseUp);
  };
}, [resizingZone]);
```

---

## 🔒 STABILITY BOUNDARY SAFELOCKS

Without boundary safety locks, the panels could compress to negative boundaries, crash the layout, or cover other elements.

| Panel Region | Minimum Dimension | Maximum Dimension | Fallback Action on Collapse |
| :--- | :--- | :--- | :--- |
| **Left Column** | `0 px` (Collapses view) | `450 px` | Displays vertical border line. |
| **Right Column** | `0 px` (Collapses view) | `450 px` | Displays vertical border line. |
| **Bottom Row** | `0 px` (Collapses view) | `400 px` | Collapses height down to a clean footer border. |

---

## ⚡ UX & PERFORMANCE GUIDELINES
1. **No-Lag Overlay**: While active resizing occurs, a temporary global CSS declaration `.select-none` should be appended to the root body wrapper to prevent layout engines from highlighting random elements or disrupting tracking.
2. **Smooth Cursor Persistence**: Always style divider hot areas with `hover:bg-sky-500/50` to give precise interact-ability feedback.
3. **Flexible Flexboxes**: Use `flex-1 min-w-0` on container panels to let text truncate nicely and keep views from leaking horizontally.

---

## 🎯 FLOATING WINDOW CUSTOM RESIZERS (HITBOXES)

A dedicated, programmatic functionality exists allowing refined custom hitboxes on floating panels. Sometimes floating panels require custom styling, SVG integration on corner grabs, or restrictions on exactly *which* edges can be pulled (e.g., locking aspect ratios or forcing a single directional grow).

### Programmatic Definition in Panel State
You can define targeted hitbox boundaries and styles within a floating panel's `state` object. By default, floating windows resize from all 4 edges and 4 corners (`top`, `right`, `bottom`, `left`, `top-left`, `top-right`, `bottom-left`, `bottom-right`), but this can be overridden.

```typescript
// Example: Creating a panel with custom resize edges and custom SVG indicator
const myCustomPanel: Panel = {
  id: 'custom-widget-1',
  type: 'custom',
  title: 'Widget',
  zone: 'floating',
  state: {
    resizeEdges: ['bottom-right', 'right', 'bottom'], // Restrict to only bottom/right growth
    resizeIndicator: {
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M15 15l6 6M15 21v-6h6"/></svg>`
    }
  }
}
```

### Hitbox Styling Matrix
The hitboxes are injected safely around the internal boundary, preventing overlap with internal content:

- `top` / `bottom`: 6px thick horizontal bounding strips overlaying the edges (`cursor: n-resize` / `s-resize`).
- `left` / `right`: 6px thick vertical bounding strips.
- `Corners` (`top-left`, etc.): 8px x 8px precise square zones locking both X/Y axes simultaneously (`cursor: nw-resize` etc.).
- Hover states include `bg-sky-500/20` visual highlighting to ensure the user perceives the grab region.

The core toolkit component (`FloatingWindow.tsx`) securely routes these multi-directional constraints into the underlying `handleGlobalMouseMove` without lagging or breaking overall window coordinates.
