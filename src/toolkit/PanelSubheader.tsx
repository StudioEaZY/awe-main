import React from 'react';
import { Panel } from './types';

export interface PanelSubheaderProps {
  panel: Panel;
  className?: string;
  children?: React.ReactNode;
  orientation?: 'row' | 'col';
}

/**
 * Baremetal PanelSubheader Primitive
 *
 * Part of the 5-primitive panel anatomy:
 * 1. Titlebar (window drag + controls)
 * 2. Header (tabs, inactive by default until stacked/toggled)
 * 3. Subheader (menus, handles, and cores; sits below header/titlebar)
 * 4. Handle (docking trigger hotspot, NOT undock)
 * 5. Body (content box + inward drop zones for Core)
 *
 * Provides a dedicated container for secondary panel chrome, tool strips,
 * menus, or contextual docking handles.
 */
export const PanelSubheader: React.FC<PanelSubheaderProps> = ({
  panel,
  className = '',
  children,
  orientation = 'col',
}) => {
  const isRow = orientation === 'row';

  return (
    <div
      data-primitive="panel-subheader"
      data-panel-id={panel.id}
      className={`flex ${
        isRow ? 'flex-col w-auto h-full border-r' : 'flex-row w-full h-auto border-b'
      } border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-[#181818] items-center px-1.5 py-0.5 select-none shrink-0 ${className}`}
    >
      {children}
    </div>
  );
};

export default PanelSubheader;
