import React, { useRef } from 'react';
import PanelWrapper from './PanelWrapper.jsx';
import Splitter from './Splitter.jsx';

/**
 * Renders the tiling tree.
 *
 * Children are sized with `flex-grow: weight; flex-basis: 0`, so the split ratios
 * survive any container size — resize the browser and every column keeps its share
 * instead of the centre getting crushed, which is what fixed pixel columns do.
 * `min-width/height: 0` is load-bearing: without it flex children refuse to shrink
 * below their content and the whole layout stops being fluid.
 */
export default function DockZone({ node }) {
  const ref = useRef(null);

  if (!node) return null;
  if (node.type === 'leaf') return <PanelWrapper node={node} />;

  const horizontal = node.dir === 'row';
  return (
    <div
      className={`awe-split awe-split-${node.dir}`}
      ref={ref}
      data-split={node.id}
      style={{ flexDirection: horizontal ? 'row' : 'column' }}
    >
      {node.children.map((child, i) => (
        <React.Fragment key={child.id}>
          <div
            className="awe-slot"
            data-awe-node={child.id}
            style={{
              flexGrow: node.sizes[i],
              flexBasis: 0,
              minWidth: 0,
              minHeight: 0,
              display: 'flex',
            }}
          >
            <DockZone node={child} />
          </div>
          {i < node.children.length - 1 && (
            <Splitter node={node} index={i} containerRef={ref} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
