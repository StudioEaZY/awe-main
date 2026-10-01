import React from 'react';
import { useWorkspace, useDragState } from './WorkspaceContext.jsx';
import { getPanelDef } from './PanelRegistry.js';
import { COMPASS_BTN } from './constants.js';

const ARROWS = { center: '▣', left: '◧', right: '◨', top: '⬒', bottom: '⬓' };
const LABEL = {
  center: 'Group as tab', left: 'Split left', right: 'Split right',
  top: 'Split above', bottom: 'Split below',
};

function Compass({ rect, zone, magnetic }) {
  const scale = Math.min(1, Math.min(rect.width, rect.height) / 190);
  const b = COMPASS_BTN * scale;
  const gap = b * 1.05;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const cell = (z, ox, oy) => (
    <div
      key={z}
      className={`awe-compass-btn${zone === z ? ' is-on' : ''}`}
      style={{
        width: b, height: b,
        left: cx + ox - b / 2,
        top: cy + oy - b / 2,
        fontSize: b * 0.46,
      }}
    >
      {ARROWS[z]}
    </div>
  );
  return (
    <div className={`awe-compass${magnetic ? ' is-magnetic' : ''}`}>
      {cell('center', 0, 0)}
      {cell('left', -gap, 0)}
      {cell('right', gap, 0)}
      {cell('top', 0, -gap)}
      {cell('bottom', 0, gap)}
    </div>
  );
}

export default function DropOverlay() {
  const { state, rootRef } = useWorkspace();
  const { drag } = useDragState();
  if (!drag) return null;

  const panel = state.panels[drag.panelId];
  const def = panel ? getPanelDef(panel.type) : null;
  const drop = drag.drop;
  const rootRect = rootRef.current ? rootRef.current.getBoundingClientRect() : null;

  const ghost = drop && drop.rect ? drop.rect : null;
  const verdict = !drop ? 'Release to float'
    : drop.kind === 'edge' ? `Dock to ${drop.edge} edge of the workspace`
      : drop.kind === 'float-tab' ? 'Group into this window'
        : drop.kind === 'float' ? 'Release to float as its own window'
          : LABEL[drop.zone];

  return (
    <div className="awe-overlay">
      {rootRect && (
        <div
          className="awe-edge-bands"
          style={{ left: rootRect.left, top: rootRect.top, width: rootRect.width, height: rootRect.height }}
        >
          {['left', 'right', 'top', 'bottom'].map((e) => (
            <span key={e} className={`awe-band awe-band-${e}${drop && drop.edge === e ? ' is-on' : ''}`} />
          ))}
        </div>
      )}

      {ghost && (
        <div
          className={`awe-ghost${drop.kind === 'edge' ? ' is-edge' : ''}${drop.zone === 'center' || drop.kind === 'float-tab' ? ' is-tab' : ''}`}
          style={{ left: ghost.left, top: ghost.top, width: ghost.width, height: ghost.height }}
        >
          <span className="awe-ghost-size">
            {Math.round(ghost.width)} × {Math.round(ghost.height)}
          </span>
        </div>
      )}

      {drop && drop.kind === 'leaf' && drop.hostRect && (
        <Compass rect={drop.hostRect} zone={drop.zone} magnetic={drop.magnetic} />
      )}

      <div className="awe-drag-proxy" id="awe-drag-proxy">
        <span className="awe-tab-glyph">{def ? def.glyph : '▣'}</span>
        <span>{panel ? panel.title : 'Panel'}</span>
        <em>{verdict}</em>
      </div>
    </div>
  );
}
