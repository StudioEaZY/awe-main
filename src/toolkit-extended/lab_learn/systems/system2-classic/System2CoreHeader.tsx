import React, { useRef, useState, useEffect } from 'react';
import { Panel } from '../../../../toolkit/types';
import { PanelHandle, globalGripRegistry } from '../../../../toolkit/PanelHandle';
import { PanelControls } from '../../../../toolkit/PanelControls';
import { Icon } from '../../../iconRegistry';

export interface System2CoreHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  className?: string;
  isFloating?: boolean;
}

/**
 * System 2: Core Panel Header (Classic Decoupled)
 * Titlebar (floating, hosted by UpperHeader) + Subheader with hamburger grip texture.
 */
export const System2CoreHeader: React.FC<System2CoreHeaderProps> = ({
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

  const handleGripClick = (e: React.MouseEvent) => {
    if (onContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      onContextMenu(e);
    }
  };

  return (
    <div ref={containerRef} className={`flex flex-col shrink-0 select-none ${className}`}>
      {/* Subheader: Priority #2 control host when docked */}
      <div
        onContextMenu={onContextMenu}
        className="h-5 px-1.5 flex items-center justify-between bg-neutral-850 border-b border-neutral-800 text-neutral-400"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <div
            onClick={handleGripClick}
            onContextMenu={handleGripClick}
            className="cursor-pointer hover:text-sky-400 transition-colors flex items-center"
            title="Core Grip: Drag to dock / Click for context menu"
          >
            <PanelHandle
              panel={panel}
              orientation="horizontal"
              explicitGripType={panel.state?.gripType || globalGripRegistry.resolveGripId(panel)}
              className="p-0.5 hover:bg-neutral-800 rounded"
            />
          </div>

          {!isFloating && !isTabbed && containerWidth > 120 && (
            <span className="text-[10px] font-medium text-neutral-400 truncate">
              {panel.title}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-wider">
            Viewport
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

export default System2CoreHeader;
