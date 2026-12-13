import React, { useCallback, useEffect, useState } from 'react';
import { Panel } from '../../../toolkit/types';
import { ContextMenuActions, UsePanelContextMenuOptions } from './types';
import { PanelContextMenuView } from './PanelContextMenuView';

let loggedDevContextMenuNotice = false;
const noopContextMenu = () => {};

/**
 * State Hook for Managing Context Menu Mount and Actions (Zero-Cost Opt-In / Dev Stop-Gap).
 * Mounted by default ONLY when `devMode === true` (defaults to `import.meta.env.DEV`).
 * Returns no-op handlers and `null` Portal in production unless explicitly opted into.
 */
export function usePanelContextMenu(
  actions: ContextMenuActions,
  options?: UsePanelContextMenuOptions
) {
  const isDevMode =
    options?.devMode !== undefined
      ? options.devMode
      : Boolean((import.meta as any)?.env?.DEV);

  const [contextMenuState, setContextMenuState] = useState<{
    panel: Panel;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    if (isDevMode && !loggedDevContextMenuNotice) {
      loggedDevContextMenuNotice = true;
      console.warn(
        '[AWE Dev Stop-Gap] PanelContextMenu is active in devMode. Production builds disable it cleanly (0 DOM, 0 listeners); bind actions via CommandRegistry or custom UI.'
      );
    }
  }, [isDevMode]);

  const handlePanelContextMenu = useCallback(
    (e: React.MouseEvent, panel: Panel) => {
      if (!isDevMode) return;
      e.preventDefault();
      e.stopPropagation();
      setContextMenuState({
        panel,
        x: e.clientX,
        y: e.clientY,
      });
    },
    [isDevMode]
  );

  const closeContextMenu = useCallback(() => {
    setContextMenuState(null);
  }, []);

  if (!isDevMode) {
    return {
      contextMenuState: null,
      handlePanelContextMenu: noopContextMenu as (e: React.MouseEvent, panel: Panel) => void,
      closeContextMenu,
      ContextMenuPortal: null,
    };
  }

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
