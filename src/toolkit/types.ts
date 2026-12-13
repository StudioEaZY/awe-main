import React from 'react';
import {
  CorePanelBlueprint,
  CorePanelDescriptor,
  FloatingPosition,
  HeaderVariant,
  PanelCollapseSpec,
  PanelShapeSpec,
  PanelSizingSpec,
  PanelVariant,
  SeamGrid,
  ZoneType,
  WorkspaceEvent,
  EventHandler,
} from './engine/types';

import type {
  PopoutCloseBehavior,
  FloatingMode,
  PopoutFloatingBehavior,
} from '../../packages/awe-core/src/types';

export type {
  ZoneType,
  PanelVariant,
  HeaderVariant,
  FloatingPosition,
  SeamGrid,
  WorkspaceEvent,
  EventHandler,
  PanelSizingSpec,
  PanelShapeSpec,
  PanelCollapseSpec,
  CorePanelBlueprint,
  PopoutCloseBehavior,
  FloatingMode,
  PopoutFloatingBehavior,
};

export interface PanelDescriptor extends CorePanelDescriptor {
  // React Component injection / slot model (UI adapter extension over CorePanelDescriptor)
  component?: React.ComponentType<any> | React.ReactNode;
  headerComponent?: React.ComponentType<any> | React.ReactNode | ((props: any) => React.ReactNode);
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
