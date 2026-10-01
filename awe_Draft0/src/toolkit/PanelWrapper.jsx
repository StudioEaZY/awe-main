import React, { useEffect, useRef, useState } from 'react';
import { useWorkspace, useDragState } from './WorkspaceContext.jsx';
import { spatialTracker } from './SpatialTracker.js';
import { getPanelDef } from './PanelRegistry.js';
import TabStrip from './TabStrip.jsx';
import Menu from './Menu.jsx';

/** Renders the contents of one panel instance. Inactive tabs stay mounted but hidden
 *  so scroll positions, caret positions and canvases survive a tab switch. */
export function PanelBody({ panel, isActive }) {
  const def = getPanelDef(panel.type);
  return (
    <div className="awe-panel-body" style={{ display: isActive ? 'flex' : 'none' }} data-panel={panel.id}>
      {def && def.render
        ? def.render({ panel })
        : <div className="awe-empty">No renderer registered for “{panel.type}”.</div>}
    </div>
  );
}

export default function PanelWrapper({ node }) {
  const { state, api, dispatch, zones } = useWorkspace();
  const { drag } = useDragState();
  const ref = useRef(null);
  const [menu, setMenu] = useState(null);

  // Register geometry so the drag controller can hit-test without re-rendering.
  useEffect(() => spatialTracker.register(node.id, ref.current, 'leaf', { kind: 'leaf' }), [node.id]);

  const activePanelId = node.tabs[node.active];
  const isFocused = state.focus && node.tabs.includes(state.focus);
  const address = zones[node.id];

  const menuFor = (pid, e) => {
    const panel = state.panels[pid];
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        { header: panel.title },
        { label: 'Split right', hint: '→', run: () => api.createPanel(panel.type, { kind: 'leaf', leafId: node.id, zone: 'right' }) },
        { label: 'Split down', hint: '↓', run: () => api.createPanel(panel.type, { kind: 'leaf', leafId: node.id, zone: 'bottom' }) },
        { separator: true },
        {
          label: 'Float this panel',
          run: () => {
            const r = ref.current.getBoundingClientRect();
            api.tearOff(pid, { x: r.left + 40, y: r.top + 40, w: Math.min(560, r.width), h: Math.min(400, r.height) });
          },
        },
        { label: 'Close others', disabled: node.tabs.length < 2, run: () => node.tabs.filter((t) => t !== pid).forEach(api.closePanel) },
        { separator: true },
        { label: 'Close panel', hint: 'Middle-click', run: () => api.closePanel(pid) },
      ],
    });
  };

  if (node.tabs.length === 0) {
    return (
      <div className="awe-leaf is-empty" ref={ref} data-leaf={node.id}>
        <div className="awe-empty-dock">
          <strong>Empty zone {address}</strong>
          <span>Drag a panel here, or add one from the toolbar.</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`awe-leaf${isFocused ? ' is-focused' : ''}`} ref={ref} data-leaf={node.id}
      onPointerDown={() => { if (activePanelId && state.focus !== activePanelId) api.focusPanel(activePanelId); }}>
      <TabStrip
        surfaceId={node.id}
        tabs={node.tabs}
        active={node.active}
        address={address}
        onContext={(e, pid) => menuFor(pid, e)}
        extra={(
          <button
            type="button"
            className="awe-icon-btn"
            title="Panel actions"
            onClick={(e) => menuFor(activePanelId, e)}
          >
            ⋯
          </button>
        )}
      />
      <div className="awe-leaf-content">
        {node.tabs.map((pid, i) => {
          const panel = state.panels[pid];
          if (!panel) return null;
          return <PanelBody key={pid} panel={panel} isActive={i === node.active} />;
        })}
      </div>
      {drag && drag.drop && drag.drop.leafId === node.id && <div className="awe-leaf-hot" />}
      {menu && <Menu {...menu} onClose={() => setMenu(null)} />}
    </div>
  );
}
