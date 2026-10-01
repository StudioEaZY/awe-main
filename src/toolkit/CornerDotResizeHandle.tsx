import React from 'react';
import { PanelDragEvent } from './touchSlop';

export interface CornerDotResizeHandleProps {
  onMouseDown?: (e: PanelDragEvent) => void;
  onPointerDown?: (e: PanelDragEvent) => void;
  className?: string;
  size?: number;
}

/**
 * CornerDotResizeHandle (Toolkit Core)
 * Tactile 10-dot matrix resize grip for floating panels and windows.
 * Faithful reproduction of the requested SVG asset with subtle ambient shadow filter and crisp dark dots.
 * Supports mouse, pen, and touch pointers with touch-action isolation.
 */
export const CornerDotResizeHandle: React.FC<CornerDotResizeHandleProps> = ({
  onMouseDown,
  onPointerDown,
  className = '',
  size = 14,
}) => {
  const handleTrigger = (e: PanelDragEvent) => {
    if (onPointerDown) {
      onPointerDown(e);
    } else if (onMouseDown) {
      onMouseDown(e);
    }
  };

  return (
    <div
      onPointerDown={handleTrigger}
      onMouseDown={onMouseDown}
      className={`absolute bottom-0 right-0 cursor-se-resize flex items-end justify-end p-0.5 select-none z-30 pointer-events-auto touch-none group ${className}`}
      style={{ width: `${size + 4}px`, height: `${size + 4}px` }}
      title="Drag to resize panel"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        xmlns="http://www.w3.org/2000/svg"
        className="opacity-60 group-hover:opacity-100 transition-opacity pointer-events-none"
      >
        <defs>
          <filter id="aweCornerBlurFilter" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.5" />
          </filter>
        </defs>
        {/* Ambient shadow layer */}
        <g filter="url(#aweCornerBlurFilter)" fill="rgba(0,0,0,0.5)">
          <circle cx="44" cy="57" r="5.5" />
          <circle cx="44" cy="42.86" r="5.5" />
          <circle cx="29.86" cy="57" r="5.5" />
          <circle cx="58.85" cy="71.85" r="5.5" />
          <circle cx="58.85" cy="57.71" r="5.5" />
          <circle cx="58.85" cy="43.57" r="5.5" />
          <circle cx="58.85" cy="29.42" r="5.5" />
          <circle cx="44.71" cy="71.85" r="5.5" />
          <circle cx="30.57" cy="71.85" r="5.5" />
          <circle cx="16.42" cy="71.85" r="5.5" />
        </g>
        {/* Crisp foreground dot matrix layer */}
        <g fill="currentColor" className="text-neutral-400 group-hover:text-sky-400 transition-colors">
          <circle cx="48" cy="58" r="5.5" />
          <circle cx="48" cy="43.86" r="5.5" />
          <circle cx="33.86" cy="58" r="5.5" />
          <circle cx="62.85" cy="72.85" r="5.5" />
          <circle cx="62.85" cy="58.71" r="5.5" />
          <circle cx="62.85" cy="44.57" r="5.5" />
          <circle cx="62.85" cy="30.42" r="5.5" />
          <circle cx="48.71" cy="72.85" r="5.5" />
          <circle cx="34.57" cy="72.85" r="5.5" />
          <circle cx="20.42" cy="72.85" r="5.5" />
        </g>
      </svg>
    </div>
  );
};

export default CornerDotResizeHandle;
