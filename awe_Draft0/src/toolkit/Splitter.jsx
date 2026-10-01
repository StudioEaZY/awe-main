import React, { useRef } from 'react';
import { useWorkspace } from './WorkspaceContext.jsx';
import { GUTTER, MIN_LEAF_PX } from './constants.js';

/**
 * A gutter between two siblings.
 *
 * While the pointer is down we write flex-grow straight onto the two adjacent DOM
 * nodes — no React, no reflow of the rest of the tree, no flicker. The reducer only
 * hears about it once, on release, so undo/serialisation see a single clean step.
 */
export default function Splitter({ node, index, containerRef }) {
  const { dispatch } = useWorkspace();
  const live = useRef(null);

  const onPointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const container = containerRef.current;
    if (!container) return;
    const horizontal = node.dir === 'row';
    const total = (horizontal ? container.clientWidth : container.clientHeight)
      - GUTTER * (node.children.length - 1);
    const a = container.querySelector(`:scope > [data-awe-node="${node.children[index].id}"]`);
    const b = container.querySelector(`:scope > [data-awe-node="${node.children[index + 1].id}"]`);
    const sizeA = node.sizes[index];
    const sizeB = node.sizes[index + 1];
    const min = MIN_LEAF_PX / Math.max(1, total);
    const start = horizontal ? e.clientX : e.clientY;

    live.current = { delta: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.classList.add(horizontal ? 'awe-col-resizing' : 'awe-row-resizing');

    const onMove = (ev) => {
      const now = horizontal ? ev.clientX : ev.clientY;
      let d = (now - start) / Math.max(1, total);
      d = Math.max(-(sizeA - min), Math.min(sizeB - min, d));
      live.current.delta = d;
      if (a) a.style.flexGrow = String(sizeA + d);
      if (b) b.style.flexGrow = String(sizeB - d);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.classList.remove('awe-col-resizing', 'awe-row-resizing');
      dispatch({ type: 'resize-split', nodeId: node.id, index, delta: live.current.delta, min });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      className={`awe-splitter awe-splitter-${node.dir}`}
      onPointerDown={onPointerDown}
      onDoubleClick={() => dispatch({ type: 'equalize', nodeId: node.id })}
      role="separator"
      aria-orientation={node.dir === 'row' ? 'vertical' : 'horizontal'}
      tabIndex={0}
      title="Drag to re-weight · double-click to even out"
    >
      <span className="awe-splitter-grip" />
    </div>
  );
}
