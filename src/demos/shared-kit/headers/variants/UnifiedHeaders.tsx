import React, { useRef, useState, useEffect } from 'react';
import { Panel } from '../../../../toolkit/types';
import { PanelHandle, globalGripRegistry } from '../../../../toolkit/PanelHandle';
import { TabManager } from '../../../../toolkit/TabManager';
import { PanelDragEvent } from '../../../../toolkit/touchSlop';
import { PanelControls } from '../../../../toolkit/PanelControls';
import { togglePanelArm, handleGripPointerDown, getGripTooltip } from '../../../../toolkit/PanelHeaders';
import { getHostDragRegionAttributes } from '../../../../toolkit/platform';
import { requestOrientationChange, PanelOrientation } from '../orientationHandshake';

export type { PanelOrientation };
export { requestOrientationChange, registerOrientationBodyResponder } from '../orientationHandshake';

// ============================================================================
// System 1 / Unified Option: Standard Panel Header
// ============================================================================

export interface UnifiedDesktopHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onUpdatePanel?: (id: string, updates: Partial<Panel>) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
  className?: string;
  isFloating?: boolean;
}

/**
 * UnifiedDesktopHeader (System 1 Production Preset: EaZY Desktop)
 * 
 * Invariants:
 * 1. Unified Single Strip: PanelHandle + Title + Dynamic Window Controls (up to 3 max, X always preserved).
 * 2. Width Headroom Measurement: Calculates available space minus handle and controls;
 *    only displays panel title if there is enough space for it without clipping.
 * 3. Zig-Style Orientation Handshake: Orientation toggle sends request signal to body and
 *    awaits ACK reply with measured layout dimensions before updating container.
 * 4. Grip Hotspot: Supports left-click AND right-click to open Context Menu.
 */
export const UnifiedDesktopHeader: React.FC<UnifiedDesktopHeaderProps> = ({
  panel,
  onClose,
  onToggleFullScreen,
  onToggleCollapse,
  onContextMenu,
  onUpdatePanel,
  onDockDragStart,
  onMoveDragStart,
  onArmDock,
  isArmed = false,
  className = '',
  isFloating = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(240);

  // ResizeObserver for reliable width headroom calculation
  useEffect(() => {
    if (!containerRef.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.contentRect.width > 0) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const isSide = panel.variant === 'standard' && panel.state?.orientation === 'row';
  const sizing = panel.state?.sizing;
  const discreteWidths = Array.isArray(sizing?.discreteWidths) ? sizing.discreteWidths : undefined;
  const discreteIdx = typeof panel.state?.activeDiscreteIdx === 'number' ? panel.state.activeDiscreteIdx : 0;
  const intrinsicMaxWidth =
    !isFloating && panel.variant === 'standard' && !isSide && sizing?.dockedSizing !== 'flex'
      ? (discreteWidths?.[discreteIdx] ?? (typeof sizing?.minWidth === 'number' ? sizing.minWidth : panel.state?.collapsedSize))
      : undefined;

  const isTabbed = Boolean(panel.state?.isTab || panel.state?.tabs?.length > 1);

  // Dynamic window controls up to 3 max; X is always preserved
  const effectiveWidth = intrinsicMaxWidth !== undefined ? Math.min(containerWidth, intrinsicMaxWidth) : containerWidth;
  const showOrientationBtn = effectiveWidth >= 230 && isFloating;
  const showMaximizeBtn = effectiveWidth >= 170 && Boolean(onToggleFullScreen);
  const showCloseBtn = Boolean(onClose);

  let controlButtonsCount = 0;
  if (showOrientationBtn) controlButtonsCount++;
  if (showMaximizeBtn) controlButtonsCount++;
  if (showCloseBtn) controlButtonsCount++;

  const handleWidth = 28;
  const controlsWidth = controlButtonsCount * 22;
  const marginsPadding = 20;
  const occupiedWidth = handleWidth + controlsWidth + marginsPadding;

  const titleChars = (panel.title || '').length;
  const estimatedTitleWidth = Math.max(30, titleChars * 7.5 + 16);
  const availableTitleHeadroom = effectiveWidth - occupiedWidth;
  const canShowTitle =
    !isTabbed &&
    !isSide &&
    (intrinsicMaxWidth === undefined || intrinsicMaxWidth > 96) &&
    availableTitleHeadroom >= estimatedTitleWidth;

  const currentOrientation: PanelOrientation = (panel.state?.orientation as PanelOrientation) || 'col';

  const handleToggleOrientation = (e: React.MouseEvent) => {
    e.stopPropagation();
    const targetOrientation: PanelOrientation = currentOrientation === 'row' ? 'col' : 'row';

    requestOrientationChange(
      panel.id,
      targetOrientation,
      (ack) => {
        if (!onUpdatePanel) return;

        const currentPos = panel.floatingPos || { x: 100, y: 100, width: 220, height: 380, zIndex: 500 };
        onUpdatePanel(panel.id, {
          floatingPos: {
            ...currentPos,
            width: ack.measuredWidth,
            height: ack.measuredHeight,
          },
          state: {
            ...panel.state,
            orientation: ack.confirmedOrientation,
          },
        });
      },
      panel.floatingPos
        ? { width: panel.floatingPos.height, height: panel.floatingPos.width }
        : undefined
    );
  };

  const handleGripClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onArmDock) {
      togglePanelArm(panel, onArmDock, isArmed);
      return;
    }
    if (onContextMenu) {
      onContextMenu(e);
    }
  };

  return (
    <div
      ref={containerRef}
      style={intrinsicMaxWidth ? { maxWidth: intrinsicMaxWidth } : undefined}
      {...getHostDragRegionAttributes(true)}
      onContextMenu={onContextMenu}
      className={`${
        isSide
          ? 'w-6 h-full py-1 px-0.5 flex-col border-r'
          : 'h-7 w-full max-w-full min-w-0 px-1 flex-row border-b'
      } flex items-center justify-between bg-neutral-900 border-neutral-800 text-neutral-300 select-none shrink-0 overflow-hidden ${className}`}
    >
      {/* Left: Grip Handle (Supports Left-Click and Right-Click for Context Menu) */}
      <div className={`flex items-center gap-1.5 min-w-0 overflow-hidden ${isSide ? 'flex-col' : 'flex-row'}`}>
        <div
          className={`transition-colors flex items-center shrink-0 ${
            isArmed ? "text-sky-400 bg-sky-500/20 ring-1 ring-sky-400 rounded animate-pulse" : "hover:text-sky-400"
          }`}
          title={getGripTooltip(isArmed)}
        >
          <PanelHandle
            panel={panel}
            orientation={isSide ? 'vertical' : 'horizontal'}
            explicitGripType={panel.state?.gripType || 'dots-2x3'}
            onContextMenu={onContextMenu}
            onDoubleClick={
              panel.state?.doubleClickToCollapse === false
                ? undefined
                : (e) => (onToggleCollapse as any)?.(panel.id, { deep: e.shiftKey })
            }
            onDockDragStart={(e) => {
              if (onDockDragStart) {
                handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed);
              }
            }}
            className="p-1 hover:bg-neutral-800 rounded"
          />
        </div>

        {/* Passive Headroom-Calculated Title (Zero Clipping) */}
        {canShowTitle && (
          <span
            className="text-[11px] font-medium tracking-tight text-neutral-300 truncate"
            title={panel.title}
          >
            {panel.title}
          </span>
        )}
      </div>

      {/* Right: Dynamic Window Controls */}
      <div className={`flex items-center gap-0.5 shrink-0 ${isSide ? 'flex-col pt-1' : 'flex-row pl-1'}`}>
        {showOrientationBtn && (
          <button
            type="button"
            onClick={handleToggleOrientation}
            title={`Switch orientation (${currentOrientation === 'row' ? 'Horizontal -' : 'Vertical |'})`}
            className="w-5 h-5 flex items-center justify-center rounded text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors"
          >
            <span className="text-[10px] font-mono font-bold leading-none">
              {currentOrientation === 'row' ? '—' : '|'}
            </span>
          </button>
        )}

        {/* Priority #2: Controls cascade to Subheader when Titlebar is absent */}
        <PanelControls
          panel={panel}
          host="subheader"
          isFloating={isFloating}
          shouldRender={true}
          controlFilter={panel.state?.controlFilter || ['close']}
          onClose={onClose}
          onToggleCollapse={onToggleCollapse}
          onToggleFullScreen={onToggleFullScreen}
          buttonSize={11}
        />
      </div>
    </div>
  );
};

// ============================================================================
// System 1 / Unified Option: Core Panel Header
// ============================================================================

export interface UnifiedCoreHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
  className?: string;
  isFloating?: boolean;
}

export const UnifiedCoreHeader: React.FC<UnifiedCoreHeaderProps> = ({
  panel,
  onClose,
  onToggleFullScreen,
  onContextMenu,
  onDockDragStart,
  onMoveDragStart,
  onArmDock,
  isArmed = false,
  className = '',
  isFloating = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(300);

  useEffect(() => {
    if (!containerRef.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.contentRect.width > 0) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const isTabbed = Boolean(panel.state?.isTab || panel.state?.tabs?.length > 1);

  const handleGripClick = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  return (
    <div ref={containerRef} className={`flex flex-col shrink-0 select-none ${className}`}>
      <div
        onContextMenu={onContextMenu}
        className="h-6 px-2 flex items-center justify-between bg-neutral-850 border-b border-neutral-800 text-neutral-400"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            onContextMenu={handleGripClick}
            className={`transition-colors flex items-center ${
              isArmed ? 'text-sky-400 bg-sky-500/20 ring-1 ring-sky-400 rounded animate-pulse' : 'hover:text-sky-400'
            }`}
            title={getGripTooltip(isArmed)}
          >
            <PanelHandle
              panel={panel}
              orientation="horizontal"
              explicitGripType={panel.state?.gripType || globalGripRegistry.resolveGripId(panel)}
              onDockDragStart={(e) => {
                if (onDockDragStart) {
                  handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed);
                }
              }}
              onContextMenu={handleGripClick}
              className="p-0.5 hover:bg-neutral-800 rounded"
            />
          </div>

          {!isFloating && !isTabbed && containerWidth > 120 && (
            <span className="text-[10px] font-medium tracking-tight text-neutral-400 truncate">
              {panel.title}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-mono text-neutral-500">
          <span className="px-1 py-0.2 rounded bg-neutral-800 text-neutral-400 border border-neutral-700/60">
            CORE
          </span>
          <PanelControls
            panel={panel}
            host="subheader"
            isFloating={isFloating}
            shouldRender={true}
            controlFilter={panel.state?.controlFilter || ['close']}
            onClose={onClose}
            onToggleFullScreen={onToggleFullScreen}
            buttonSize={10}
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// System 1 / Unified Option: Window Group Header
// ============================================================================

export interface UnifiedWindowHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  onMoveDragStart?: (e: PanelDragEvent) => void;
  onArmDock?: (panel: Panel | null) => void;
  isArmed?: boolean;
  className?: string;
  isFloating?: boolean;
}

export const UnifiedWindowHeader: React.FC<UnifiedWindowHeaderProps> = ({
  panel,
  onContextMenu,
  onDockDragStart,
  onMoveDragStart,
  onArmDock,
  isArmed = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleGripClick = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  const handleLocation = panel.state?.handleLocation || 'top';

  return (
    <div ref={containerRef} className={`flex flex-col shrink-0 select-none ${className}`}>
      <div
        onContextMenu={onContextMenu}
        className={`h-4.5 w-full flex items-center justify-center bg-neutral-850 hover:bg-sky-950/40 border-b border-neutral-800 text-neutral-400 hover:text-sky-300 transition-colors select-none ${
          isArmed ? 'bg-sky-500/10 text-sky-400' : ''
        }`}
        title={getGripTooltip(isArmed)}
      >
        <PanelHandle
          panel={panel}
          orientation={handleLocation === 'left' || handleLocation === 'right' ? 'vertical' : 'horizontal'}
          explicitGripType="full-width"
          onDockDragStart={(e) => {
            if (onDockDragStart) {
              handleGripPointerDown(e, panel, onDockDragStart, onMoveDragStart, onArmDock, isArmed);
            }
          }}
          onContextMenu={handleGripClick}
          className="w-full flex justify-center py-0.5"
        />
      </div>
    </div>
  );
};

export default UnifiedDesktopHeader;

