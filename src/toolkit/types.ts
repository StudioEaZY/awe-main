import React from 'react';

export type ZoneType = 'top' | 'left' | 'right' | 'bottom' | 'center' | 'floating';
export type PanelVariant = 'core' | 'standard' | 'window' | 'app-frame';
export type HeaderVariant = 'default' | 'unified' | 'app-shell' | 'app-frame' | 'custom' | 'none' | (string & {});

export interface FloatingPosition {
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export interface PanelDescriptor {
  id: string;
  type: string; // Registered component type (e.g., 'viewport', 'toolbar', 'explorer', 'app-frame')
  title: string;
  zone: ZoneType;
  
  // Arch Update: Variants, Hierarchy, and Styling
  variant?: PanelVariant;
  headerVariant?: HeaderVariant;
  parentId?: string;
  childrenIds?: string[];

  // Component injection / slot model
  component?: React.ComponentType<any> | React.ReactNode;
  headerComponent?: React.ComponentType<any> | React.ReactNode | ((props: any) => React.ReactNode);

  floatingPos?: FloatingPosition;
  isCollapsed?: boolean;
  collapseMode?: 'header-only' | 'icon-only' | 'line' | 'tab-strip' | 'radial-hub' | 'hidden' | 'custom';
  collapsedSize?: number;
  isFullScreen?: boolean;
  state?: any; // Generic bucket for scoped state
  customContent?: string; // Legacy retro-compatibility
}

export type Panel = PanelDescriptor;

export interface Layout {
  id: string;
  name: string;
  panels: Panel[];
  leftWidth: number;
  rightWidth: number;
  bottomHeight: number;
  isSystem?: boolean;
}

export interface WorkspaceEvent {
  type: string;
  payload?: any;
  sourcePanelId?: string;
}

export type EventHandler = (event: WorkspaceEvent) => void;
