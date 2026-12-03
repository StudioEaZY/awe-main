import React from 'react';
import { Panel } from '../types';
import PanelWrapper from '../PanelWrapper';
import { useWorkspaceActions } from '../WorkspaceContext';
import { ZoningComponentProps } from './types';

/**
 * Filter function to select non-floating root-level panels.
 * Kept at module scope to avoid reallocations on render cycles.
 */
function isRootLayoutCandidate(panel: Panel): boolean {
  return !panel.parentId && panel.zone !== 'floating';
}

/**
 * EaZYZoning: The single Core Baremetal Zoning Engine primitive.
 * 
 * Implements addressable node-based layout rooted in an App Frame or top-level container,
 * with inward docking active on Core panel bodies.
 */
export default function EaZYZoning(props: ZoningComponentProps) {
  const actions = useWorkspaceActions();
  const panels = props.panels;
  
  // AppFrame invariant: If an app-frame exists, it is the sole root shell container
  const appFrame = panels.find((p) => p.type === 'app-frame' || p.variant === 'app-frame');
  const rootPanels = appFrame
    ? [appFrame]
    : panels.filter(isRootLayoutCandidate);

  return (
    <div className="flex-1 w-full h-full relative flex min-h-0 min-w-0">
      {rootPanels.map((panel) => (
        <div key={panel.id} className="awe-leaf flex-1 w-full h-full relative min-h-0 min-w-0">
          <PanelWrapper
            panel={panel}
            onClose={props.onClosePanel ?? actions.onClosePanel}
            onUndock={props.onUndockPanel ?? actions.onUndockPanel}
            onToggleFullScreen={props.onToggleFullScreen ?? actions.onToggleFullScreen}
            onToggleCollapse={props.onToggleCollapse ?? actions.onToggleCollapse}
            onPopout={props.onPopout ?? actions.onPopout}
            onDragStart={panel.type === 'app-frame' ? undefined : (props.onPanelDragStart ?? actions.onPanelDragStart)}
          />
        </div>
      ))}
    </div>
  );
}
