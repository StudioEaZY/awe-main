import React, { useRef, useState, useEffect } from 'react';
import { Panel } from '../../../../toolkit/types';
import { globalGripRegistry, PanelGripType } from '../../../../toolkit/GripRegistry';
import { PanelHandle } from '../../../../toolkit/PanelHandle';
import { TabManager } from '../../../../toolkit/TabManager';
import { PanelDragEvent } from '../../../../toolkit/touchSlop';
import { PanelControls } from '../../../../toolkit/PanelControls';
import { Icon } from '../../../iconRegistry';
import { requestOrientationChange, PanelOrientation } from './orientationHandshake';

export interface System1HeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onUpdatePanel?: (id: string, updates: Partial<Panel>) => void;
  onDockDragStart?: (e: PanelDragEvent, panelOverride?: Panel) => void;
  className?: string;
  isFloating?: boolean;
}

/**
 * System 1: Unified Standard Panel Header
 * 
 * Invariants:
 * 1. Unified Single Strip: PanelHandle + Title + Dynamic Window Controls (up to 3 max, X always available).
 * 2. Width Headroom Measurement: Calculates available space minus handle and controls;
 *    only shows panel title if there is enough space for it without clipping.
 * 3. Zig-Style Orientation Handshake: Orientation toggle sends request signal to body and
 *    awaits ACK reply with measured layout dimensions before updating container.
 * 4. Grip Hotspot: Supports left-click AND right-click to open Context Menu.
 */
export const System1Header: React.FC<System1HeaderProps> = ({
  panel,
  onClose,
  onToggleFullScreen,
  onToggleCollapse,
  onContextMenu,
  onUpdatePanel,
  onDockDragStart,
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

  // Check if panel is tabbed (Header Tabs have priority #1)
  const isTabbed = Boolean(panel.state?.isTab || panel.state?.tabs?.length > 1);

  // Dynamic window controls up to 3 max; X is always preserved
  // Available widths:
  // >= 240px: 3 buttons (Orientation, Maximize, Close)
  // >= 180px: 2 buttons (Orientation/Maximize, Close)
  // < 180px: 1 button (Close only)
  const showOrientationBtn = containerWidth >= 230 && isFloating;
  const showMaximizeBtn = containerWidth >= 170 && Boolean(onToggleFullScreen);
  const showCloseBtn = Boolean(onClose);

  // Count active control buttons to determine occupied control width
  let controlButtonsCount = 0;
  if (showOrientationBtn) controlButtonsCount++;
  if (showMaximizeBtn) controlButtonsCount++;
  if (showCloseBtn) controlButtonsCount++;

  const handleWidth = 28;
  const controlsWidth = controlButtonsCount * 22;
  const marginsPadding = 20;
  const occupiedWidth = handleWidth + controlsWidth + marginsPadding;

  // Title headroom calculation: average char ~ 7px + ellipsis buffer ~ 24px
  const titleChars = (panel.title || '').length;
  const estimatedTitleWidth = Math.max(30, titleChars * 7.5 + 16);
  const availableTitleHeadroom = containerWidth - occupiedWidth;
  const canShowTitle = !isTabbed && availableTitleHeadroom >= estimatedTitleWidth;

  const currentOrientation: PanelOrientation = (panel.state?.orientation as PanelOrientation) || 'col';

  // Trigger Zig-style orientation change handshake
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
      // Fallback swap if body has no specific geometry requirements
      panel.floatingPos
        ? { width: panel.floatingPos.height, height: panel.floatingPos.width }
        : undefined
    );
  };

  // Click & Right-click both trigger context menu on handle
  const handleGripClick = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  return (
    <div
      ref={containerRef}
      data-tauri-drag-region
      onContextMenu={onContextMenu}
      className={`h-7 px-1.5 flex items-center justify-between bg-neutral-900 border-b border-neutral-800 text-neutral-300 select-none shrink-0 ${className}`}
    >
      {/* Left: Grip Handle (Supports Left-Click and Right-Click for Context Menu) */}
      <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
        <div
          onClick={handleGripClick}
          onContextMenu={handleGripClick}
          className="cursor-pointer hover:text-sky-400 transition-colors flex items-center shrink-0"
          title="Drag to dock / Click for Window Menu"
        >
          <PanelHandle
            panel={panel}
            orientation="horizontal"
            explicitGripType={panel.state?.gripType || 'dots-2x3'}
            onDockDragStart={(e) => {
              if (onDockDragStart) {
                const tabs = TabManager.getTabs(panel);
                if (tabs.length > 1) {
                  const activeTabId = TabManager.getActiveTabId(panel);
                  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
                  const peeled = TabManager.createPeeledTabPanel(panel, activeTab);
                  onDockDragStart(e, peeled);
                } else {
                  onDockDragStart(e, panel);
                }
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

      {/* Right: Dynamic Window Controls up to 3 max; Close is mandatory */}
      <div className="flex items-center gap-0.5 shrink-0 pl-1">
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
          onClose={onClose}
          onToggleCollapse={onToggleCollapse}
          onToggleFullScreen={onToggleFullScreen}
          buttonSize={11}
        />
      </div>
    </div>
  );
};

export default System1Header;
