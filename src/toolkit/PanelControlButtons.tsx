import React, { useEffect } from 'react';
import { Panel } from './types';
import { ControlOwnerRole, resolveControlOwner, globalControlRegistry } from './ControlRegistry';
import { CoreIcon } from './IconRegistry';

export interface PanelControlButtonsProps {
  panel: Panel;
  currentRole: ControlOwnerRole;
  isFloating?: boolean;
  hasTitlebar?: boolean;
  hasSubheader?: boolean;
  hasHeader?: boolean;
  onClose?: (id: string) => void;
  onUndock?: (id: string) => void;
  onToggleFullScreen?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onToggleCollapse?: (id: string) => void;
  isCollapsed?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/**
 * PanelControlButtons (Baremetal Core Primitive)
 * Single source of truth for rendering panel control buttons.
 *
 * Enforces strict control ownership waterfall:
 * Exactly ONE primitive primitive renders the control buttons per panel state.
 * If Titlebar is active, Titlebar hogs all controls. Subheader and Header return null.
 * If Titlebar is inactive, Subheader renders controls.
 */
export const PanelControlButtons: React.FC<PanelControlButtonsProps> = ({
  panel,
  currentRole,
  isFloating = false,
  hasTitlebar,
  hasSubheader = true,
  hasHeader = true,
  onClose,
  onUndock,
  onToggleFullScreen,
  onPopout,
  onToggleCollapse,
  isCollapsed = false,
  className = '',
  children,
}) => {
  const resolvedOwner = resolveControlOwner({
    panel,
    isFloating,
    hasTitlebar,
    hasSubheader,
    hasHeader,
  });

  // Zero Duplication Enforcer: Only render if current primitive is the resolved owner
  if (currentRole !== resolvedOwner) {
    return null;
  }

  // Claim render in dev mode
  useEffect(() => {
    globalControlRegistry.claimOwnership(panel.id, currentRole);
    return () => {
      globalControlRegistry.releaseOwnership(panel.id, currentRole);
    };
  }, [panel.id, currentRole]);

  const showFullScreen = Boolean(onToggleFullScreen);
  const showPopout = Boolean(onPopout);
  const showUndock = Boolean(!isFloating && onUndock);
  const showCollapse = Boolean(onToggleCollapse);
  const showClose = Boolean(onClose);

  if (!showFullScreen && !showPopout && !showUndock && !showCollapse && !showClose && !children) {
    return null;
  }

  return (
    <div
      className={`flex items-center gap-0.5 shrink-0 pointer-events-auto ${className}`}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {children}

      {showFullScreen && (
        <button
          type="button"
          onClick={() => onToggleFullScreen!(panel.id)}
          onPointerDown={(e) => e.stopPropagation()}
          className="p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors"
          title={panel.isFullScreen ? 'Restore Window' : 'Toggle Fullscreen'}
        >
          <CoreIcon tier="controls" name={panel.isFullScreen ? 'unfullscreen' : 'fullscreen'} size={11} />
        </button>
      )}

      {showPopout && (
        <button
          type="button"
          onClick={() => onPopout!(panel.id)}
          onPointerDown={(e) => e.stopPropagation()}
          className="p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors"
          title="Pop out to window"
        >
          <CoreIcon tier="controls" name="popout" size={11} />
        </button>
      )}

      {showUndock && (
        <button
          type="button"
          onClick={() => onUndock!(panel.id)}
          onPointerDown={(e) => e.stopPropagation()}
          className="p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors"
          title="Undock into floating window"
        >
          <CoreIcon tier="controls" name="undock" size={11} />
        </button>
      )}

      {showCollapse && (
        <button
          type="button"
          onClick={() => onToggleCollapse!(panel.id)}
          onPointerDown={(e) => e.stopPropagation()}
          className="p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors"
          title={isCollapsed ? 'Expand' : 'Collapse'}
        >
          <CoreIcon tier="controls" name={isCollapsed ? 'maximize' : 'minimize'} size={11} />
        </button>
      )}

      {showClose && (
        <button
          type="button"
          onClick={() => onClose!(panel.id)}
          onPointerDown={(e) => e.stopPropagation()}
          className="p-1 rounded hover:bg-red-500 hover:text-white text-neutral-500 transition-colors ml-0.5 cursor-pointer"
          title="Close Panel"
        >
          <CoreIcon tier="controls" name="close" size={11} />
        </button>
      )}
    </div>
  );
};

export default PanelControlButtons;
