import React, { useRef, useState, useEffect } from 'react';
import { Panel } from '../../../../toolkit/types';
import { PanelHandle, globalGripRegistry } from '../../../../toolkit/PanelHandle';
import { PanelControls } from '../../../../toolkit/PanelControls';
import { Icon } from '../../../iconRegistry';

export interface System1CoreHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  className?: string;
  isFloating?: boolean;
}

/**
 * System 1: Core Panel Header & Subheader Composition
 * 
 * Rules:
 * - Floating: Renders Classic Titlebar + Subheader with Grip on Subheader.
 * - Docked: Titlebar is suppressed; Header (tabs) or Subheader takes over.
 * - Title and control priority: Header (Tabs) > Titlebar > Subheader.
 *   Never duplicate title or control buttons between Titlebar and Subheader!
 * - Grip handle supports Left-Click and Right-Click to open Context Menu.
 */
export const System1CoreHeader: React.FC<System1CoreHeaderProps> = ({
  panel,
  onClose,
  onToggleFullScreen,
  onContextMenu,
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
  const isMinimal = Boolean(panel.state?.minimalControls);

  // Priority Cascade:
  // Titlebar is visible when floating.
  // When Titlebar is visible, it carries the title & window controls;
  // Subheader only carries the handle & optional sub-actions (no duplicate title!).
  const showTitlebar = isFloating && !isTabbed;

  // Title headroom calculation for Titlebar:
  // Calculate container width - buttons width
  const titlebarButtonsWidth = (onToggleFullScreen ? 24 : 0) + (onClose ? 24 : 0) + 16;
  const canShowTitlebarTitle = containerWidth - titlebarButtonsWidth > 60;

  // Handle click & right-click triggers context menu
  const handleGripClick = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  return (
    <div ref={containerRef} className={`flex flex-col shrink-0 select-none ${className}`}>
      {/* Subheader with Grip (Priority #2: Subheader hosts controls when docked) */}
      <div
        onContextMenu={onContextMenu}
        className="h-6 px-2 flex items-center justify-between bg-neutral-850 border-b border-neutral-800 text-neutral-400"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            onClick={handleGripClick}
            onContextMenu={handleGripClick}
            className="cursor-pointer hover:text-sky-400 transition-colors flex items-center"
            title="Grip Handle: Drag to dock / Click for context menu"
          >
            <PanelHandle
              panel={panel}
              orientation="horizontal"
              explicitGripType={panel.state?.gripType || globalGripRegistry.resolveGripId(panel)}
              className="p-0.5 hover:bg-neutral-800 rounded"
            />
          </div>

          {/* Subheader title is shown if Titlebar is absent and tabs are not active */}
          {!isFloating && !isTabbed && containerWidth > 120 && (
            <span className="text-[10px] font-medium tracking-tight text-neutral-400 truncate">
              {panel.title}
            </span>
          )}
        </div>

        {/* Status indicator + Cascaded Subheader Controls */}
        <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-mono text-neutral-500">
          <span className="px-1 py-0.2 rounded bg-neutral-800 text-neutral-400 border border-neutral-700/60">
            CORE
          </span>
          <PanelControls
            panel={panel}
            host="subheader"
            isFloating={isFloating}
            onClose={onClose}
            onToggleFullScreen={onToggleFullScreen}
            buttonSize={10}
          />
        </div>
      </div>
    </div>
  );
};

export default System1CoreHeader;
