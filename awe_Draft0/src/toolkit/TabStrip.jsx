import React from 'react';
import { useWorkspace, useDragState } from './WorkspaceContext.jsx';
import { getPanelDef } from './PanelRegistry.js';

/**
 * One tab strip serves both tiled leaves and floating viewports — the surface kind
 * only changes which id the activate action is addressed to. Grabbing a tab starts
 * a panel drag, which is what makes "tear off" and "re-dock" the same gesture.
 */
export default function TabStrip({ surfaceId, tabs, active, address, onContext, extra }) {
  const { state, api } = useWorkspace();
  const { beginDrag, drag } = useDragState();

  return (
    <div className="awe-tabs" data-surface={surfaceId}>
      {address && <span className="awe-zone-badge" title="EaZY zone address">{address}</span>}
      <div className="awe-tabs-scroll">
        {tabs.map((pid, i) => {
          const panel = state.panels[pid];
          if (!panel) return null;
          const def = getPanelDef(panel.type) || {};
          const isActive = i === active;
          const isDragging = drag && drag.panelId === pid;
          return (
            <button
              key={pid}
              type="button"
              className={`awe-tab${isActive ? ' is-active' : ''}${isDragging ? ' is-dragging' : ''}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                api.activateTab(surfaceId, i);
                const box = e.currentTarget.getBoundingClientRect();
                beginDrag(e, { panelId: pid, title: panel.title, grabX: e.clientX - box.left });
              }}
              onContextMenu={(e) => { e.preventDefault(); onContext && onContext(e, pid); }}
              onAuxClick={(e) => { if (e.button === 1) api.closePanel(pid); }}
              title={`${panel.title} — drag to dock elsewhere`}
            >
              <span className="awe-tab-glyph">{def.glyph}</span>
              <span className="awe-tab-label">{panel.title}</span>
              <span
                className="awe-tab-close"
                role="button"
                aria-label={`Close ${panel.title}`}
                onPointerDown={(e) => { e.stopPropagation(); }}
                onClick={(e) => { e.stopPropagation(); api.closePanel(pid); }}
              >
                ✕
              </span>
            </button>
          );
        })}
      </div>
      <div className="awe-tabs-actions">{extra}</div>
    </div>
  );
}
