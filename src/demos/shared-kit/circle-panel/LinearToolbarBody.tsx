import React from 'react';
import { CircleRadialItem } from './types';
import { Icon } from '../iconRegistry';
import { globalCommandRegistry } from '../../../toolkit/CommandRegistry';

export interface LinearToolbarBodyProps {
  items: CircleRadialItem[];
  orientation?: 'horizontal' | 'vertical';
  onItemClick?: (item: CircleRadialItem) => void;
  className?: string;
}

/**
 * LinearToolbarBody (Toolkit Extended)
 * Adaptive docked view for circular radial panels.
 * 
 * When a circular panel is docked into a layout split or tabbed node, this component
 * seamlessly renders its items in a clean, rectangular toolbar strip so that no
 * dead space or awkward clipped corners appear inside rectangular grid cells.
 */
export const LinearToolbarBody: React.FC<LinearToolbarBodyProps> = ({
  items,
  orientation = 'horizontal',
  onItemClick,
  className = '',
}) => {
  const isVertical = orientation === 'vertical';

  const handleItemPress = (e: React.MouseEvent, item: CircleRadialItem) => {
    e.stopPropagation();
    if (item.disabled) return;

    if (item.action) {
      item.action();
    } else if (item.commandId) {
      globalCommandRegistry.execute(item.commandId);
    }

    if (onItemClick) {
      onItemClick(item);
    }
  };

  return (
    <div
      className={`p-2 flex ${
        isVertical ? 'flex-col gap-1.5 overflow-y-auto' : 'flex-row flex-wrap gap-1.5 overflow-x-auto'
      } items-center select-none w-full h-full bg-neutral-900 text-neutral-300 ${className}`}
    >
      {items.map((item) => {
        const isActive = Boolean(item.isActive);

        return (
          <button
            key={item.id}
            type="button"
            onClick={(e) => handleItemPress(e, item)}
            disabled={item.disabled}
            title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer shrink-0 border ${
              isActive
                ? 'bg-sky-500/20 text-sky-400 border-sky-500/50'
                : 'bg-neutral-800 hover:bg-neutral-750 text-neutral-300 hover:text-white border-neutral-700/60'
            } ${item.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
          >
            {typeof item.icon === 'string' ? (
              <Icon name={item.icon} size={14} />
            ) : item.icon ? (
              <item.icon size={14} />
            ) : null}

            <span className="truncate max-w-[120px]">{item.label}</span>

            {item.shortcut && (
              <kbd className="ml-1 text-[9px] font-mono text-neutral-500 uppercase">
                {item.shortcut}
              </kbd>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default LinearToolbarBody;
