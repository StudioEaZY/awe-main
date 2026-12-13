import React from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { Panel } from '../../../toolkit/types';
import { PanelTitlebar } from '../../../toolkit/PanelTitlebar';
import { PanelSubheader } from '../../../toolkit/PanelSubheader';
import { PanelBody } from '../../../toolkit/PanelBody';
import { globalPanelRegistry } from '../../../toolkit/PanelRegistry';
import { PanelContextMenu, ContextMenuActions } from '../PanelContextMenu';
import { usePopoutState } from './usePopoutState';
import { PopoutHeaderTabs } from './PopoutHeaderTabs';
import { PopoutGripFeedbackBar } from './PopoutGripFeedbackBar';
import { PopoutDockingHud } from './PopoutDockingHud';

export interface PopoutPanelContainerProps {
  /**
   * Optional custom panel descriptor. If omitted, reconstructed from URL params and localStorage.
   */
  panel?: Panel;
  /**
   * Optional callback when restoration is triggered.
   */
  onRestore?: (panelId: string) => void;
  /**
   * Optional callback when window close is requested.
   */
  onClose?: (panelId: string) => void;
}

/**
 * 1-to-1 Independent Popout Window Container (Toolkit Extended)
 * 
 * Recreates the exact authentic AWE panel chrome (Titlebar, Header/Tabs, Subheader, Grip Handle, Body, Context Menu)
 * inside a detached standalone OS/browser window with bidirectional IPC docking synchronization.
 */
export const PopoutPanelContainer: React.FC<PopoutPanelContainerProps> = ({
  panel: propPanel,
  onRestore: propOnRestore,
  onClose: propOnClose,
}) => {
  const {
    panel,
    setPanel,
    isFullscreen,
    setIsFullscreen,
    isCollapsed,
    setIsCollapsed,
    activeTabId,
    setActiveTabId,
    isDraggingGrip,
    activeDropZone,
    contextMenu,
    handleRestoreToMain,
    handleCloseWindow,
    handleGripPointerDown,
    handleOpenContextMenu,
    handleCloseContextMenu,
  } = usePopoutState({
    propPanel,
    propOnRestore,
    propOnClose,
  });

  // Context Menu Actions Adapter
  const contextMenuActions: ContextMenuActions = {
    onUndock: () => {},
    onDock: () => handleRestoreToMain(),
    onToggleFullScreen: () => setIsFullscreen((prev) => !prev),
    onToggleCollapse: () => setIsCollapsed((prev) => !prev),
    onClose: handleCloseWindow,
    onPopout: undefined, // Already in popout mode
    onUpdatePanel: (id, updates) => {
      setPanel((prev) => ({ ...prev, ...updates }));
    },
    onLog: (msg, type) => {
      console.log(`[Popout] ${type || 'info'}:`, msg);
    },
  };

  // Resolve component to render in body
  const RegisteredComponent = globalPanelRegistry.get(panel.type);

  return (
    <div
      className={`h-screen w-screen flex flex-col bg-neutral-900 text-neutral-100 select-none overflow-hidden font-mono transition-all duration-150 ${
        isFullscreen ? 'fixed inset-0 z-50' : ''
      } ${
        isDraggingGrip && activeDropZone
          ? 'ring-4 ring-emerald-400/90 shadow-[0_0_40px_rgba(52,211,153,0.5)] border border-emerald-400'
          : isDraggingGrip
            ? 'ring-2 ring-sky-500/80 shadow-[0_0_30px_rgba(14,165,233,0.4)] border border-sky-400/70'
            : 'border border-neutral-800'
      }`}
      onContextMenu={handleOpenContextMenu}
    >
      {/* 1. PanelTitlebar Primitive */}
      <PanelTitlebar
        panel={panel}
        isFloating={true}
        onDoubleClick={() => handleRestoreToMain()}
        onToggleFullScreen={() => setIsFullscreen((prev) => !prev)}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        isCollapsed={isCollapsed}
        onClose={handleCloseWindow}
        onContextMenu={handleOpenContextMenu}
        className={`shrink-0 h-7 px-2.5 transition-colors flex items-center justify-between border-b ${
          isDraggingGrip && activeDropZone
            ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-100'
            : isDraggingGrip
              ? 'bg-sky-950/80 border-sky-500/50 text-sky-100'
              : 'bg-neutral-800/90 border-neutral-700/80 text-neutral-100'
        }`}
      >
        {/* Custom Popout Badge and Quick Actions */}
        <div className="flex items-center gap-2 pl-2">
          <span
            className={`text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded border transition-colors ${
              isDraggingGrip && activeDropZone
                ? 'bg-emerald-500/30 text-emerald-300 border-emerald-400/50 font-bold animate-pulse'
                : isDraggingGrip
                  ? 'bg-sky-500/30 text-sky-300 border-sky-400/50 font-semibold'
                  : 'bg-sky-500/20 text-sky-400 border-sky-500/30'
            }`}
          >
            {isDraggingGrip ? (activeDropZone ? `Ready to Dock: ${activeDropZone.toUpperCase()}` : 'Docking Mode') : 'Independent Window'}
          </span>
          <button
            onClick={() => handleRestoreToMain()}
            className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-sky-600/30 hover:bg-sky-600/50 text-sky-200 border border-sky-500/40 transition-colors"
            title="Restore to Main Window (Ctrl+Shift+R)"
          >
            <ArrowDownToLine size={11} />
            <span>Restore</span>
          </button>
        </div>
      </PanelTitlebar>

      {/* 2. PanelHeader Primitive (Tab Strip) */}
      <PopoutHeaderTabs
        panel={panel}
        activeTabId={activeTabId}
        onSelectTab={(tabId) => {
          setActiveTabId(tabId);
          setPanel((prev) => ({
            ...prev,
            state: { ...prev.state, activeTabId: tabId },
          }));
        }}
        onCloseTab={(tabId) => {
          const currentTabs = panel.state?.tabs || [];
          const nextTabs = currentTabs.filter((t: any) => t.id !== tabId);
          setPanel((prev) => ({
            ...prev,
            state: {
              ...prev.state,
              tabs: nextTabs,
              activeTabId: nextTabs[0]?.id || 'main',
            },
          }));
        }}
        onAddTab={() => {
          const currentTabs = panel.state?.tabs || [];
          const newTabId = `tab-${Date.now()}`;
          const nextTabs = [
            ...currentTabs,
            { id: newTabId, title: `Tab ${currentTabs.length + 1}`, type: panel.type },
          ];
          setPanel((prev) => ({
            ...prev,
            state: {
              ...prev.state,
              tabs: nextTabs,
              activeTabId: newTabId,
            },
          }));
          setActiveTabId(newTabId);
        }}
      />

      {/* 3. PanelSubheader Primitive */}
      <PanelSubheader
        panel={panel}
        className="shrink-0 h-6 bg-neutral-900 border-b border-neutral-800/80 px-2 flex items-center justify-between text-[10px] text-neutral-400"
      >
        <div className="flex items-center gap-2">
          <span>Type: <span className="text-neutral-300">{panel.type}</span></span>
          <span>•</span>
          <span>Role: <span className="text-neutral-300">{panel.variant || 'standard'}</span></span>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[9px] text-neutral-500">
            {isDraggingGrip ? 'Drop on workspace zone to dock • ESC to cancel' : 'Drag handle to dock back to host'}
          </span>
        </div>
      </PanelSubheader>

      {/* 4. PanelHandle Primitive (Tactile Grip & Docking Feedback) */}
      <PopoutGripFeedbackBar
        panel={panel}
        isDraggingGrip={isDraggingGrip}
        activeDropZone={activeDropZone}
        onGripPointerDown={handleGripPointerDown}
        onContextMenu={handleOpenContextMenu}
      />

      {/* 5. PanelBody Primitive */}
      {!isCollapsed && (
        <PanelBody panel={panel} className="flex-1 overflow-auto bg-neutral-900 p-2 relative">
          {RegisteredComponent ? (
            <RegisteredComponent panel={panel} state={panel.state} />
          ) : panel.component ? (
            typeof panel.component === 'function' ? (
              <panel.component panel={panel} state={panel.state} />
            ) : (
              panel.component
            )
          ) : panel.customContent ? (
            <div className="p-4 text-xs font-mono text-neutral-300 whitespace-pre-wrap">
              {panel.customContent}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-neutral-400 p-4 text-center">
              <span className="text-sm font-semibold mb-1">Detached Panel: {panel.title}</span>
              <span className="text-xs text-neutral-500">
                Type "{panel.type}" registered on host workspace process.
              </span>
            </div>
          )}

          {/* Floating Docking HUD Overlay */}
          <PopoutDockingHud
            isDraggingGrip={isDraggingGrip}
            activeDropZone={activeDropZone}
          />
        </PanelBody>
      )}

      {/* Context Menu Portal */}
      {contextMenu.visible && (
        <PanelContextMenu
          panel={panel}
          x={contextMenu.x}
          y={contextMenu.y}
          actions={{
            ...contextMenuActions,
            onPopout: undefined,
          }}
          onCloseMenu={handleCloseContextMenu}
          customItems={[
            {
              id: 'ctx-restore',
              label: 'Restore to Main Window',
              icon: 'undock',
              shortcut: 'Ctrl+Shift+R',
              dividerAfter: true,
              onClick: () => handleRestoreToMain(),
            },
          ]}
        />
      )}
    </div>
  );
};

export default PopoutPanelContainer;
