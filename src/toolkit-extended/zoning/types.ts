import React from 'react';
import { ZoningComponentProps } from '../../toolkit/zoning/types';

export type { ZoningComponentProps, ZoningOrientation, ZoningSplit, ZoningLayoutNode } from '../../toolkit/zoning/types';

export type ZoningCategory = 'core' | 'operational' | 'template';

export interface ZoningDefinition {
  id: string;
  name: string;
  category: ZoningCategory;
  description: string;
  component: React.ComponentType<ZoningComponentProps>;
  isDefault?: boolean;
  metadata?: {
    author?: string;
    version?: string;
    tags?: string[];
  };
}
