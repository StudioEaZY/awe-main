import React from 'react';
import { Panel } from '../../../toolkit/types';
import { PanelDragEvent } from '../../../toolkit/touchSlop';
import { System1Header, System1CoreHeader, System1WindowHeader } from './system1-unified';
import { System2StandardHeader, System2CoreHeader, System2WindowHeader } from './system2-classic';
import { System3TabFirstHeader } from './system3-tabfirst';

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
 * SystemHeaderRouter (Toolkit Extended)
 * Dynamically switches standard, core, and window panels across the 3 distinct panel systems
 * on demand, while custom/Frankenstein panels preserve their own custom renderers.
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

  // 1. System 1 (Unified Standard Header, Classic Core/Window)
  if (systemMode === 'system1') {
    if (isCore) {
      return (
        <System1CoreHeader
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
        <System1WindowHeader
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
      <System1Header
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

  // 2. System 2 (Decoupled Classic Titlebar + Subheader across all panels)
  if (systemMode === 'system2') {
    if (isCore) {
      return (
        <System2CoreHeader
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
        <System2WindowHeader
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
      <System2StandardHeader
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

  // 3. System 3 (Tab-First Stacking & Latent Groups)
  return (
    <System3TabFirstHeader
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
