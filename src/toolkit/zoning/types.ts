import React from 'react';
import { Panel, ZoneType } from '../types';
import { PanelDragEvent } from '../touchSlop';

/**
 * Common properties passed to all zoning engine implementations.
 */
export interface ZoningComponentProps {
  panels: Panel[];
  leftWidth?: number;
  rightWidth?: number;
  bottomHeight?: number;
  draggedPanel?: Panel | null;
  resizingZone?: 'left' | 'right' | 'bottom' | null;
  focusedPanelId?: string | null;

  onStartResizing?: (e: PanelDragEvent, zone: 'left' | 'right' | 'bottom') => void;
  onPanelDragStart?: (e: PanelDragEvent, panel: Panel) => void;
  onDropToZone?: (zone: ZoneType) => void;
  onDockFloatingPanel?: (id: string, zone: ZoneType) => void;
  onUndockPanel?: (id: string, clientX?: number, clientY?: number, width?: number, height?: number) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onClosePanel?: (id: string) => void;
  onUpdatePanel?: (id: string, updates: Partial<Panel>) => void;
  onPanelContextMenu?: (e: React.MouseEvent, panel: Panel) => void;
}

/**
 * Orientation for spatial splits.
 */
export type ZoningOrientation = 'horizontal' | 'vertical';

/**
 * Proportional split layout node for hierarchical addressable zoning.
 */
export interface ZoningSplit {
  id: string;
  orientation: ZoningOrientation;
  ratio: number; // 0.0 to 1.0 (relative weight of primary child)
  firstChildId: string;
  secondChildId: string;
}

/**
 * Addressable leaf or branch node in hierarchical layout trees.
 */
export interface ZoningLayoutNode {
  id: string;
  type: 'leaf' | 'split';
  panelId?: string;
  split?: ZoningSplit;
  children?: ZoningLayoutNode[];
}
