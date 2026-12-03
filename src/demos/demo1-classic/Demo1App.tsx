import React, { useState, useRef, useCallback } from 'react';
import { useWorkspaceState } from '../../toolkit/useWorkspaceState';
import WorkspaceLayout from '../../toolkit/WorkspaceLayout';
import { DemoAppContext } from '../../DemoAppContext';
import { LayoutBar } from '../../toolkit-extended/labs/legacy';
import PanelCreatorModal, { PanelOption } from '../../toolkit-extended/labs/panel-creator/PanelCreatorModal';
import { DEMO_PAYLOAD_OPTIONS } from '../demoPayloadOptions';
import { usePanelContextMenu } from '../../toolkit-extended/PanelContextMenu';
import { ClassicIdeZoning } from '../../toolkit-extended/zoning';
import { createLocalStoragePersistenceAdapter } from '../../toolkit-extended/persistence/LocalStoragePersistenceAdapter';
import { PopoutPanelContainer } from '../../toolkit-extended';
import { registerSharedPanels } from '../shared-registry';

// Sub-components & hooks decomposed via Separation of Concerns
import { SYSTEM_LAYOUTS } from './constants';
import { useCanvasState } from './useCanvasState';
import { useConsoleCommands } from './useConsoleCommands';
import { useDemoHotkeys } from './useDemoHotkeys';
import { Demo1Footer } from './Demo1Footer';

export default function Demo1App() {
  const urlParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const isPopoutMode = urlParams.get('popout') === 'true';
  const popoutPanelType = urlParams.get('panelType');

  // Persistence adapter from Extended
  const persistenceAdapter = useRef(
    createLocalStoragePersistenceAdapter({ storagePrefix: 'awe_demo1_classic' })
  ).current;

  // Modals state
  const [showPanelCreator, setShowPanelCreator] = useState(false);

  // Layout engine state ref for decoupled callbacks
  const workspaceRef = useRef<any>(null);

  const handleOpenRegistryManager = useCallback(() => {
    const panels = (workspaceRef.current?.panels || []) as any[];
    const existing = panels.find((p) => p.type === 'registry-manager');
    if (existing) {
      workspaceRef.current?.handleFocusPanel(existing.id);
    } else {
      workspaceRef.current?.handleCreatePanel({
        id: 'registry-manager-panel',
        title: 'Registry Manager',
        type: 'registry-manager',
        variant: 'core',
        zone: 'floating',
        floatingPos: { x: 180, y: 80, width: 920, height: 640, zIndex: 650 },
      });
    }
  }, []);

  // 1. Console & logging concern
  const { logs, log, clearLogs, handleExecuteCommand } = useConsoleCommands({
    onAddElement: (type) => canvas.handleAddElement(type),
    setTheme: (theme) => workspace.setTheme(theme),
    layouts: workspaceRef.current?.layouts || [],
    onSelectLayout: (id) => workspace.handleSelectLayout(id),
  });

  // 2. Interactive canvas elements concern
  const canvas = useCanvasState({ onLog: log });

  // 3. Workspace state engine
  const workspace = useWorkspaceState({
    systemLayouts: SYSTEM_LAYOUTS,
    defaultActiveLayoutId: 'preset-standard-v3',
    persistenceAdapter,
    onLog: log,
  });
  workspaceRef.current = workspace;

  // 4. Hotkeys and command registry concern
  const handleReset = useCallback(() => {
    workspaceRef.current?.handleResetLayouts();
  }, []);

  useDemoHotkeys({
    eventBus: workspace.eventBus,
    onResetLayout: handleReset,
    onOpenPanelCreator: () => setShowPanelCreator(true),
    onToggleRegistryManager: handleOpenRegistryManager,
    log,
  });

  // 5. Extended Desktop Context Menu hook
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
    onResetLayout: handleReset,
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

  const demoContextValue = {
    elements: canvas.elements,
    selectedId: canvas.selectedId,
    onSelect: canvas.handleSelectElement,
    onUpdateElement: canvas.handleUpdateElement,
    onAddElement: canvas.handleAddElement,
    onDeleteElement: canvas.handleDeleteElement,
    theme: workspace.theme,
    panelsCount: workspace.panels.length,
    layoutsCount: workspace.layouts.length,
    onReorderElements: canvas.setElements,
    onOpenFile: canvas.handleOpenFile,
    logs,
    onClearLogs: clearLogs,
    onExecuteCommand: handleExecuteCommand,
    handleUpdatePanel: workspace.handleUpdatePanel,
    onOpenPanelCreator: () => setShowPanelCreator(true),
  };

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
        zoningMode="classic"
        zoningComponent={ClassicIdeZoning}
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
        onCancelDock={workspace.handleCancelDock}
        onDropToZone={workspace.handleDropToZone}
        onDockFloatingPanel={workspace.handleDockFloatingPanel}
        onUndockPanel={workspace.handleUndockPanel}
        onPopout={workspace.handlePopoutPanel}
        onToggleFullScreen={workspace.handleToggleFullScreen}
        onToggleCollapse={workspace.handleToggleCollapse}
        onFocusPanel={workspace.handleFocusPanel}
        onUpdateFloatingPos={workspace.handleUpdateFloatingPos}
        onClosePanel={workspace.handleClosePanel}
        onUpdatePanel={workspace.handleUpdatePanel}
        onPanelContextMenu={handlePanelContextMenu}
        headerComponent={
          <LayoutBar
            layouts={workspace.layouts}
            activeLayoutId={workspace.activeLayoutId}
            onSelectLayout={workspace.handleSelectLayout}
            onSaveLayout={workspace.handleSaveActiveLayout}
            onDeleteLayout={workspace.handleDeleteActiveLayout}
            onResetLayouts={workspace.handleResetLayouts}
            onCreateCustomPanel={workspace.handleCreateCustomPanelOnFly}
            onCreateTemplatePanel={workspace.handleCreateTemplatePanel}
            theme={workspace.theme}
            onToggleTheme={() => workspace.setTheme(workspace.theme === 'dark' ? 'light' : 'dark')}
          />
        }
        footerComponent={<Demo1Footer panelsCount={workspace.panels.length} />}
      />

      {/* Context Menu Portal for Panel Handles and Headers */}
      {ContextMenuPortal}

      {showPanelCreator && (
        <PanelCreatorModal
          onClose={() => setShowPanelCreator(false)}
          onCreatePanels={handleCreatePanels}
          payloadOptions={DEMO_PAYLOAD_OPTIONS}
        />
      )}
    </DemoAppContext.Provider>
  );
}
