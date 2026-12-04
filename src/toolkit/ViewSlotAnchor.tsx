import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Panel } from './types';
import { SplitDirection } from './engine/types';
import { useWorkspace } from './WorkspaceContext';

export interface ViewSlotAnchorProps {
  readonly viewId: string;
  readonly panel: Panel;
  readonly isFloating?: boolean;
  readonly visible?: boolean;
  readonly className?: string;
}

function resolveSlotZIndex(
  panel: Panel,
  isFloating: boolean,
  panels: readonly Panel[],
  draggedPanelId?: string | null
): number {
  if (panel.isFullScreen) return 9001;

  const byId = new Map<string, Panel>();
  for (let i = 0; i < panels.length; i++) {
    byId.set(panels[i].id, panels[i]);
  }

  let cur: Panel | undefined = panel;
  let root: Panel = panel;
  let isDraggedAncestor = false;
  let guard = 0;
  while (cur && guard < 32) {
    if (draggedPanelId && cur.id === draggedPanelId) {
      isDraggedAncestor = true;
    }
    root = cur;
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    guard++;
  }

  if (isDraggedAncestor) {
    // Tier 6: Drag HUD (800-899), matching FloatingWindow drag ghost (820)
    return 820;
  }

  if (isFloating || panel.zone === 'floating' || root.zone === 'floating') {
    const rawZ = root.floatingPos?.zIndex ?? panel.floatingPos?.zIndex ?? 600;
    return Math.max(500, Math.min(699, rawZ));
  }

  // Tier 1: Docked Panels (10-99)
  return 15;
}

function resolvePassiveOrientation(panel: Panel): SplitDirection | undefined {
  if (panel.zone === 'top' || panel.zone === 'bottom') return 'row';
  if (panel.zone === 'left' || panel.zone === 'right') return 'col';
  return undefined;
}

/**
 * Lightweight DOM anchor rendered inside PanelBody when PersistentViewHost is active.
 * Measures and reports the slot's live bounding rect and visibility to ViewLifetimeManager.
 */
export const ViewSlotAnchor: React.FC<ViewSlotAnchorProps> = ({
  viewId,
  panel,
  isFloating = false,
  visible = true,
  className = '',
}) => {
  const anchorRef = useRef<HTMLDivElement>(null);
  const { viewLifetimeManager, panels, draggedPanel } = useWorkspace();

  const zIndex = resolveSlotZIndex(panel, isFloating, panels, draggedPanel?.id);
  const suggestedOrientation = resolvePassiveOrientation(panel);

  useLayoutEffect(() => {
    const el = anchorRef.current;
    if (!el || !viewLifetimeManager) return;

    viewLifetimeManager.registerSlot(viewId, el, {
      panelId: panel.id,
      visible,
      zIndex,
      isFloating: isFloating || panel.zone === 'floating',
      depth: panel.parentId ? 1 : 0,
      suggestedOrientation,
    });

    return () => {
      viewLifetimeManager.unregisterSlot(viewId, el);
    };
  }, [viewId, viewLifetimeManager]);

  useEffect(() => {
    if (!viewLifetimeManager) return;
    viewLifetimeManager.updateSlotMeta(viewId, {
      panelId: panel.id,
      visible,
      zIndex,
      isFloating: isFloating || panel.zone === 'floating',
      depth: panel.parentId ? 1 : 0,
      suggestedOrientation,
    });
  }, [
    viewId,
    panel.id,
    panel.zone,
    panel.parentId,
    panel.floatingPos?.zIndex,
    panel.isFullScreen,
    visible,
    zIndex,
    isFloating,
    suggestedOrientation,
    draggedPanel?.id,
    viewLifetimeManager,
  ]);

  return (
    <div
      ref={anchorRef}
      data-view-slot={viewId}
      data-panel-slot={panel.id}
      className={`w-full h-full min-w-0 min-h-0 relative ${className}`}
    />
  );
};

export default ViewSlotAnchor;
