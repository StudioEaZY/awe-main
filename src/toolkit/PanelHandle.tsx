import React, { useRef, useState, useEffect } from "react";
import { Panel } from "./types";
import { globalGripRegistry, PanelGripType, GripRenderProps } from "./GripRegistry";
import { PanelDragEvent } from "./touchSlop";

export type { PanelGripType, GripRenderProps };
export { globalGripRegistry, GripRegistry } from "./GripRegistry";

export interface PanelHandleProps {
  panel: Panel;
  onDockDragStart?: (e: PanelDragEvent) => void;
  orientation?: "horizontal" | "vertical";
  className?: string;
  title?: string;
  children?: React.ReactNode;
  onContextMenu?: (e: React.MouseEvent) => void;
  onClick?: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  gripType?: PanelGripType;
  explicitGripType?: PanelGripType;
  dotSize?: number;
  dotGap?: number;
  activeColor?: string;
  fullWidthPadding?: number;
  isEazy?: boolean;
}

/**
 * Backward compatibility helpers delegating to GripRegistry
 */
export function setGripConfig(config: { defaultGripType?: (variant: any, isEazy?: boolean) => PanelGripType }) {
  if (config.defaultGripType) {
    const fn = config.defaultGripType;
    const std = fn("standard", false);
    const core = fn("core", false);
    const win = fn("window", false);
    if (std) globalGripRegistry.mapVariant("standard", std);
    if (core) globalGripRegistry.mapVariant("core", core);
    if (win) globalGripRegistry.mapVariant("window", win);
  }
}

/**
 * Resolve the grip type for a panel using the GripRegistry
 */
export function resolvePanelGripType(panel: Panel, explicitType?: PanelGripType, isEazy = false): PanelGripType {
  return globalGripRegistry.resolveGripId(panel, explicitType, isEazy);
}

/**
 * Baremetal PanelHandle Primitive
 *
 * Provides tactile drag-to-dock handles with visual grip textures resolved
 * dynamically from the central `globalGripRegistry`:
 * - 'dots-2x3': Classic compact 6-dot matrix
 * - 'full-width': Dynamic 2-row dot strip that dynamically computes how many dots fit
 * - 'hamburger': 3-line stacked indicator (Demo 3 Core panels)
 * - Custom developer-registered styles via `globalGripRegistry.register()`
 *
 * Supports mouse, pen, and touch pointers with touch-action isolation.
 * Allows docking into target zones, but NOT undocking by default.
 * Supports right-clicking (onContextMenu) for context menus.
 */
export const PanelHandle: React.FC<PanelHandleProps> = ({
  panel,
  onDockDragStart,
  orientation = "horizontal",
  className = "",
  title = "Drag to dock (Right-click for options)",
  children,
  onContextMenu,
  onClick,
  onDoubleClick,
  gripType,
  explicitGripType = gripType,
  dotSize = 2,
  dotGap = 4,
  fullWidthPadding = 8,
  isEazy: propIsEazy,
}) => {
  const isVertical = orientation === "vertical";
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerDimension, setContainerDimension] = useState<number>(100);

  // Check if EaZY minimal controls or mode is active on panel
  const isEazy = Boolean(propIsEazy || panel.state?.minimalControls || panel.state?.isEazy);
  const effectiveGripType = globalGripRegistry.resolveGripId(panel, explicitGripType, isEazy);

  // Dynamic dimension (width when horizontal, height when vertical) tracking for full-width grip texture
  useEffect(() => {
    if (effectiveGripType !== "full-width" || !containerRef.current || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver((entries: ResizeObserverEntry[]) => {
      const entry = entries[0];
      if (entry) {
        const dim = isVertical ? entry.contentRect.height : entry.contentRect.width;
        if (dim > 0) {
          setContainerDimension(dim);
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [effectiveGripType, isVertical]);

  const handleContextMenu = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  const isFullWidth = effectiveGripType === "full-width";
  const isSquareGrip = effectiveGripType === "dots-3x3";

  return (
    <div
      ref={containerRef}
      data-dock-handle="true"
      data-awe-handle="true"
      data-panel-id={panel.id}
      onPointerDown={onDockDragStart}
      onClick={(e) => {
        if (onClick) {
          e.stopPropagation();
          onClick(e);
        }
      }}
      onDoubleClick={(e) => {
        if (onDoubleClick) {
          e.stopPropagation();
          onDoubleClick(e);
        }
      }}
      onContextMenu={handleContextMenu}
      className={`group inline-flex items-center justify-center cursor-crosshair touch-none text-neutral-400 hover:text-sky-500 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded transition-colors select-none ${
        isFullWidth
          ? isVertical
            ? "h-full w-full py-2 px-0.5"
            : "w-full px-2 py-0.5"
          : isSquareGrip
            ? "p-1"
            : isVertical
              ? "w-5 py-1"
              : "px-1.5 py-0.5"
      } ${className}`}
      title={title}
    >
      {children
        ? children
        : globalGripRegistry.renderGrip(panel, {
            panel,
            orientation,
            containerWidth: isVertical ? undefined : containerDimension,
            containerHeight: isVertical ? containerDimension : undefined,
            dotSize,
            dotGap,
            fullWidthPadding,
            isEazy,
            explicitType: explicitGripType,
          })}
    </div>
  );
};

export default PanelHandle;
