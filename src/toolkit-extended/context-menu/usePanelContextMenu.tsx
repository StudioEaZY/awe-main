import React, { useState } from 'react';
import { Panel } from '../../toolkit/types';
import { ContextMenuActions, UsePanelContextMenuOptions } from './types';
import { PanelContextMenuView } from './PanelContextMenuView';

/**
 * State Hook for Managing Context Menu Mount and Actions
 * Provides event handlers, closure mechanics, and the managed Portal component.
 */
export function usePanelContextMenu(
  actions: ContextMenuActions,
  options?: UsePanelContextMenuOptions
) {
  const [contextMenuState, setContextMenuState] = useState<{
    panel: Panel;
    x: number;
    y: number;
  } | null>(null);

  const handlePanelContextMenu = (e: React.MouseEvent, panel: Panel) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenuState({
      panel,
      x: e.clientX,
      y: e.clientY,
    });
  };

  const closeContextMenu = () => {
    setContextMenuState(null);
  };

  const ContextMenuPortal = contextMenuState ? (
    <PanelContextMenuView
      panel={contextMenuState.panel}
      x={contextMenuState.x}
      y={contextMenuState.y}
      actions={actions}
      onCloseMenu={closeContextMenu}
      customItems={options?.customItems}
      submenuGripType={options?.submenuGripType}
      defaultTearOffVariant={options?.defaultTearOffVariant}
      defaultTearOffHeaderVariant={options?.defaultTearOffHeaderVariant}
    />
  ) : null;

  return {
    contextMenuState,
    handlePanelContextMenu,
    closeContextMenu,
    ContextMenuPortal,
  };
}
