import React, { useRef, useState, useEffect } from 'react';
import { Panel } from '../../../../toolkit/types';
import { PanelHandle } from '../../../../toolkit/PanelHandle';
import { Icon } from '../../../iconRegistry';

export interface System1WindowHeaderProps {
  panel: Panel;
  onClose?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  className?: string;
  isFloating?: boolean;
}

/**
 * System 1: Group Window Panel Header & Subheader
 * 
 * Rules:
 * - Classic Titlebar + Subheader
 * - Subheader features Full-Width grip handle spanning the container width.
 * - NO control buttons on subheader (only accessible through context menu / titlebar).
 * - Handle location can be updated (top, left, right).
 * - Left-click and Right-click on grip open Context Menu.
 */
export const System1WindowHeader: React.FC<System1WindowHeaderProps> = ({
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
  const showTitlebar = isFloating && !isTabbed;

  // Headroom check for title in titlebar
  const buttonsWidth = (onToggleFullScreen ? 24 : 0) + (onClose ? 24 : 0) + 16;
  const canShowTitle = containerWidth - buttonsWidth > 60;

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

      {/* 2. Subheader with Full-Width Grip (No control buttons!) */}
      <div
        onContextMenu={onContextMenu}
        onClick={handleGripClick}
        className="h-4.5 w-full flex items-center justify-center bg-neutral-850 hover:bg-sky-950/40 border-b border-neutral-800 text-neutral-400 hover:text-sky-300 transition-colors cursor-grab active:cursor-grabbing select-none"
        title="Group Window Handle: Drag to dock / Click for Window Menu"
      >
        <PanelHandle
          panel={panel}
          orientation={handleLocation === 'left' || handleLocation === 'right' ? 'vertical' : 'horizontal'}
          explicitGripType="full-width"
          className="w-full flex justify-center py-0.5"
        />
      </div>
    </div>
  );
};

export default System1WindowHeader;
