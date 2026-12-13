import React from 'react';
import { CircleRadialItem } from './types';
import { computeRadialDistribution } from './circleMath';
import { Icon } from '../iconRegistry';
import { globalCommandRegistry } from '../../../toolkit/CommandRegistry';

export interface CircleRadialBodyProps {
  items: CircleRadialItem[];
  diameter: number;
  onItemClick?: (item: CircleRadialItem) => void;
  className?: string;
  buttonSize?: number;
  centerReservedRadius?: number;
}

/**
 * CircleRadialBody (Toolkit Extended)
 * Renders items uniformly distributed along the circle circumference ($360^\circ / N$).
 * Calculates coordinates with subpixel precision and renders touch-friendly action targets.
 */
export const CircleRadialBody: React.FC<CircleRadialBodyProps> = ({
  items,
  diameter,
  onItemClick,
  className = '',
  buttonSize = 40,
}) => {
  const center = diameter / 2;
  // Radius accounts for button half-size and container padding
  const radius = Math.max(30, center - (buttonSize / 2) - 10);
  const positions = computeRadialDistribution(items.length, center, center, radius);

  const handleItemPress = (e: React.MouseEvent | React.PointerEvent, item: CircleRadialItem) => {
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
      style={{
        width: `${diameter}px`,
        height: `${diameter}px`,
      }}
      className={`relative rounded-full select-none ${className}`}
    >
      {/* Decorative concentric SVG orbit track */}
      <svg
        width={diameter}
        height={diameter}
        className="absolute inset-0 pointer-events-none opacity-40"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="3 3"
          className="text-neutral-600"
        />
      </svg>

      {/* Radial action targets */}
      {items.map((item, index) => {
        const pos = positions[index];
        if (!pos) return null;

        const left = pos.x - buttonSize / 2;
        const top = pos.y - buttonSize / 2;
        const isActive = Boolean(item.isActive);

        return (
          <button
            key={item.id}
            type="button"
            style={{
              width: `${buttonSize}px`,
              height: `${buttonSize}px`,
              left: `${left}px`,
              top: `${top}px`,
            }}
            onClick={(e) => handleItemPress(e, item)}
            onPointerDownCapture={(e) => {
              // Stop pointer event from bubbling into window drag
              e.stopPropagation();
            }}
            disabled={item.disabled}
            title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
            className={`absolute z-10 flex flex-col items-center justify-center rounded-full transition-all duration-150 cursor-pointer touch-manipulation active:scale-90 ${
              isActive
                ? 'bg-sky-500/20 text-sky-400 border border-sky-500/80 shadow-md ring-2 ring-sky-500/30'
                : 'bg-neutral-800/90 hover:bg-neutral-700 text-neutral-300 hover:text-white border border-neutral-700/60 shadow-sm'
            } ${item.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
          >
            {typeof item.icon === 'string' ? (
              <Icon name={item.icon} size={16} />
            ) : item.icon ? (
              <item.icon size={16} />
            ) : (
              <span className="text-[10px] font-bold uppercase truncate max-w-[28px]">
                {item.label.slice(0, 2)}
              </span>
            )}

            {item.badge !== undefined && (
              <span className="absolute -top-1 -right-1 px-1 py-0.2 rounded-full text-[8px] font-bold bg-sky-500 text-white leading-tight shadow-xs pointer-events-none">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default CircleRadialBody;
