import React, { useState, useRef, useMemo, useCallback } from 'react';

// Import isolated developer toolkit layout engine
import { createSeamLayoutEngine } from '../../toolkit';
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
import {
  DEFAULT_VISUALIZER_IDS,
  HistoryBoundaryToast,
  PopoutPanelContainer,
  UseWorkspaceHistoryReturn,
  WorkspaceHistoryProvider,
  createClassicIdeLayoutEngine,
  createTabbedStackEngine,
  loadAweModules,
  registerDefaultVisualizers,
  useWorkspaceHistory,
} from '../../toolkit-extended';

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

  const historyRef = useRef<UseWorkspaceHistoryReturn | undefined>(undefined);

  // Canvas elements state hook (pipes document changes into unified interleaved undo/redo)
  const {
    elements,
    setElements,
    selectedId,
    documentHistoryAdapter,
    handleSelectElement,
    handleUpdateElement,
    handleAddElement,
    handleDeleteElement,
    handleOpenFile,
  } = useCanvasState(log, () => historyRef.current?.recordDocumentChange());

  // Persistence adapter from Extended
  const persistenceAdapter = useRef(
    createLocalStoragePersistenceAdapter({ storagePrefix: 'awe_demo3_eazy' })
  ).current;

  // Call-site LayoutEngineAdapter selection (tree-shakeable SeamGrid vs ClassicIDE vs TabbedStack)
  const [engineKind, setEngineKind] = useState<'seam-grid' | 'classic-ide' | 'tabbed-stack'>('seam-grid');
  const pendingSeamProfileRef = useRef<string | null>(null);

  const layoutEngine = useMemo(() => {
    if (engineKind === 'classic-ide') {
      return createClassicIdeLayoutEngine({
        leftWidth: SYSTEM_LAYOUTS[0].leftWidth,
        rightWidth: SYSTEM_LAYOUTS[0].rightWidth,
        bottomHeight: SYSTEM_LAYOUTS[0].bottomHeight,
      });
    }
    if (engineKind === 'tabbed-stack') {
      return createTabbedStackEngine();
    }
    return createSeamLayoutEngine({
      initialPanels: SYSTEM_LAYOUTS[0].panels,
      profileId: pendingSeamProfileRef.current ?? undefined,
    });
  }, [engineKind]);

  // Workspace layout state engine (delegates entirely to injected LayoutEngineAdapter)
  const workspace = useWorkspaceState({
    systemLayouts: SYSTEM_LAYOUTS,
    defaultActiveLayoutId: 'preset-eazy-v9',
    persistenceAdapter,
    layoutEngine,
    onLog: log,
  });

  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;

  // Modal visibility states
  const [showPanelCreator, setShowPanelCreator] = useState(false);
  const [showPluginManager, setShowPluginManager] = useState(false);

  React.useEffect(() => {
    registerDefaultVisualizers();
    const disposeModules = loadAweModules(import.meta.glob('./awe-modules/**/*.{ts,tsx}', { eager: true }));
    const handleOpenPluginManager = () => setShowPluginManager(true);
    const handleEngineSwitch = (ev: Event) => {
      const detail = (ev as CustomEvent<{
        engine: 'seam-grid' | 'classic-ide' | 'tabbed-stack';
        profileId?: string;
      }>).detail;
      if (!detail) return;
      if (detail.engine === 'seam-grid' && detail.profileId) {
        pendingSeamProfileRef.current = detail.profileId;
      }
      setEngineKind(detail.engine);
      if (detail.engine === 'seam-grid' && detail.profileId) {
        workspaceRef.current.handleSetProfile?.(detail.profileId);
      }
      window.dispatchEvent(
        new CustomEvent('awe:layout-engine-changed', {
          detail: { engine: detail.engine, profileId: detail.profileId },
        })
      );
    };
    const handleEngineQuery = () => {
      const engId = workspaceRef.current.layoutEngine?.id;
      window.dispatchEvent(
        new CustomEvent('awe:layout-engine-changed', {
          detail: {
            engine:
              engId === 'awe.engine.classic-ide'
                ? 'classic-ide'
                : engId === 'awe.engine.tabbed-stack'
                  ? 'tabbed-stack'
                  : 'seam-grid',
            profileId: workspaceRef.current.activeProfileId ?? 'seam-mosaic',
          },
        })
      );
    };
    window.addEventListener('awe:open-plugin-manager', handleOpenPluginManager);
    window.addEventListener('awe:layout-engine-switch', handleEngineSwitch);
    window.addEventListener('awe:layout-engine-query', handleEngineQuery);
    return () => {
      disposeModules?.();
      window.removeEventListener('awe:open-plugin-manager', handleOpenPluginManager);
      window.removeEventListener('awe:layout-engine-switch', handleEngineSwitch);
      window.removeEventListener('awe:layout-engine-query', handleEngineQuery);
    };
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

  // Desktop context menu hook (Zero-Cost Opt-In: Dev stop-gap only)
  const { handlePanelContextMenu, ContextMenuPortal } = usePanelContextMenu(
    {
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
    },
    { devMode: Boolean((import.meta as any).env?.DEV) }
  );

  // Extended unified interleaved Document + Layout Undo / Redo adapter (Ctrl+Z / Ctrl+Shift+Z)
  const history = useWorkspaceHistory({
    enabled: true,
    documentAdapter: documentHistoryAdapter,
    panels: workspace.panels,
    containerLayouts: workspace.containerLayouts,
    setPanels: workspace.setPanels,
    layoutEngine,
    isGestureActive: Boolean(workspace.draggedPanel || workspace.resizingZone),
    gestureLabel: workspace.draggedPanel ? 'Move / Dock Panel' : 'Resize Seam Track',
  });
  historyRef.current = history;

  // Global hotkeys, command registry bindings, and system mode transforms
  useDemoHotkeys({
    eventBus: workspace.eventBus,
    workspaceRef,
    historyRef,
    setShowPanelCreator,
    setPanels: workspace.setPanels,
    onLog: log,
  });

  const handleCreatePanels = (selected: PanelOption[]) => {
    workspace.handleCreatePanels(
      selected.map((opt) => ({
        title: opt.title,
        type: opt.registryType,
        variant: opt.variant,
        headerVariant: opt.headerVariant,
        state: opt.state,
        useBlueprint: opt.useBlueprint,
      }))
    );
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
      <WorkspaceHistoryProvider adapter={history.adapter}>
        <WorkspaceLayout
        zoningMode="eazy"
        eventBus={workspace.eventBus}
        spatialTracker={workspace.spatialTracker}
        layoutEngine={workspace.layoutEngine}
        activeProfileId={workspace.activeProfileId}
        containerLayouts={workspace.containerLayouts}
        seamGrids={workspace.seamGrids}
        computedSeamZones={workspace.computedSeamZones}
        activeSeamZone={workspace.activeSeamZone}
        hoveredPanelTarget={workspace.hoveredPanelTarget}
        contextualTabTarget={workspace.contextualTabTarget}
        visualizerDropResolution={workspace.visualizerDropResolution}
        pointerPos={workspace.pointerPos}
        dropPolicy={workspace.dropPolicy}
        lifetimeMode="geometry-overlay"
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
        onResizeSeamTrack={workspace.handleResizeSeamTrack}
        onSetDockedPanelSize={workspace.handleSetDockedPanelSize}
        onCommitSeamZone={workspace.handleCommitSeamZone}
        onCommitTabStack={workspace.handleCommitTabStack}
        onSetAppFrameSubheaderVisible={workspace.handleSetAppFrameSubheaderVisible}
        onSetDropPolicy={workspace.handleSetDropPolicy}
        onSetProfile={workspace.handleSetProfile}
        onPromoteToGroupWindow={workspace.handlePromoteToGroupWindow}
        onPanelContextMenu={handlePanelContextMenu}
        headerComponent={null}
        footerComponent={null}
      />
      </WorkspaceHistoryProvider>

      {ContextMenuPortal}

      <HistoryBoundaryToast
        prompt={history.boundaryPrompt}
        onEnterLayout={history.enterLayoutUndo}
        onContinueDocument={() => history.undo()}
        onDismiss={history.dismissBoundaryPrompt}
      />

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
