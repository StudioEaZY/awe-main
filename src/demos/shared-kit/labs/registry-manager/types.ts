import React from 'react';
import { CommandDef, CommandRegistry } from '../../../../toolkit/CommandRegistry';
import { PanelRegistry } from '../../../../toolkit/PanelRegistry';
import { Panel } from '../../../../toolkit/types';
import { PanelDragEvent } from '../../../../toolkit/touchSlop';

export type RegistryLook = 'classic' | 'grid' | 'studio';

/**
 * ToolbarActionItemDef
 * Generic descriptor for draggable toolbar action clusters and custom tool widgets.
 */
export interface ToolbarActionItemDef {
  id: string;
  title: string;
  category: string;
  renderControls: () => React.ReactNode;
  commandId?: string;
}

/**
 * RegistryManagerPanelProps
 * Unified props interface supporting both floating overlay window and in-tree docked workspace panel usage.
 * Supports pluggable custom command/panel registries and optional subscription gating for zero idle footprint.
 */
export interface RegistryManagerPanelProps {
  isOpen?: boolean;
  isFloating?: boolean;
  title?: string;
  defaultLook?: RegistryLook;
  showLookSwitcher?: boolean;
  /** Optional custom CommandRegistry instance (defaults to globalCommandRegistry) */
  commandRegistry?: CommandRegistry;
  /** Optional custom PanelRegistry instance (defaults to globalPanelRegistry) */
  panelRegistry?: PanelRegistry;
  /** Subscription active gate (defaults to isOpen ?? true). When false, zero event listeners or memory subscriptions are attached */
  enabled?: boolean;
  onClose?: () => void;
  onDockDragStart?: (e: PanelDragEvent | React.MouseEvent, panel: Panel) => void;
  onCreatePalette?: (title: string, commands: CommandDef[]) => void;
  onExecuteCommand?: (command: CommandDef) => void;
  onResetToolbar?: () => void;
  onTogglePanel?: (panelType: string, active: boolean) => void;
  onLog?: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
  /** Explicit callback to register preset demo / tool commands on user trigger */
  onLoadPresets?: () => void;
  activePanelId?: string;
  initialTab?: 'tools' | 'toolbar' | 'panels';
  /** Optional custom toolbar action items (allows domain apps / demos to inject specialized widgets) */
  toolbarActionItems?: ToolbarActionItemDef[];
}

/** Backwards compatibility alias for modal usage */
export type RegistryManagerModalProps = RegistryManagerPanelProps;
