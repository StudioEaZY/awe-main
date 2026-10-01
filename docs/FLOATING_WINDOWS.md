# Floating Windows: Multi-Window Coordinate tracking

This document details the layout-agnostic math, drag operations, and stacking state loops required to assemble floating, resizable virtualization windows in any Web client application.

---

## 🏗️ ANATOMY OF A FLOATING WINDOW

A floating window is rendered absolutely in empty browser space. It supports individual dragging, window folding (collapsing), focus elevation (bring-to-top), and manual coordinate-corner resizing.

```
       +--------------------------------------------+
       | [•] Title Header                     _ o X |  <--- Drag Boundary (Header)
       +--------------------------------------------+
       |                                            |
       |             Window viewport                |
       |                Content                     |
       |                                            |
       |                                         \  |  <--- Handled Resizer Node CSS: .se-resize
       +--------------------------------------------+
```

---

## 📐 POSITION & SIZE REPRESENTATION MODEL

```typescript
export interface FloatingPosition {
  x: number;       // Horizontal left offset in pixels
  y: number;       // Vertical top offset in pixels
  width: number;   // Window current width
  height: number;  // Window current height
  zIndex: number;  // Focus stack depth coordinate
}
```

---

## 🏃 MOTION & NAVIGATION STATE COORDINATES

### 1. Global Viewport Dragging Math
Dragging is triggered exclusively by selecting the window's top header. Relative coordinates are offset dynamically based on cursor move differences:

```typescript
const handleHeaderMouseDown = (e: React.MouseEvent) => {
  if ((e.target as HTMLElement).closest('.window-control-btn')) return;

  onFocus(panel.id); // Bring clicked window to the top of the pile
  setIsDragging(true);
  
  // Cache drag start offsets
  setDragStart({ x: e.clientX, y: e.clientY });
  setInitialPos({ x: pos.x, y: pos.y }); 
};

// Moving calculation
const handleGlobalMouseMove = (e: MouseEvent) => {
  if (isDragging) {
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    
    // Bounds boundaries enforcement
    const newX = Math.max(0, Math.min(window.innerWidth - 100, initialPos.x + dx));
    const newY = Math.max(40, Math.min(window.innerHeight - 100, initialPos.y + dy));

    onUpdatePosition(panel.id, { x: newX, y: newY });
  }
};
```

### 2. Focus and Z-Index Elevation
When multiple windows overlap, clicking *anywhere* inside a floating window must instantly bring it to the top. To avoid writing bulky layout maps, maintain a single global `maxZIndex` counter in the parent database, elevating focused windows dynamically:

```typescript
const handleWindowFocus = (id: string) => {
  const nextZ = maxZIndex + 1;
  setMaxZIndex(nextZ); // Increment counter

  setPanels((prev) =>
    prev.map((p) => {
      if (p.id === id && p.floatingPos) {
        return {
          ...p,
          floatingPos: {
            ...p.floatingPos,
            zIndex: nextZ, // Elevate z-index
          },
        };
      }
      return p;
    })
  );
};
```

---

## 🔧 CORNER RESIZING

A custom resize control absolute node is aligned with the bottom-right corner (`bottom: 0`, `right: 0`). Sliding handles client coordinate math dynamically:

```typescript
const handleResizeMouseDown = (e: React.MouseEvent) => {
  e.stopPropagation();
  e.preventDefault();
  
  onFocus(panel.id);
  setIsResizing(true);
  
  setResizeStart({ x: e.clientX, y: e.clientY });
  setInitialSize({ w: pos.width, h: pos.height });
};

// Mouse move handles resizing dimensions updates
if (isResizing) {
  const dx = e.clientX - resizeStart.x;
  const dy = e.clientY - resizeStart.y;
  
  const newW = Math.max(240, Math.min(800, initialSize.w + dx)); // Min 240px wide
  const newH = Math.max(120, Math.min(600, initialSize.h + dy)); // Min 120px tall

  onUpdatePosition(panel.id, {
    x: pos.x,
    y: pos.y,
    width: newW,
    height: newH,
  });
}
```

---

## 🔝 DYNAMIC FOCUS ELEVATION & TIER 5 STACK NORMALIZATION (600 - 699)

Floating window panels operate strictly in **Tier 5 (`600 - 699`)** of the engine's 10-tier z-index scale.

### The Focus Elevation Algorithm:
When any floating window is selected or clicked:
1. All active floating panels in the workspace are collected.
2. Existing floating panels are re-indexed consecutively starting at base `600`.
3. The focused/clicked window is guaranteed to receive the highest z-index integer in the stack.
4. `maxZIndex` is bounded within `600 - 699`, guaranteeing that floating windows:
   - Always float **above all docked panels & splitters** (Tier 1: `10 - 99`).
   - Elevate the most recently interacted window directly to the front.
   - Never leak past `699`, preserving the boundary below Drag HUD overlays (Tier 6: `800 - 899`) and Global Menus (Tier 7: `1000 - 1099`).

```typescript
const handleWindowFocus = (id: string) => {
  setPanels((prev) => {
    const floatingList = prev.filter((p) => p.zone === 'floating');
    const target = floatingList.find((p) => p.id === id);
    if (!target) return prev;

    const sorted = [...floatingList].sort(
      (a, b) => (a.floatingPos?.zIndex || 600) - (b.floatingPos?.zIndex || 600)
    );

    const nonTarget = sorted.filter((p) => p.id !== id);
    let currentZ = 600;
    const zMap = new Map<string, number>();

    for (const p of nonTarget) {
      zMap.set(p.id, currentZ++);
    }
    zMap.set(id, currentZ); // Top-most in stack

    return prev.map((p) =>
      p.zone === 'floating' && p.floatingPos && zMap.has(p.id)
        ? { ...p, floatingPos: { ...p.floatingPos, zIndex: zMap.get(p.id)! } }
        : p
    );
  });
};
```

---

## 📌 DESIGN REFINEMENTS CHECKLIST
* Header drags use the CSS class `cursor-move` on hover, swapping to `cursor-grabbing` on mousedown.
* **The "Fold" Interaction**: Clicking "Minimize" triggers an `isCollapsed` flag, folding the window down to its title header height and content components to `display: none` without losing current horizontal/vertical sizes.
* Add an "Anchor" action key to let users dock the floating window back into the main grid layout immediately with one tap.

---

## 🛸 FLOAT VS. POPOUT: HIGH-FIDELITY PANEL PARALLELISM

Within the Adaptive Workspace Engine (AWE), we distinguish between two separate mechanisms for detaching docked views:

| Property | 🪟 FLOATING (In-Process) | 🚀 POPOUT (Separate-Process) |
| :--- | :--- | :--- |
| **Execution Context** | Runs inside the main web page DOM flow. | Runs inside a standalone spawned browser thread/window. |
| **State Sync** | Direct reactive binding variables. | Tauri IPC events or specialized state synchronization. |
| **Performance** | Shared memory thread (Optimal for light panels). | Multi-process isolation (Perfect for multi-monitor setups). |
| **Window Chrome** | Rendered CSS frame borders simulated in viewport. | Native OS window decoration borders. |

### Popout Spawning Algorithm (Tauri / Hybrid Web view IPC Fallback):
```typescript
const handlePopoutPanel = (panel: Panel) => {
  const popoutUrl = `${window.location.origin}?popout=true&panelType=${panel.type}&title=${encodeURIComponent(panel.title)}`;
  
  // Standalone window spawning with cross-window IPC binding:
  const newProcessWindow = window.open(
    popoutUrl, 
    `awe-popout-${panel.id}`, 
    'width=680,height=520,resizable=yes,status=no'
  );
};
```

For full multi-window cross-process IPC architecture and Tauri v2 integration, see [**Cross-Window IPC & Tauri v2 Architecture**](./CROSS_WINDOW_IPC_AND_TAURI.md).

