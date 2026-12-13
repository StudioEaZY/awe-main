/**
 * @file AppFrame.tsx
 * @description Production-grade, platform-adaptive root application shell.
 * 
 * =============================================================================
 * 🌟 ZIG-FIRST PHILOSOPHY & EDUCATIONAL ANATOMY FOR DEVELOPERS
 * =============================================================================
 * "If a reviewer cannot tell what a line costs, rewrite it."
 * 
 * 1. VISIBLE COSTS & ZERO HIDDEN MAGIC:
 *    - Memory / Rerenders: State is minimal (1 modal boolean, 1 platform config object).
 *    - Zero Dynamic Object Literals in Render Paths: Style objects and classes are static.
 *    - Strict Invariant: `app-frame` cannot be undocked or closed by users.
 * 
 * 2. PLATFORM ADAPTIVITY (macOS vs Windows vs Linux):
 *    - macOS: Window controls (traffic lights) sit on the LEFT. The application title
 *      is centered. The menu bar is DECOUPLED and renders at the top of the display
 *      viewport via `<GlobalMenuBar />`, matching native macOS conventions.
 *    - Windows / Linux: Window controls (─, ▢, ✕) sit on the RIGHT. The in-window
 *      menu bar (File, Edit, View, etc.) renders below the titlebar inside the window.
 * 
 * 3. STRIP-DOWN & CUSTOMIZATION GUIDE FOR DEVELOPERS:
 *    - To remove menus: delete section (2) or pass `menuBarMode: 'global'` in platform config.
 *    - To change child routing: replace section (3) child partitioning with your own custom layout.
 *    - To remove plugin/touch simulator overlays: delete sections (4) & (5) at the bottom.
 */

import React, { useState, useEffect } from 'react';
import { Plus, Package } from 'lucide-react';
import { usePanelContext, useWorkspace } from '../../toolkit/WorkspaceContext';
import FloatingWindow from '../../toolkit/FloatingWindow';
import PanelWrapper from '../../toolkit/PanelWrapper';
import { globalCommandRegistry } from '../../toolkit/CommandRegistry';
import {
  globalPlatformRegistry,
  PlatformConfig,
  HostWindowBridge,
  getHostDragRegionAttributes,
  handleHostDragPointerDown,
  handleHostDragDoubleClick,
} from '../../toolkit/platform';
import { RadialHoldIndicator } from './touch-mode';
import PlatformWindowControls from './platform/PlatformWindowControls';
import { getAccentCssVars } from './platform/accentResolver';
import { useCommandDispatcher } from './useCommandDispatcher';
import { HistoryAdapter, ClipboardAdapter } from './adapters/CommandAdapters';

export type MenuItemDescriptor = string | { id: string; label: string; action?: () => void };

export interface AppFrameProps {
  readonly title?: string;
  /**
   * Application menu items (e.g. ['File', 'Edit', 'View', 'Layout', 'Window', 'Help']).
   * Pass [] (empty array), null, or false to omit the default menus entirely.
   */
  readonly menuItems?: MenuItemDescriptor[] | null | false;
  /**
   * Explicit toggle to enable or disable the in-window menu bar.
   * - Set to `false` to completely disable and suppress the menu bar across the app frame.
   * - Defaults to `true` (if `menuItems` is not empty/false and platform is not macOS global).
   */
  readonly showMenuBar?: boolean;
  /**
   * Custom slot to replace the entire menu bar strip with developer-defined content (toolbars, search, etc.).
   */
  readonly menuBarSlot?: React.ReactNode;
  /**
   * Custom action slot on the right side of the menu bar (replaces or customizes Add Panels / Extensions).
   */
  readonly menuBarActionSlot?: React.ReactNode;
  /**
   * Whether to show the default action buttons (Extensions & Add Panels) in the menu bar.
   * Defaults to true when standard menus are active and no menuBarActionSlot is passed.
   */
  readonly showMenuBarActions?: boolean;
  /**
   * Optional custom click handler for menu items.
   */
  readonly onMenuItemClick?: (item: string) => void;
  readonly onOpenPanelCreator?: () => void;
  readonly actionSlot?: React.ReactNode;
  /**
   * Direct history adapter (Zig-first zero-cost plumbing).
   * When provided, routes Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y directly to this adapter,
   * bypassing the command registry with visible, zero-allocation dispatch.
   */
  readonly historyAdapter?: HistoryAdapter;
  /**
   * Direct clipboard adapter (Zig-first zero-cost plumbing).
   * When provided, routes Ctrl+X / Ctrl+C / Ctrl+V directly to this adapter,
   * bypassing the command registry with visible, zero-allocation dispatch.
   */
  readonly clipboardAdapter?: ClipboardAdapter;
  /**
   * Slot for rendering auxiliary app-level modals (e.g. settings, dialogs, dev tools).
   */
  readonly extraModals?: React.ReactNode;
  /**
   * OS window shell presentation:
   * - 'custom': Flush edge-to-edge frameless shell with custom titlebar + window controls.
   * - 'native': Suppresses custom titlebar when native OS window decorations are active.
   * - 'embedded': Framed card chrome for browser-embedded demos.
   * - 'auto' (default): Resolves to 'custom' when HostWindowBridge provides window controls, else 'embedded'.
   */
  readonly windowChrome?: 'auto' | 'custom' | 'native' | 'embedded' | 'none';
}

export function AppFrame(props: AppFrameProps = {}) {
  // ---------------------------------------------------------------------------
  // [COST CHECK]: Workspace Context & Panel ID resolution
  // Constant time Map / Array lookup; runs synchronously on layout pass.
  // ---------------------------------------------------------------------------
  const panelCtx = usePanelContext();
  const { panels, actions, eventBus, layoutEngine } = useWorkspace();
  
  const currentPanel = panels.find(p => p.id === panelCtx?.panelId);

  // Opt-in central keyboard dispatcher mounted in AppFrame root shell
  useCommandDispatcher({
    historyAdapter: props.historyAdapter ?? (currentPanel?.state?.historyAdapter as HistoryAdapter | undefined),
    clipboardAdapter: props.clipboardAdapter ?? (currentPanel?.state?.clipboardAdapter as ClipboardAdapter | undefined),
  });
  
  // Platform configuration & host shell bridge state (subscribes to live switches)
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(() => 
    globalPlatformRegistry.getConfig()
  );
  const [hostBridge, setHostBridge] = useState<HostWindowBridge>(() =>
    globalPlatformRegistry.getHostBridge()
  );

  // Subscribe to live platform / host bridge updates
  useEffect(() => {
    return globalPlatformRegistry.subscribe((newConfig) => {
      setPlatformConfig(newConfig);
      setHostBridge(globalPlatformRegistry.getHostBridge());
    });
  }, []);

  // Find all children that belong to this AppFrame (spatial hierarchy)
  const childPanels = panels.filter(p => p.parentId === panelCtx?.panelId);
  const floatingChildren = childPanels.filter(p => p.zone === 'floating');
  const dockedChildren = childPanels.filter(p => p.zone !== 'floating');

  if (!currentPanel) return null;

  const isPopoutRoot = Boolean(currentPanel.state?.isPopoutRoot) || props.windowChrome === 'none';

  const handleAddPanels = () => {
    if (props.onOpenPanelCreator) {
      props.onOpenPanelCreator();
    } else if (typeof currentPanel.state?.onOpenPanelCreator === 'function') {
      currentPanel.state.onOpenPanelCreator();
    }
    // Always dispatch on eventBus so host demos catch it
    eventBus.publish({ type: 'OPEN_PANEL_CREATOR', payload: { panelId: currentPanel.id } });
  };

  const handleMenuClick = (item: MenuItemDescriptor) => {
    if (typeof item === 'object' && item.action) {
      item.action();
      return;
    }
    const label = typeof item === 'string' ? item : item.label || item.id;
    if (props.onMenuItemClick) {
      props.onMenuItemClick(label);
      return;
    }
    if (label === 'Layout') {
      globalCommandRegistry.execute('awe.layout.reset');
    } else if (label === 'Window') {
      globalCommandRegistry.execute('awe.workspace.registry-manager');
    } else if (label === 'File') {
      handleAddPanels();
    } else if (label === 'Edit') {
      globalCommandRegistry.execute('awe.plugin.manager');
    }
  };

  const isGlobalMenu = platformConfig.menuBarMode === 'global';
  const isPlatformMenuHidden = platformConfig.menuBarMode === 'hidden';

  // Determine if menu bar is explicitly suppressed
  const isMenuBarSuppressed = 
    props.showMenuBar === false ||
    props.menuItems === false ||
    props.menuItems === null ||
    currentPanel.state?.showMenuBar === false ||
    isPlatformMenuHidden;

  // Resolve active items
  const rawMenuItems = props.menuItems ?? currentPanel.state?.menuItems ?? ['File', 'Edit', 'View', 'Layout', 'Window', 'Help'];
  const resolvedMenuItems: MenuItemDescriptor[] = 
    isMenuBarSuppressed || !Array.isArray(rawMenuItems) 
      ? [] 
      : rawMenuItems;

  const showActions = props.showMenuBarActions ?? (resolvedMenuItems.length > 0 && !props.menuBarActionSlot);
  
  const shouldRenderMenuBar =
    !isPopoutRoot &&
    !isGlobalMenu &&
    !isPlatformMenuHidden &&
    (props.showMenuBar === true || (!isMenuBarSuppressed && (resolvedMenuItems.length > 0 || Boolean(props.menuBarSlot) || Boolean(props.menuBarActionSlot) || showActions)));

  // Synchronize OS-adaptive AppFrame subheader row inside SeamGrid (5 zones on Win/Linux, 4 zones on macOS/hidden)
  useEffect(() => {
    actions.onSetAppFrameSubheaderVisible?.(shouldRenderMenuBar);
  }, [shouldRenderMenuBar, actions.onSetAppFrameSubheaderVisible]);

  const renderMenuBarStrip = () => (
    <div className="w-full h-full px-3 py-1 flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#151515] text-[11px] font-medium text-neutral-600 dark:text-neutral-400 gap-4 select-none shrink-0 z-10 relative shadow-sm">
      {props.menuBarSlot ? (
        <div className="flex-1 flex items-center min-w-0">
          {props.menuBarSlot}
        </div>
      ) : (
        <div className="flex gap-1 -ml-1 overflow-x-auto no-scrollbar">
          {resolvedMenuItems.map((m, idx) => {
            const key = typeof m === 'string' ? m : m.id || `${m.label}-${idx}`;
            const label = typeof m === 'string' ? m : m.label;
            return (
              <div 
                key={key} 
                onClick={() => handleMenuClick(m)}
                className="px-2 py-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors duration-150 shrink-0"
                title={label === 'Layout' ? 'Click to reset layout' : label === 'Window' ? 'Click to open Command Manager' : label === 'Edit' ? 'Click to manage Extensions & Plugins' : undefined}
              >
                {label}
              </div>
            );
          })}
        </div>
      )}
      
      <div className="flex items-center gap-2 shrink-0">
        {props.menuBarActionSlot ? (
          props.menuBarActionSlot
        ) : showActions ? (
          <>
            <button 
              type="button"
              onClick={() => globalCommandRegistry.execute('awe.plugin.manager')}
              className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 font-medium transition-colors cursor-pointer mr-1"
              title="Extensions & Plugins (Shift+F10)"
            >
              <Package size={12} />
              Extensions
            </button>
            <button 
              type="button"
              onClick={handleAddPanels}
              className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-sky-50 dark:bg-sky-500/10 hover:bg-sky-100 dark:hover:bg-sky-500/20 text-sky-600 dark:text-sky-400 font-bold transition-colors cursor-pointer mr-1"
            >
              <Plus size={12} strokeWidth={3} />
              Add Panels
            </button>
          </>
        ) : null}
      </div>
    </div>
  );

  const titleText = props.title || currentPanel.title || 'AWE App Frame';
  const isControlsLeft = platformConfig.controlsPosition === 'left';
  const accentCssVars = getAccentCssVars(platformConfig.accentColor);
  const hostDragAttrs = getHostDragRegionAttributes(true, hostBridge);

  const handleCloseWindow = () => {
    if (hostBridge.close) {
      hostBridge.close();
      return;
    }
    actions.onClosePanel(currentPanel.id);
  };

  const handleMaximizeWindow = () => {
    if (hostBridge.toggleMaximize) {
      hostBridge.toggleMaximize();
      return;
    }
    actions.onToggleFullScreen?.(currentPanel.id);
  };

  const handleMinimizeWindow = () => {
    if (hostBridge.minimize) {
      hostBridge.minimize();
      return;
    }
    actions.onToggleCollapse?.(currentPanel.id);
  };

  const hasNativeControls = Boolean(
    hostBridge.hasNativeWindowControls ||
      hostBridge.minimize ||
      hostBridge.toggleMaximize ||
      hostBridge.close
  );
  const resolvedWindowChrome =
    props.windowChrome && props.windowChrome !== 'auto'
      ? props.windowChrome
      : hasNativeControls
        ? 'custom'
        : 'embedded';
  const isNativeChrome = resolvedWindowChrome === 'native' || isPopoutRoot;
  const isCustomShell = resolvedWindowChrome === 'custom' || isPopoutRoot;

  return (
    <div
      style={accentCssVars as React.CSSProperties}
      className={
        isCustomShell || isNativeChrome
          ? 'flex flex-col w-full h-full bg-neutral-100 dark:bg-[#121212] relative overflow-hidden'
          : 'flex flex-col w-full h-full bg-neutral-100 dark:bg-[#121212] relative overflow-hidden rounded-md border border-neutral-300 dark:border-neutral-700 shadow-2xl'
      }
    >
      {/* =====================================================================
          SECTION 1: NATIVE OS-STYLE TITLE BAR
          - Suppressed when windowChrome === 'native' (prevents double titlebars).
         ===================================================================== */}
      {!isNativeChrome && (
      <div
        {...hostDragAttrs}
        onPointerDown={(e) => handleHostDragPointerDown(e, hostBridge)}
        onDoubleClick={(e) => handleHostDragDoubleClick(e, hostBridge)}
        className="px-3 py-2 flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 bg-neutral-200 dark:bg-[#1a1a1a] select-none shrink-0 cursor-default"
      >
        {/* Left Side: Controls on macOS, or Title on Windows/Linux */}
        <div className="flex items-center gap-3 min-w-0">
          {isControlsLeft ? (
            <PlatformWindowControls 
              config={platformConfig}
              onClose={handleCloseWindow}
              onMaximize={handleMaximizeWindow}
              onMinimize={handleMinimizeWindow}
            />
          ) : (
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500/80" />
              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 truncate">
                {titleText}
              </span>
            </div>
          )}
        </div>
        
        {/* Center: Centered Title on macOS */}
        {isControlsLeft && (
          <div className="flex-1 flex justify-center items-center px-2 pointer-events-none">
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 truncate">
              {titleText}
            </span>
          </div>
        )}

        {/* Right Side: Window Controls on Windows/Linux, or Quick Action Slot on macOS */}
        <div className="flex items-center gap-2 min-w-0">
          {isControlsLeft ? (
            <div className="flex items-center gap-2">
              {props.actionSlot}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {props.actionSlot}
              <PlatformWindowControls 
                config={platformConfig}
                onClose={handleCloseWindow}
                onMaximize={handleMaximizeWindow}
                onMinimize={handleMinimizeWindow}
              />
            </div>
          )}
        </div>
      </div>
      )}

      {/* =====================================================================
          SECTION 2 & 3: PLUGGABLE LAYOUT ENGINE CONTAINER SHELL
          - Delegates container structure cleanly to the injected LayoutEngineAdapter
            (e.g. SeamGrid 5-zone OS-adaptive engine or standalone Classic IDE).
         ===================================================================== */}
      <div className="flex-1 min-h-0 min-w-0 relative flex flex-col z-0">
        {(() => {
          const rendered = layoutEngine?.renderContainer?.({
            containerId: currentPanel.id,
            panel: currentPanel,
            panels,
            childPanels: dockedChildren,
            hideOriginalContent: true,
            hasSubheaderRow: shouldRenderMenuBar,
            renderSubheaderCell: shouldRenderMenuBar ? renderMenuBarStrip : undefined,
            renderSelfBodyCell: () => (
              <div className="flex-1 w-full h-full flex flex-col items-center justify-center pointer-events-none opacity-20" />
            ),
            callbacks: {
              onClose: actions.onClosePanel,
              onUndock: actions.onUndockPanel,
              onToggleFullScreen: actions.onToggleFullScreen,
              onToggleCollapse: actions.onToggleCollapse,
              onPopout: actions.onPopout,
              onDragStart: actions.onPanelDragStart,
            },
          });

          if (rendered !== undefined && rendered !== null) {
            return rendered as React.ReactNode;
          }

          return (
            <>
              {shouldRenderMenuBar && <div className="h-8 shrink-0">{renderMenuBarStrip()}</div>}
              <div className="flex-1 min-h-0 min-w-0 flex gap-1 p-1">
                {dockedChildren.map((child) => (
                  <div key={child.id} className="flex-1 min-w-0 min-h-0 flex">
                    <PanelWrapper
                      panel={child}
                      onClose={actions.onClosePanel}
                      onUndock={actions.onUndockPanel}
                      onToggleFullScreen={actions.onToggleFullScreen}
                      onToggleCollapse={actions.onToggleCollapse}
                      onPopout={actions.onPopout}
                      onDragStart={actions.onPanelDragStart}
                    />
                  </div>
                ))}
              </div>
            </>
          );
        })()}

        {floatingChildren.map(p => (
          <FloatingWindow 
            key={p.id}
            panel={p}
            onClose={actions.onClosePanel}
            onDock={actions.onDockFloatingPanel}
            onUpdatePosition={actions.onUpdateFloatingPos}
            onToggleFullScreen={actions.onToggleFullScreen}
            onToggleCollapse={actions.onToggleCollapse}
            onPopout={actions.onPopout}
            onDragStart={actions.onPanelDragStart}
          />
        ))}
      </div>

      {props.extraModals}

      {/* =====================================================================
          SECTION 5: TOUCH MODE FEEDBACK (PRODUCTION COMPONENT)
         ===================================================================== */}
      <RadialHoldIndicator />
    </div>
  );
}

export default AppFrame;
