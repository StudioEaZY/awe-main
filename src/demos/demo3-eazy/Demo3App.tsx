import React, { useState, useRef, useMemo, useCallback } from 'react';

// Import isolated developer toolkit layout engine
import { useWorkspaceState } from '../../toolkit/useWorkspaceState';
import WorkspaceLayout from '../../toolkit/WorkspaceLayout';

// Import app panels and shared dependencies
import { DemoAppContext } from '../../DemoAppContext';
import { registerSharedPanels } from '../shared-registry';
import PanelCreatorModal, { PanelOption } from '../../toolkit-extended/labs/panel-creator/PanelCreatorModal';
import { PluginManagerModal } from '../plugins';
import { CommandDef } from '../../toolkit/CommandRegistry';
import { DEMO_PAYLOAD_OPTIONS } from '../demoPayloadOptions';
import { usePanelContextMenu } from '../../toolkit-extended/PanelContextMenu';
import { createLocalStoragePersistenceAdapter } from '../../toolkit-extended/persistence/LocalStoragePersistenceAdapter';
import { PopoutPanelContainer } from '../../toolkit-extended';

// Modular SoC slices
import { SYSTEM_LAYOUTS } from './constants';
import { useCanvasState } from './useCanvasState';
import { useConsoleCommands } from './useConsoleCommands';
import { useDemoHotkeys } from './useDemoHotkeys';

export default function Demo3App() {
  const urlParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const isPopoutMode = urlParams.get('popout') === 'true';
  const popoutPanelType = urlParams.get('panelType');

  // Logging and terminal CLI hook
  const { logs, log, handleExecuteCommand, clearLogs } = useConsoleCommands();

  // Canvas elements state hook
  const {
    elements,
    setElements,
    selectedId,
    handleSelectElement,
    handleUpdateElement,
    handleAddElement,
    handleDeleteElement,
    handleOpenFile,
  } = useCanvasState(log);

  // Persistence adapter from Extended
  const persistenceAdapter = useRef(
    createLocalStoragePersistenceAdapter({ storagePrefix: 'awe_demo3_eazy' })
  ).current;

  // Workspace layout state engine
  const workspace = useWorkspaceState({
    systemLayouts: SYSTEM_LAYOUTS,
    defaultActiveLayoutId: 'preset-eazy-v9',
    persistenceAdapter,
    onLog: log,
  });

  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;

  // Modal visibility states
  const [showPanelCreator, setShowPanelCreator] = useState(false);
  const [showPluginManager, setShowPluginManager] = useState(false);

  React.useEffect(() => {
    const handleOpenPluginManager = () => setShowPluginManager(true);
    window.addEventListener('awe:open-plugin-manager', handleOpenPluginManager);
    return () => window.removeEventListener('awe:open-plugin-manager', handleOpenPluginManager);
  }, []);

  const handleOpenRegistryManager = useCallback(() => {
    const existing = workspace.panels.find((p) => p.type === 'registry-manager');
    if (existing) {
      workspace.handleFocusPanel(existing.id);
    } else {
      workspace.handleCreatePanel({
        id: 'registry-manager-panel',
        title: 'Registry Manager',
        type: 'registry-manager',
        variant: 'core',
        zone: 'floating',
        floatingPos: { x: 180, y: 80, width: 920, height: 640, zIndex: 650 },
      });
    }
  }, [workspace]);

  // Desktop context menu hook
  const { handlePanelContextMenu, ContextMenuPortal } = usePanelContextMenu({
    onUndock: workspace.handleUndockPanel,
    onDock: workspace.handleDockFloatingPanel,
    onToggleFullScreen: workspace.handleToggleFullScreen,
    onPopout: workspace.handlePopoutPanel,
    onToggleCollapse: workspace.handleToggleCollapse,
    onClose: workspace.handleClosePanel,
    onUpdatePanel: workspace.handleUpdatePanel,
    onCreatePanel: workspace.handleCreatePanel,
    onOpenRegistry: handleOpenRegistryManager,
    onOpenRegistryManager: handleOpenRegistryManager,
    onResetLayout: () => workspaceRef.current.handleResetLayouts(),
    onLog: log,
  });

  // Global hotkeys, command registry bindings, and system mode transforms
  useDemoHotkeys({
    eventBus: workspace.eventBus,
    workspaceRef,
    setShowPanelCreator,
    setPanels: workspace.setPanels,
    onLog: log,
  });

  const handleCreatePanels = (selected: PanelOption[]) => {
    selected.forEach((opt, idx) => {
      setTimeout(() => {
        workspace.handleCreateTemplatePanel(opt.title, opt.variant, opt.registryType, opt.headerVariant, opt.state);
      }, idx * 50);
    });
    setShowPanelCreator(false);
  };

  const handleCreatePaletteFromCommands = (title: string, cmds: CommandDef[]) => {
    workspace.handleCreatePanel({
      title,
      type: 'toolbar',
      variant: 'standard',
      headerVariant: 'unified',
      floatingPos: { x: 260 + Math.random() * 40, y: 120 + Math.random() * 40, width: 220, height: 260, zIndex: 650 },
      state: {
        commands: cmds.map((c) => ({ id: c.id, name: c.name, icon: c.icon, shortcut: c.shortcut })),
      },
    });
    log(`Created custom command palette: "${title}"`, 'success');
  };

  const handleOpenPanelCreator = useCallback(() => setShowPanelCreator(true), []);

  const demoContextValue = useMemo(() => ({
    elements,
    selectedId,
    onSelect: handleSelectElement,
    onUpdateElement: handleUpdateElement,
    onAddElement: handleAddElement,
    onDeleteElement: handleDeleteElement,
    theme: workspace.theme,
    panelsCount: workspace.panels.length,
    layoutsCount: workspace.layouts.length,
    onReorderElements: setElements,
    onOpenFile: handleOpenFile,
    logs,
    onClearLogs: clearLogs,
    onExecuteCommand: handleExecuteCommand,
    handleUpdatePanel: workspace.handleUpdatePanel,
    onOpenPanelCreator: handleOpenPanelCreator,
  }), [
    elements,
    selectedId,
    handleSelectElement,
    handleUpdateElement,
    handleAddElement,
    handleDeleteElement,
    workspace.theme,
    workspace.panels.length,
    workspace.layouts.length,
    setElements,
    handleOpenFile,
    logs,
    clearLogs,
    handleExecuteCommand,
    workspace.handleUpdatePanel,
    handleOpenPanelCreator,
  ]);

  if (isPopoutMode && popoutPanelType) {
    registerSharedPanels();
    return (
      <DemoAppContext.Provider value={demoContextValue}>
        <PopoutPanelContainer />
      </DemoAppContext.Provider>
    );
  }

  return (
    <DemoAppContext.Provider value={demoContextValue}>
      <WorkspaceLayout
        zoningMode="eazy"
        eventBus={workspace.eventBus}
        panels={workspace.panels}
        leftWidth={workspace.leftWidth}
        rightWidth={workspace.rightWidth}
        bottomHeight={workspace.bottomHeight}
        draggedPanel={workspace.draggedPanel}
        resizingZone={workspace.resizingZone}
        focusedPanelId={workspace.focusedPanelId}
        onStartResizing={workspace.onStartResizing}
        onPanelDragStart={workspace.handlePanelDragStart}
        onArmDock={workspace.handleArmDock}
        onDropToZone={workspace.handleDropToZone}
        onDockFloatingPanel={workspace.handleDockFloatingPanel}
        onUndockPanel={workspace.handleUndockPanel}
        onPopout={workspace.handlePopoutPanel}
        onToggleFullScreen={workspace.handleToggleFullScreen}
        onToggleCollapse={workspace.handleToggleCollapse}
        onFocusPanel={workspace.handleFocusPanel}
        onUpdateFloatingPos={workspace.handleUpdateFloatingPos}
        onClosePanel={workspace.handleClosePanel}
        onCancelDock={workspace.handleCancelDock}
        onUpdatePanel={workspace.handleUpdatePanel}
        onPanelContextMenu={handlePanelContextMenu}
        headerComponent={null}
        footerComponent={null}
      />

      {ContextMenuPortal}

      {showPanelCreator && (
        <PanelCreatorModal
          onClose={() => setShowPanelCreator(false)}
          onCreatePanels={handleCreatePanels}
          payloadOptions={DEMO_PAYLOAD_OPTIONS}
        />
      )}

      {showPluginManager && (
        <PluginManagerModal
          isOpen={showPluginManager}
          onClose={() => setShowPluginManager(false)}
        />
      )}
    </DemoAppContext.Provider>
  );
}
