import React, { useMemo, useRef } from 'react';
import { CirclePanelProps, CircleRadialItem } from './types';
import { CircleTopHeader } from './CircleTopHeader';
import { CircleCenterHub } from './CircleCenterHub';
import { CircleRadialBody } from './CircleRadialBody';
import { LinearToolbarBody } from './LinearToolbarBody';
import { clampDiameter } from './circleMath';
import { useLiveContainerSize } from './useLiveContainerSize';
import { getHostDragRegionAttributes } from '../../../toolkit/platform';
import { registerCircleShapeAdapter } from './circleShapeAdapter';

registerCircleShapeAdapter();

/**
 * CirclePanel (Toolkit Extended)
 * A frameless circular panel primitive designed for touch-friendly radial dials and action hubs.
 * 
 * Features:
 * 1. Dual-State Transformation:
 *    - Floating: Frameless circular HUD (`rounded-full`, 1:1 aspect ratio) with radial button arc.
 *    - Docked: Automatically converts into a clean rectangular toolbar strip (`LinearToolbarBody`).
 * 2. Real-Time 60FPS Resize Tracking:
 *    - Uses `useLiveContainerSize` with ResizeObserver and RAF throttling so the radial dial,
 *      concentric track, and items scale synchronously with edge/corner resize drag.
 * 3. Three Alternative Header Presentations:
 *    - 'top': Compact unified pill header perched at the top with 2x3 grip. Parent has `overflow-visible`
 *      to completely avoid the overflow & clipping trap.
 *    - 'center': Unified header controls and 2x3 grip situated directly inside the concentric center hub.
 *    - 'frameless': Completely borderless radial HUD for gesture/shortcut summoned dials.
 * 4. Touch Mode Enabled by Default:
 *    - Default 400ms press-and-hold docking gating (`touchMode: true`), can be disabled via `touchMode={false}`.
 */
export const CirclePanel: React.FC<CirclePanelProps> = ({
  panel,
  items: explicitItems,
  headerPlacement: explicitHeaderPlacement,
  touchMode: explicitTouchMode,
  diameter: explicitDiameter,
  onItemClick,
  onClose,
  onDockDragStart,
  onMoveDragStart,
  onContextMenu,
  className = '',
  children,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isFloating = panel.zone === 'floating';

  // 1. Resolve header presentation mode ('top' vs 'center', defaults to 'top')
  const headerPlacement =
    explicitHeaderPlacement || panel.state?.headerPlacement || 'top';

  // 2. Resolve touch mode (default: true)
  const isTouchMode =
    explicitTouchMode !== undefined
      ? explicitTouchMode
      : panel.state?.touchMode !== undefined
      ? panel.state.touchMode
      : true;

  // 3. Resolve diameter (real-time GPU-synced ResizeObserver for 60fps drag resizing)
  const baseSize = explicitDiameter || panel.floatingPos?.width || panel.floatingPos?.height || 220;
  const liveSize = useLiveContainerSize(containerRef, baseSize);
  const effectiveBase = explicitDiameter || (isFloating ? liveSize : baseSize);
  const diameter = clampDiameter(effectiveBase, 140, 480);

  // 4. Resolve radial items from props, state, or commands
  const items: CircleRadialItem[] = useMemo(() => {
    if (explicitItems && explicitItems.length > 0) return explicitItems;
    if (panel.state?.items && Array.isArray(panel.state.items)) return panel.state.items;
    if (panel.state?.commands && Array.isArray(panel.state.commands)) {
      return panel.state.commands.map((cmd: any) => ({
        id: cmd.id,
        label: cmd.name || cmd.label || cmd.id,
        icon: cmd.icon,
        commandId: cmd.id,
        shortcut: cmd.shortcut,
      }));
    }
    return [];
  }, [explicitItems, panel.state?.items, panel.state?.commands]);

  // When docked: Render linear toolbar view without dead circular corners
  if (!isFloating) {
    return (
      <div className="w-full h-full flex flex-col">
        <LinearToolbarBody
          items={items}
          onItemClick={onItemClick}
          className={className}
        />
        {children}
      </div>
    );
  }

  // When floating: Render frameless circular radial HUD inside full-bleed observer container
  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full min-w-0 min-h-0 flex items-center justify-center select-none overflow-visible ${className}`}
    >
      <div
        style={{
          width: `${diameter}px`,
          height: `${diameter}px`,
        }}
        className="relative rounded-full select-none overflow-visible flex items-center justify-center"
      >
        {/* Variant 1: Top Floating Satellite Header (Cleanly outside the circle with overflow-visible) */}
        {headerPlacement === 'top' && (
          <CircleTopHeader
            panel={panel}
            onClose={onClose}
            onDockDragStart={onDockDragStart}
            onMoveDragStart={onMoveDragStart}
            onContextMenu={onContextMenu}
            touchMode={isTouchMode}
          />
        )}

        {/* Main circular body backdrop (serves as drag handle in frameless mode) */}
        <div
          data-move-handle={headerPlacement === 'frameless' ? "true" : undefined}
          {...getHostDragRegionAttributes(headerPlacement === 'frameless')}
          onPointerDown={headerPlacement === 'frameless' ? (e) => {
            const target = e.target as HTMLElement;
            if (!target.closest('button')) {
              onMoveDragStart?.(e);
            }
          } : undefined}
          onContextMenu={headerPlacement === 'frameless' ? (e) => {
            if (onContextMenu) {
              e.preventDefault();
              e.stopPropagation();
              onContextMenu(e, panel);
            }
          } : undefined}
          className={`absolute inset-0 rounded-full bg-neutral-900/90 border border-neutral-700/80 shadow-2xl backdrop-blur-md overflow-hidden pointer-events-auto ${headerPlacement === 'frameless' ? 'cursor-move' : ''}`}
        >
          <div
            className="absolute inset-0 pointer-events-none rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(64, 64, 64, 0.25) 0%, rgba(18, 18, 18, 0.85) 70%, rgba(10, 10, 10, 0.95) 100%)',
            }}
          />
        </div>

        {/* Variant 2: Center Hub Core Header (Concentric central grip) */}
        {headerPlacement === 'center' && (
          <CircleCenterHub
            panel={panel}
            hubSize={Math.max(48, Math.min(72, diameter * 0.28))}
            onClose={onClose}
            onDockDragStart={onDockDragStart}
            onMoveDragStart={onMoveDragStart}
            onContextMenu={onContextMenu}
            touchMode={isTouchMode}
          />
        )}

        {/* Radial perimeter items */}
        <CircleRadialBody
          items={items}
          diameter={diameter}
          buttonSize={Math.max(34, Math.min(46, diameter * 0.2))}
          onItemClick={onItemClick}
        />

        {children}
      </div>
    </div>
  );
};

export default CirclePanel;
