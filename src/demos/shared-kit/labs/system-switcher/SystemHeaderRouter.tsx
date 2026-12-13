import React from 'react';
import { Panel } from '../../../../toolkit/types';
import { PanelDragEvent } from '../../../../toolkit/touchSlop';
import {
  UnifiedDesktopHeader,
  UnifiedCoreHeader,
  UnifiedWindowHeader,
  DecoupledDesktopHeader,
  DecoupledCoreHeader,
  DecoupledWindowHeader,
  TabFirstDesktopHeader,
} from '../../headers/variants';

export type PanelSystemMode = 'system1' | 'system2' | 'system3';

export interface SystemHeaderRouterProps {
  systemMode: PanelSystemMode;
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onUpdatePanel?: (id: string, updates: Partial<Panel>) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  onAddTab?: (id: string) => void;
  isFloating?: boolean;
  className?: string;
}

/**
 * SystemHeaderRouter (Toolkit Extended Labs)
 * Developer testing router for live switching between System 1, 2, and 3.
 * Kept strictly in labs/system-switcher since production apps select a specific
 * header variant directly rather than needing a dynamic switcher router.
 */
export const SystemHeaderRouter: React.FC<SystemHeaderRouterProps> = ({
  systemMode,
  panel,
  onClose,
  onToggleFullScreen,
  onToggleCollapse,
  onContextMenu,
  onUpdatePanel,
  onDockDragStart,
  onAddTab,
  isFloating = false,
  className = '',
}) => {
  const isCore = panel.variant === 'core';
  const isWindow = panel.variant === 'window';

  // 1. System 1 (Unified Desktop: EaZY Default)
  if (systemMode === 'system1') {
    if (isCore) {
      return (
        <UnifiedCoreHeader
          panel={panel}
          onClose={onClose}
          onToggleFullScreen={onToggleFullScreen}
          onContextMenu={onContextMenu}
          className={className}
          isFloating={isFloating}
        />
      );
    }
    if (isWindow) {
      return (
        <UnifiedWindowHeader
          panel={panel}
          onClose={onClose}
          onToggleFullScreen={onToggleFullScreen}
          onContextMenu={onContextMenu}
          className={className}
          isFloating={isFloating}
        />
      );
    }
    return (
      <UnifiedDesktopHeader
        panel={panel}
        onClose={onClose}
        onToggleFullScreen={onToggleFullScreen}
        onToggleCollapse={onToggleCollapse}
        onContextMenu={onContextMenu}
        onUpdatePanel={onUpdatePanel}
        onDockDragStart={onDockDragStart}
        className={className}
        isFloating={isFloating}
      />
    );
  }

  // 2. System 2 (Decoupled Multi-Tier)
  if (systemMode === 'system2') {
    if (isCore) {
      return (
        <DecoupledCoreHeader
          panel={panel}
          onClose={onClose}
          onToggleFullScreen={onToggleFullScreen}
          onContextMenu={onContextMenu}
          className={className}
          isFloating={isFloating}
        />
      );
    }
    if (isWindow) {
      return (
        <DecoupledWindowHeader
          panel={panel}
          onClose={onClose}
          onToggleFullScreen={onToggleFullScreen}
          onContextMenu={onContextMenu}
          className={className}
          isFloating={isFloating}
        />
      );
    }
    return (
      <DecoupledDesktopHeader
        panel={panel}
        onClose={onClose}
        onToggleFullScreen={onToggleFullScreen}
        onToggleCollapse={onToggleCollapse}
        onContextMenu={onContextMenu}
        onDockDragStart={onDockDragStart}
        className={className}
        isFloating={isFloating}
      />
    );
  }

  // 3. System 3 (Tab-First Stacking)
  return (
    <TabFirstDesktopHeader
      panel={panel}
      onClose={onClose}
      onToggleFullScreen={onToggleFullScreen}
      onContextMenu={onContextMenu}
      onAddTab={onAddTab}
      onDockDragStart={onDockDragStart}
      className={className}
      isFloating={isFloating}
    />
  );
};

export default SystemHeaderRouter;
