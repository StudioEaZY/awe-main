# The Spatial Docking System

This is the same explanation that ships inside the demo as the **"How docking
works"** panel, kept here as a standalone reference. It expands on the
architectural notes from the original design doc and describes what this POC
actually implements.

## The problem with the old model

The original docking mechanism (`SpatialTracker` → `DropZoneOverlay` →
reducer) was sound in shape but relied on **static CSS hitboxes** — fixed
percentage strips (`w-[15%]`, `h-4`) that a fast drag could sail past. Two
pixels outside the strip and the drop cancelled or landed in the wrong
parent. Layout was also **coarse 4-zone slotting** (left/right/bottom/center)
rather than a real recursive tree, so splitting a sub-panel into quadrants
wasn't representable.

This POC replaces both.

## Continuous geometry instead of hitboxes

`toolkit/dropMath.js` partitions a hovered leaf into a centre square plus
four triangles fanning out to the edges — a Voronoi partition over
`{top, right, bottom, left, centre}`, computed in **normalised** coordinates
(`-0.5 … 0.5` on each axis) so the feel doesn't change with panel size:

```
┌───────────────────────────┐
│ ╲           top         ╱ │
│   ╲                   ╱   │
│     ┌───────────────┐     │
│ left│    centre     │right│
│     └───────────────┘     │
│   ╱                   ╲   │
│ ╱          bottom       ╲ │
└───────────────────────────┘
```

Every point inside the leaf resolves to exactly one of the five outcomes —
there is no dead zone, so a drop can never silently cancel.

```js
export function inferZone(rect, x, y) {
  const nx = (x - rect.left) / rect.width  - 0.5;
  const ny = (y - rect.top)  / rect.height - 0.5;
  if (Math.abs(nx) <= CENTER_RATIO && Math.abs(ny) <= CENTER_RATIO) return 'center';
  return Math.abs(nx) > Math.abs(ny)
    ? (nx < 0 ? 'left' : 'right')
    : (ny < 0 ? 'top' : 'bottom');
}
```

## The compass is a readout, not a second system

Option 1 from the original doc ("Localized Compass") and Option 2
("Continuous Voronoi Edge Inference") aren't actually alternatives — the
compass is drawn **on top of** the same partition, at the centre of whatever
leaf is under the cursor. It highlights whichever of the five zones the math
currently resolves to, and a cursor that lands inside one of its five
buttons **magnetically overrides** the inferred zone — `compassHit()` runs
before `inferZone()` in `resolveDrop()`. Loose gestures stay loose; a
deliberate click on an arrow is always exact.

## Option 3, built: a real BSP tree

`toolkit/tree.js` replaces the flat zone enum with a binary-space-partition
tree of exactly two node shapes:

```
leaf  → { id, type:'leaf',  tabs:[panelId…], active }
split → { id, type:'split', dir:'row'|'col', children:[Node…], sizes:[Number…] }
```

Any leaf can be split along either axis, arbitrarily deep — four quadrants
inside one quadrant costs nothing structurally. Splits hold proportional
**weights that sum to 1**, not pixels, so resizing the outer window keeps
every column's share instead of crushing the centre (Option C's fixed pixel
splitters, fixed).

Two details keep the tree from becoming a staircase:

- **Same-axis inserts join as siblings.** Dropping a panel to the right of
  something already in a row inserts it as a new sibling of that row, not a
  new nested split. A three-column layout is one node with three children.
- **Emptying a leaf self-heals.** `pruneNode()` removes the leaf, folds its
  freed weight back into its siblings, and — if that leaves a split with a
  single child — hoists the survivor up and flattens it into its parent if
  they share an axis.

## EaZY Zoning: addresses instead of fractions

`toolkit/zoning.js` gives every node a spreadsheet-style address derived
from its position in its own parent: columns (children of a `row` split) get
letters, rows (children of a `col` split) get numbers, nesting concatenates
— `B2`, `C1.3`. An address is **local**: re-weighting a sibling or resizing
the browser cannot silently change what `B2` refers to, only a structural
move can. That's what makes a layout addressable by a human or a script —
the demo's terminal panel implements `dock <panel> <address> <zone>` as a
direct call to the same `move-panel` action the mouse drag dispatches.

## Resolution order, end to end

```
pointermove
   │
   ├─ 1. edge band?        → dock against the whole workspace
   ├─ 2. hit-test          → topmost float, else the smallest/deepest leaf
   ├─ 3. compass override? → magnetic, confidence = 1
   ├─ 4. inferZone()       → Voronoi partition, normalised
   └─ 5. previewRect()     → exact resulting geometry → ghost outline
pointerup
   └─ one dispatch: detach the panel, then attach it at the resolved target
```

`SpatialTracker` (`toolkit/SpatialTracker.js`) is what makes step 2 cheap: a
`ResizeObserver`-backed cache of every dockable surface's `getBoundingClientRect()`,
refreshed passively and read as plain numbers during the drag — no React
re-render is needed to hit-test at pointer frequency.

## What stayed the same

The reducer's contract — a panel exists in exactly one place, so every move
is `detach` then `attach` — carried over unchanged from the original design
and is what keeps tile→float, float→tab, and tab→split from needing separate
code paths.
