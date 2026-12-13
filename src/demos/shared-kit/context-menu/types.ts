import React from 'react';
import { Panel, ZoneType, HeaderVariant, PanelVariant } from '../../../toolkit/types';
import { PanelGripType } from '../../../toolkit/GripRegistry';

/**
 * ContextMenuActions
 * Callback interface providing windowing, layout, and lifecycle actions to context menus.
 * Designed to be generic and uncoupled from any domain-specific application logic.
 */
export interface ContextMenuActions {
  onUndock?: (id: string, x?: number, y?: number, width?: number, height?: number) => void;
  onDock?: (id: string, zone: ZoneType) => void;
  onRestore?: (id: string) => void;
  isPopout?: boolean;
  onToggleFullScreen?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onToggleCollapse?: (id: string, opts?: { deep?: boolean }) => void;
  onClose?: (id: string) => void;
  onUpdatePanel?: (id: string, updates: Partial<Panel>) => void;
  onCreatePanel?: (config: Partial<Panel> & { title: string; type: string }) => Panel | void;
  onOpenRegistry?: () => void;
  onOpenRegistryManager?: () => void;
  onResetLayout?: () => void;
  onHelp?: (panel: Panel) => void;
  onLog?: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

/**
 * PanelDynamicProfileDef
 * Optional data-driven profile definition for dynamic workspace or panel view switching.
 */
export interface PanelDynamicProfileDef {
  id: string;
  label: string;
}

/**
 * MenuItemDef
 * Universal definition for a context menu entry, submenu, toggle, slider, or custom action.
 */
export interface MenuItemDef {
  id: string;
  label: string;
  icon?: string;
  shortcut?: string;
  section?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  dividerAfter?: boolean;
  onClick?: () => void;
  subitems?: MenuItemDef[];
  customRender?: React.ReactNode;
  /**
   * Preferred panel variant if torn off into a floating palette ('standard' | 'core').
   * Defaults to globalContextMenuRegistry.getDefaultVariant().
   */
  tearOffVariant?: 'standard' | 'core';
  /**
   * Preferred header variant if torn off into a floating palette ('unified' | 'default' | 'custom').
   * Defaults to globalContextMenuRegistry.getDefaultHeaderVariant().
   */
  tearOffHeaderVariant?: HeaderVariant;
  /**
   * Layout orientation if torn off into a floating palette ('col' | 'row').
   * Defaults to 'col'.
   */
  tearOffOrientation?: 'col' | 'row';
}

export type ContextMenuItem = MenuItemDef;

/**
 * PanelContextMenuProps
 * Configuration and positioning properties for rendering the desktop context menu.
 */
export interface PanelContextMenuProps {
  panel: Panel;
  x: number;
  y: number;
  actions: ContextMenuActions;
  onCloseMenu: () => void;
  customItems?: MenuItemDef[];
  /**
   * Visual grip texture to use for submenu tear-off handles.
   * Defaults to globalContextMenuRegistry.getDefaultGripType().
   */
  submenuGripType?: PanelGripType;
  /**
   * Default panel role for torn-off submenu palettes ('standard' | 'core').
   * Defaults to globalContextMenuRegistry.getDefaultVariant().
   */
  defaultTearOffVariant?: 'standard' | 'core';
  /**
   * Default header variant for torn-off submenu palettes ('unified' | 'default' | 'custom').
   * Defaults to globalContextMenuRegistry.getDefaultHeaderVariant().
   */
  defaultTearOffHeaderVariant?: HeaderVariant;
}

/**
 * UsePanelContextMenuOptions
 * Optional customization options passed to the usePanelContextMenu hook.
 */
export interface UsePanelContextMenuOptions {
  /** Gates the built-in context menu stop-gap behind Dev Mode (zero DOM & listeners in production). */
  devMode?: boolean;
  submenuGripType?: PanelGripType;
  defaultTearOffVariant?: 'standard' | 'core';
  defaultTearOffHeaderVariant?: HeaderVariant;
  customItems?: MenuItemDef[];
}
