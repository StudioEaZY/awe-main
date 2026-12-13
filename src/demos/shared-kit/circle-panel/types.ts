import React from 'react';
import { Panel } from '../../../toolkit/types';
import { PanelDragEvent } from '../../../toolkit/touchSlop';

export type CircleHeaderPlacement = 'top' | 'center' | 'frameless';

export interface CircleRadialItem {
  id: string;
  label: string;
  icon?: string | React.ComponentType<{ size?: number; className?: string }>;
  commandId?: string;
  action?: () => void;
  isActive?: boolean;
  disabled?: boolean;
  shortcut?: string;
  badge?: string | number;
  color?: string;
}

export interface CirclePanelProps {
  panel: Panel;
  items?: CircleRadialItem[];
  headerPlacement?: CircleHeaderPlacement;
  touchMode?: boolean; // Defaults to true
  diameter?: number;
  onItemClick?: (item: CircleRadialItem) => void;
  onClose?: (id: string) => void;
  onDockDragStart?: (e: PanelDragEvent) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onContextMenu?: (e: React.MouseEvent, panel: Panel) => void;
  className?: string;
  children?: React.ReactNode;
}
