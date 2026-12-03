import React from 'react';
import { Panel } from './types';
import { Maximize2, Minimize2, X, ExternalLink, Maximize, AppWindow, Anchor } from 'lucide-react';

export type ControlHostPrimitive = 'titlebar' | 'subheader' | 'header' | 'grip' | 'custom' | string;

export type ControlButtonId = 'fullscreen' | 'popout' | 'undock' | 'dock' | 'collapse' | 'close';

export interface PanelControlsProps {
  panel: Panel;
  /** Optional structural host primitive identifying the caller. */
  host?: ControlHostPrimitive;
  /** Explicit visibility toggle. When provided, takes absolute precedence. */
  shouldRender?: boolean;
  /** Explicit visibility alias. */
  visible?: boolean;
  /** Whether the panel is currently floating. */
  isFloating?: boolean;
  /** Silences duplicate/conflicting host warnings in development. */
  silent?: boolean;
  /**
   * Optional control button filter / allowlist.
   * When provided, only buttons in this list are rendered.
   * Can also be set declaratively via panel.state.controlFilter.
   * When omitted, all eligible buttons are rendered.
   */
  controlFilter?: ControlButtonId[];
  onClose?: (id: string) => void;
  onToggleCollapse?: (id: string) => void;
  toggleCollapse?: () => void;
  onToggleFullScreen?: (id: string) => void;
  onPopout?: (id: string, width?: number, height?: number) => void;
  onUndock?: ((id: string) => void) | (() => void);
  onDock?: (id: string, zone?: any) => void;
  isCollapsed?: boolean;
  pos?: { width?: number; height?: number };
  buttonSize?: number;
  className?: string;
}

// Development-mode registry tracking mounted hosts to detect duplicate rendering
const activeHostsTracker = new Map<string, { host: string; timestamp: number }>();

/**
 * Baremetal helper: blind structural check for default Core primitives.
 * Titlebar owns floating; Subheader owns docked.
 * Direct placement (no host) always renders unless explicitly suppressed.
 */
export function resolveControlHost(panel: Panel, isFloating: boolean): ControlHostPrimitive {
  if (panel.type === 'app-frame' || panel.variant === 'app-frame') return 'none';
  if (panel.state?.controlHost) return panel.state.controlHost;
  if (isFloating && !panel.state?.suppressTitlebar) return 'titlebar';
  return 'subheader';
}

export function shouldHostRenderButtons(
  panel: Panel,
  host?: ControlHostPrimitive,
  isFloating: boolean = false
): boolean {
  if (panel.type === 'app-frame' || panel.variant === 'app-frame') {
    return false;
  }

  // Direct placement without a host identifier always renders
  if (!host) {
    return true;
  }

  // Explicit developer override in panel.state
  if (panel.state?.controlHost) {
    return panel.state.controlHost === host;
  }

  // Blind structural rules for standard primitives
  if (host === 'titlebar') {
    return isFloating && !panel.state?.suppressTitlebar;
  }

  if (host === 'subheader') {
    // If floating, titlebar takes priority unless titlebar is suppressed,
    // subheader is explicitly preferred, or controlHost is explicitly 'subheader'
    if (isFloating) {
      return Boolean(
        panel.state?.suppressTitlebar ||
        panel.state?.preferSubheaderControls ||
        panel.state?.controlHost === 'subheader'
      );
    }
    return true; // Docked panels render controls on subheader by default
  }

  if (host === 'header') {
    // Tab strip fallback
    return Boolean(panel.state?.preferHeaderControls);
  }

  return true;
}

/**
 * PanelControls (Baremetal Pure Component)
 *
 * Renders window control buttons (Close, Collapse, Fullscreen, Popout, Undock/Dock).
 * - Zero knowledge of header variants or Extended systems.
 * - Respects panel capability constraints (closable, collapsible, etc.).
 * - Emits a non-blocking console warning if multiple conflicting hosts mount simultaneously.
 */
export const PanelControls: React.FC<PanelControlsProps> = ({
  panel,
  host,
  shouldRender,
  visible,
  isFloating = false,
  silent = false,
  controlFilter,
  onClose,
  onToggleCollapse,
  toggleCollapse,
  onToggleFullScreen,
  onPopout,
  onUndock,
  onDock,
  isCollapsed = false,
  pos,
  buttonSize = 11,
  className = '',
}) => {
  // App frame never renders window controls
  if (panel.type === 'app-frame' || panel.variant === 'app-frame') {
    return null;
  }

  // Explicit boolean override
  if (shouldRender !== undefined && !shouldRender) return null;
  if (visible !== undefined && !visible) return null;

  // Blind structural decision if shouldRender not explicitly passed
  if (shouldRender === undefined && visible === undefined && host) {
    if (!shouldHostRenderButtons(panel, host, isFloating)) {
      return null;
    }
  }

  // Conflict detection: warn if another host rendered for this panel in the same render frame (~50ms)
  if (host && typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
    const now = Date.now();
    const existing = activeHostsTracker.get(panel.id);
    if (existing && existing.host !== host && now - existing.timestamp < 60) {
      const isSilenced = silent || panel.state?.suppressControlWarnings === true;
      if (!isSilenced) {
        console.warn(
          `[AWE Core] Conflicting control button host "${host}" detected on panel "${panel.id}". Host "${existing.host}" already rendered controls in the same frame. Set silent={true} or panel.state.suppressControlWarnings=true to silence.`
        );
      }
    }
    activeHostsTracker.set(panel.id, { host, timestamp: now });
  }

  const effectiveFilter: ControlButtonId[] | undefined = controlFilter || panel.state?.controlFilter;
  const isAllowed = (id: ControlButtonId) => !effectiveFilter || effectiveFilter.includes(id);

  const closable = panel.state?.closable !== false;
  const collapsible = panel.state?.collapsible !== false;
  const fullscreenable = panel.state?.fullscreenable !== false;
  const popoutable = panel.state?.popoutable !== false;
  const undockable = panel.state?.undockable !== false;

  const handleCollapse = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleCollapse) {
      onToggleCollapse(panel.id);
    } else if (toggleCollapse) {
      toggleCollapse();
    }
  };

  const handleUndock = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onUndock) {
      (onUndock as (id?: string) => void)(panel.id);
    }
  };

  const handleDock = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDock) {
      onDock(panel.id, 'right');
    }
  };

  const handlePopout = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onPopout) {
      onPopout(panel.id, pos?.width, pos?.height);
    }
  };

  const handleFullScreen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleFullScreen) {
      onToggleFullScreen(panel.id);
    }
  };

  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onClose) {
      onClose(panel.id);
    }
  };

  return (
    <div
      className={`flex items-center gap-0.5 shrink-0 pointer-events-auto select-none ${className}`}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {isAllowed('fullscreen') && fullscreenable && onToggleFullScreen && (
        <button
          type="button"
          onClick={handleFullScreen}
          className="window-control-btn p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors cursor-pointer"
          title="Toggle Fullscreen"
        >
          <Maximize size={buttonSize} />
        </button>
      )}

      {isAllowed('popout') && popoutable && onPopout && (
        <button
          type="button"
          onClick={handlePopout}
          className="window-control-btn p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors cursor-pointer"
          title="Pop out to window"
        >
          <ExternalLink size={buttonSize} />
        </button>
      )}

      {isAllowed('undock') && undockable && !isFloating && onUndock && (
        <button
          type="button"
          onClick={handleUndock}
          className="window-control-btn p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors cursor-pointer"
          title="Undock into floating window"
        >
          <AppWindow size={buttonSize} />
        </button>
      )}

      {isAllowed('dock') && undockable && isFloating && onDock && (
        <button
          type="button"
          onClick={handleDock}
          className="window-control-btn p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors cursor-pointer"
          title="Snap back to layout"
        >
          <Anchor size={buttonSize} />
        </button>
      )}

      {isAllowed('collapse') && collapsible && (onToggleCollapse || toggleCollapse) && (
        <button
          type="button"
          onClick={handleCollapse}
          className="window-control-btn p-1 rounded hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors cursor-pointer"
          title={isCollapsed ? 'Expand' : 'Collapse'}
        >
          {isCollapsed ? <Maximize2 size={buttonSize} /> : <Minimize2 size={buttonSize} />}
        </button>
      )}

      {isAllowed('close') && closable && onClose && (
        <button
          type="button"
          onClick={handleClose}
          className="window-control-btn p-1 rounded hover:bg-red-500 hover:text-white text-neutral-500 transition-colors cursor-pointer ml-0.5"
          title={`Close ${panel.title || 'Panel'}`}
        >
          <X size={buttonSize} />
        </button>
      )}
    </div>
  );
};

export default PanelControls;
