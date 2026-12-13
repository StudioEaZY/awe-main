import React from 'react';
import { Panel } from '../../../toolkit/types';
import { globalGripRegistry, PanelGripType } from '../../../toolkit/GripRegistry';
import { globalContextMenuRegistry } from '../ContextMenuRegistry';

/**
 * Submenu Tear-off Grip Component
 * Renders the tactile desktop handle at the top of submenus using the engine's GripRegistry.
 * On hover highlights; on click tears off the submenu into an independent floating palette.
 * Uses zero-overhead SVG pattern tiling for instant, layout-lag-free rendering.
 */
export const SubmenuTearOffHandle: React.FC<{
  title: string;
  onTearOff: () => void;
  gripType?: PanelGripType;
  panel: Panel;
}> = ({ title, onTearOff, gripType, panel }) => {
  const effectiveGrip = gripType || globalContextMenuRegistry.getDefaultGripType();

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onTearOff();
      }}
      title={`Click to tear off "${title}" as floating panel`}
      className="flex items-center justify-center h-4 w-full px-2 bg-neutral-900/90 hover:bg-sky-900/40 border-b border-neutral-800 text-neutral-400 hover:text-sky-300 transition-colors cursor-grab active:cursor-grabbing select-none group"
    >
      {globalGripRegistry.renderGrip(panel, {
        panel,
        orientation: 'horizontal',
        explicitType: effectiveGrip,
        dotSize: 2,
        dotGap: 4,
        fullWidthPadding: 8,
      })}
    </div>
  );
};
