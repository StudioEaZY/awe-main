import React from 'react';
import { Panel } from '../../toolkit/types';
import { CollapseManager } from '../../toolkit/CollapseManager';

export interface CollapseLineProps {
  panel: Panel;
  onRestore: () => void;
  className?: string;
}

/**
 * CollapseLine (Toolkit Extended)
 * Variant i: Sleek accent line with on-hover highlight / shimmer animation and click-to-restore.
 *
 * Behaviors:
 * 1. Adapts orientation: Renders vertical line for column orientation, horizontal line for row orientation.
 * 2. Tactile Shimmer: Glowing pulse on hover with accent illumination.
 * 3. Restore Trigger: Single click instantly restores the panel back to its uncollapsed geometry.
 */
export const CollapseLine: React.FC<CollapseLineProps> = ({
  panel,
  onRestore,
  className = '',
}) => {
  const orientation = CollapseManager.getOrientation(panel);
  const isVertical = orientation === 'col';

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onRestore();
      }}
      title={`Click to restore ${panel.title || 'Panel'}`}
      className={`group relative flex items-center justify-center cursor-pointer select-none transition-all duration-200 ${
        isVertical
          ? 'w-1.5 h-full min-h-[40px] hover:w-2.5'
          : 'h-1.5 w-full min-w-[40px] hover:h-2.5'
      } bg-neutral-200/80 dark:bg-neutral-800/80 hover:bg-sky-500 dark:hover:bg-sky-400 rounded-full shadow-sm hover:shadow-sky-500/50 ${className}`}
    >
      {/* Subtle indicator bar */}
      <div
        className={`bg-neutral-400 dark:bg-neutral-500 group-hover:bg-white rounded-full transition-colors ${
          isVertical ? 'w-0.5 h-4' : 'h-0.5 w-4'
        }`}
      />
    </div>
  );
};

export default CollapseLine;
