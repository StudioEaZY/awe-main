import React from 'react';

const TRIES = [
  ['Drag a tab slowly across a panel', 'Watch the compass follow the cursor and the ghost snap between the five outcomes. The status bar prints which zone resolved and how confident the math is.'],
  ['Drop on the centre square', 'The two panels become a tab group. Drop anywhere else and that panel splits along the nearer axis.'],
  ['Drag a tab past the outer edge of the workspace', 'The edge band lights up and the panel docks against the whole layout instead of the panel under the cursor.'],
  ['Drop a tab on empty space outside the dock', 'It tears off into a floating window. Grab any edge or corner to resize it — hold Shift on a corner to keep its aspect ratio.'],
  ['Drag a floating window back toward an edge', 'It snaps back into the tiles. The ⤓ button in its title bar does the same thing without aiming.'],
  ['Drag a gutter, then double-click it', 'Dragging re-weights the two neighbours only. Double-click evens out every child of that split.'],
  ['Resize your browser window', 'Columns keep their proportions. Nothing is stored in pixels.'],
  ['Open the terminal and type zones', 'Every zone address, and what is docked in it. Then dock outliner A1 bottom.'],
  ['Press Ctrl+S', 'The full workspace as JSON — tree, weights, tab order, window rects, z-order. Paste it back to restore.'],
];

export default function TourPanel() {
  return (
    <div className="pv-doc pv-scroll">
      <h2>Things worth trying</h2>
      <dl className="pv-tries">
        {TRIES.map(([t, d]) => (
          <React.Fragment key={t}>
            <dt>{t}</dt>
            <dd>{d}</dd>
          </React.Fragment>
        ))}
      </dl>
      <h3>Keys</h3>
      <ul className="pv-keys">
        <li><kbd>Ctrl</kbd><kbd>K</kbd> add a panel</li>
        <li><kbd>Ctrl</kbd><kbd>S</kbd> workspace JSON</li>
        <li><kbd>Esc</kbd> cancel a drag mid-flight</li>
        <li><kbd>Shift</kbd> lock aspect while resizing a corner</li>
        <li>Middle-click a tab to close it</li>
      </ul>
    </div>
  );
}
