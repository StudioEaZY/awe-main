import React from 'react';

const PARTITION = `┌───────────────────────────────┐
│ ╲            top            ╱ │
│   ╲                       ╱   │
│     ┌───────────────────┐     │
│left │      centre       │right│
│     └───────────────────┘     │
│   ╱                       ╲   │
│ ╱           bottom          ╲ │
└───────────────────────────────┘`;

const PIPELINE = `pointermove
   │
   ├─ 1. edge band?        → dock against the workspace edge
   ├─ 2. hit-test          → topmost float, else smallest leaf
   ├─ 3. compass override? → magnetic, confidence = 1
   ├─ 4. inferZone()       → Voronoi partition, normalised
   └─ 5. previewRect()     → exact resulting geometry → ghost
pointerup
   └─ one dispatch: detach, then attach`;

export default function DocsPanel() {
  return (
    <article className="pv-doc pv-scroll">
      <h2>How the spatial docking system decides</h2>
      <p>
        A drop is a question with five possible answers, asked continuously: group as a tab,
        split left, right, above, or below. The engine answers it with geometry rather than
        with fixed hit strips, which is the difference between docking that feels magnetic and
        docking that feels like aiming at a 4-pixel target.
      </p>

      <h3>The three parts</h3>
      <p>
        <strong>SpatialTracker</strong> keeps a passive cache of where every dockable surface
        sits, refreshed by a ResizeObserver. Nothing re-renders to maintain it, so hit-testing
        at pointer frequency costs a few comparisons and no React work.
      </p>
      <p>
        <strong>Drop inference</strong> partitions the hovered surface into a centre square and
        four triangles, in normalised space, so the feel does not change with panel size:
      </p>
      <pre>{PARTITION}</pre>
      <p>
        <strong>The reducer</strong> turns the resolved intent into one tree mutation. Because
        a panel lives in exactly one place, every move is detach-then-attach — never a matrix
        of special cases for tile-to-float, float-to-tab, tab-to-split.
      </p>

      <h3>Resolution order</h3>
      <pre>{PIPELINE}</pre>

      <h3>Why the compass exists anyway</h3>
      <p>
        Inference is fast but silent. The compass draws the same five answers at the centre of
        whatever you are hovering, highlights the one currently resolved, and takes over when
        your cursor lands inside an arrow. So the loose gesture stays loose, and a deliberate
        one is exact. The ghost rectangle underneath is not an approximation — it is the real
        geometry the layout will take, printed with its pixel dimensions.
      </p>

      <h3>What the tree does differently</h3>
      <ul>
        <li>
          <strong>Nodes, not slots.</strong> There is no <code>left | right | bottom | center</code>
          enum. Any leaf can split along either axis, forever, so four quadrants inside one
          quadrant costs nothing structurally.
        </li>
        <li>
          <strong>Weights, not pixels.</strong> Splits store fractions summing to 1. Resize the
          window and every column keeps its share instead of the centre being crushed.
        </li>
        <li>
          <strong>Flat where it can be.</strong> Dropping left of something already in a row
          inserts a sibling rather than nesting a new split, so a three-column layout is one
          node with three children — and dragging its gutters behaves the way you expect.
        </li>
        <li>
          <strong>Self-healing.</strong> Emptying a leaf prunes it, redistributes its weight to
          its siblings, and collapses any split left with a single child.
        </li>
      </ul>

      <h3>Addresses instead of fractions</h3>
      <p>
        Each node gets a spreadsheet-style address from its position in its own parent —
        columns are letters, rows are numbers, nesting concatenates: <code>B2</code>,{' '}
        <code>C1.3</code>. Local identity means re-weighting a sibling cannot silently change
        what <code>B2</code> refers to. Open the terminal panel and try{' '}
        <code>dock inspector B2 right</code>.
      </p>
    </article>
  );
}
