import React from 'react';

export type SeparatorType = 'icon' | 'group' | 'fill';
export type SeparatorOrientation = 'horizontal' | 'vertical';

export interface UniversalSeparatorProps {
  type?: SeparatorType;
  orientation?: SeparatorOrientation;
  size?: number; // Custom adjustable thickness or spacing size in pixels
  margin?: number; // Custom adjustable margin in pixels
  className?: string;
  style?: React.CSSProperties;
}

/**
 * UniversalSeparator (Baremetal Core Layout Primitive)
 * Provides universal spacing, visual dividers, and flex expansion across toolbars,
 * palettes, header strips, and custom window chrome.
 * 
 * 3 Core Separator Behaviors:
 * 1. 'icon'  - Slim visual divider line between closely related icon buttons.
 * 2. 'group' - Distinct wider barrier separating functional groups of tools.
 * 3. 'fill'  - Dynamic expanding flex spacer (spring) pushing subsequent items to the container edge.
 */
export const UniversalSeparator: React.FC<UniversalSeparatorProps> = ({
  type = 'icon',
  orientation = 'horizontal',
  size,
  margin,
  className = '',
  style = {},
}) => {
  if (type === 'fill') {
    const minDimension = size !== undefined ? (orientation === 'vertical' ? { minHeight: `${size}px` } : { minWidth: `${size}px` }) : {};
    return (
      <div
        data-separator-type="fill"
        className={`flex-1 min-w-0 min-h-0 self-stretch pointer-events-none ${className}`}
        style={{
          ...minDimension,
          ...style,
        }}
        aria-hidden="true"
      />
    );
  }

  const isVertical = orientation === 'vertical';

  // Sizing defaults:
  // icon separator: default 1px line thickness with small padding/margin
  // group separator: default 2px thickness with larger padding/margin
  const defaultThickness = type === 'group' ? 2 : 1;
  const thickness = size !== undefined ? size : defaultThickness;

  const defaultMargin = margin !== undefined ? margin : (type === 'group' ? 6 : 3);

  const dimensionStyle: React.CSSProperties = isVertical
    ? {
        height: `${thickness}px`,
        width: '100%',
        minHeight: `${thickness}px`,
        marginTop: `${defaultMargin}px`,
        marginBottom: `${defaultMargin}px`,
      }
    : {
        width: `${thickness}px`,
        height: '65%',
        minHeight: '12px',
        marginLeft: `${defaultMargin}px`,
        marginRight: `${defaultMargin}px`,
      };

  const bgClass = type === 'group'
    ? 'bg-neutral-600/80 dark:bg-neutral-600/80'
    : 'bg-neutral-700/50 dark:bg-neutral-700/60';

  return (
    <div
      data-separator-type={type}
      className={`shrink-0 rounded-full ${bgClass} ${className}`}
      style={{
        ...dimensionStyle,
        ...style,
      }}
      aria-hidden="true"
    />
  );
};

export default UniversalSeparator;
