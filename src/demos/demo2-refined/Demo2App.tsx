import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SceneElement, Layout, LogMessage, Panel } from '../../types';

// Import our isolated developer toolkit layout engine
import { useWorkspaceState } from '../../toolkit/useWorkspaceState';
import WorkspaceLayout from '../../toolkit/WorkspaceLayout';
import { globalPanelRegistry } from '../../toolkit/PanelRegistry';
import { usePanelContext, useWorkspace } from '../../toolkit/WorkspaceContext';

// Import app panels
import { LayoutBar } from '../../toolkit-extended/labs/legacy';
import { DemoAppContext, useDemoApp } from '../../DemoAppContext';
import { registerSharedPanels } from '../shared-registry';
import PanelCreatorModal, { PanelOption } from '../../toolkit-extended/labs/panel-creator/PanelCreatorModal';
import { CommandDef, globalCommandRegistry } from '../../toolkit/CommandRegistry';
import { registerDefaultCommands } from '../../toolkit-extended/defaultCommands';
import { DEMO_PAYLOAD_OPTIONS } from '../demoPayloadOptions';
import { usePanelContextMenu } from '../../toolkit-extended/PanelContextMenu';
import { createLocalStoragePersistenceAdapter } from '../../toolkit-extended/persistence/LocalStoragePersistenceAdapter';
import { PopoutPanelContainer } from '../../toolkit-extended';

// Default initial elements inside viewport
const DEFAULT_ELEMENTS: SceneElement[] = [
  {
    id: 'rect-orange',
    name: 'Primary Frame background',
    type: 'rectangle',
    x: 40,
    y: 60,
    width: 240,
    height: 180,
    color: '#3b82f6',
    opacity: 0.85,
    rotation: 0,
  },
];

// Factory Preset layouts
const SYSTEM_LAYOUTS: Layout[] = [
  {
    id: 'preset-refined-v2',
    name: 'Refined UI - Fully Floating App',
    isSystem: true,
    leftWidth: 0,
    rightWidth: 0,
    bottomHeight: 0,
    panels: [
      { 
        id: 'app-root', 
        title: 'AWE Workspace', 
        type: 'app-frame', 
        zone: 'center', 
        headerVariant: 'custom', 
        state: { resizeEdges: ['top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'] } 
      },
      { id: 'viewport', parentId: 'app-root', title: 'Interactive Canvas', type: 'viewport', zone: 'center', variant: 'core' },
      { id: 'explorer', parentId: 'app-root', title: 'File Explorer', type: 'explorer', zone: 'left', variant: 'standard' },
      { id: 'properties', parentId: 'app-root', title: 'Property Inspector', type: 'properties', zone: 'right', variant: 'standard' },
      { id: 'tools', title: 'Photoshop Tools', type: 'toolbar', zone: 'floating', variant: 'standard', headerVariant: 'unified', collapseMode: 'icon-only', collapsedSize: 46, floatingPos: { x: 280, y: 150, width: 46, height: 500, zIndex: 600 } },
    ],
  },
];

export default function Demo2App() {
  const urlParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const isPopoutMode = urlParams.get('popout') === 'true';
  const popoutPanelType = urlParams.get('panelType');
  const popoutTitle = urlParams.get('title') || 'AWE Popout Pane';
  const popoutPanelId = urlParams.get('panelId');

  // Console output log state
  const [logs, setLogs] = useState<LogMessage[]>([]);

  // Synchronize log appends with local console screen
  const log = useCallback((text: string, type: LogMessage['type'] = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [
      ...prev,
      {
        id: `log-${Date.now()}-${Math.random()}`,
        timestamp,
        text,
        type,
      },
    ]);
  }, []);

  // Persistence adapter addon from Extended
  const persistenceAdapter = useRef(
    createLocalStoragePersistenceAdapter({ storagePrefix: 'awe_demo2_refined' })
  ).current;

  // Instantiate our generic open source layout engine!
  const workspace = useWorkspaceState({
    systemLayouts: SYSTEM_LAYOUTS,
    defaultActiveLayoutId: 'preset-refined-v2',
    persistenceAdapter,
    onLog: log,
  });

  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;

  // Modal states
  const [showPanelCreator, setShowPanelCreator] = useState(false);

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

  // Extended Desktop Context Menu hook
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

  // Interactive core elements
  const [elements, setElements] = useState<SceneElement[]>(DEFAULT_ELEMENTS);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleCreatePanels = (selected: PanelOption[]) => {
    selected.forEach((opt, idx) => {
      setTimeout(() => {
        workspace.handleCreateTemplatePanel(opt.title, opt.variant, opt.registryType, opt.headerVariant, opt.state);
      }, idx * 50);
    });
    setShowPanelCreator(false);
  };

  // Initial greeting logs and command registry bindings (runs once on mount)
  useEffect(() => {
    registerSharedPanels();
    registerDefaultCommands();
    log('Desktop Workspace Shell loaded. Unified State Engine mounted.', 'success');

    globalCommandRegistry.register({
      id: 'awe.layout.reset',
      aliases: ['cmd:layout-reset'],
      name: 'Reset Layout',
      information: 'Instantly resets the workspace layout to factory defaults without reloading the browser',
      shortcut: 'Ctrl+Alt+R',
      plugin: 'Workspace',
      type: 'Command',
      icon: 'reset',
      handler: () => workspaceRef.current.handleResetLayouts(),
    });

    globalCommandRegistry.register({
      id: 'awe.panel.creator',
      aliases: ['cmd:open-panel-creator'],
      name: 'Add Panels',
      information: 'Opens the panel creator catalog to instantiate core or standard palettes',
      shortcut: 'Alt+Shift+P',
      plugin: 'Workspace',
      type: 'Command',
      icon: 'plus',
      handler: () => setShowPanelCreator(true),
    });
  }, []);

  // Subscribe to OPEN_PANEL_CREATOR from AppFrame
  useEffect(() => {
    const unsubscribe = workspace.eventBus?.subscribe('OPEN_PANEL_CREATOR', () => {
      setShowPanelCreator(true);
    });
    const handleCustomOpen = () => setShowPanelCreator(true);
    window.addEventListener('awe:open-panel-creator', handleCustomOpen);

    return () => {
      unsubscribe?.();
      window.removeEventListener('awe:open-panel-creator', handleCustomOpen);
    };
  }, [workspace.eventBus]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key === 'F12') {
        e.preventDefault();
        handleOpenRegistryManager();
      }
      if (e.altKey && e.shiftKey && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        setShowPanelCreator((prev) => !prev);
      }
      if (e.ctrlKey && e.altKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        workspaceRef.current.handleResetLayouts();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Elements operations
  const handleSelectElement = (id: string | null) => {
    setSelectedId(id);
    if (id) {
      const el = elements.find((e) => e.id === id);
      if (el) log(`Layer selected: "${el.name}" [Type: ${el.type.toUpperCase()}]`, 'info');
    }
  };

  const handleUpdateElement = (id: string, updates: Partial<SceneElement>) => {
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...updates } : el)));
  };

  const handleAddElement = (type: SceneElement['type']) => {
    const count = elements.filter((e) => e.type === type).length + 1;
    const newEl: SceneElement = {
      id: `${type}-${Date.now()}`,
      name: `New ${type.charAt(0).toUpperCase() + type.slice(1)} Layer ${count}`,
      type,
      x: 100 + Math.random() * 200,
      y: 100 + Math.random() * 150,
      width: type === 'text' ? 220 : 100,
      height: type === 'text' ? 40 : 100,
      color: type === 'text' ? '#333333' : '#a1a1aa',
      opacity: 1,
      rotation: 0,
      text: type === 'text' ? 'New typography layer' : undefined,
    };
    setElements((prev) => [newEl, ...prev]);
    setSelectedId(newEl.id);
    log(`Inserted canvas layer: "${newEl.name}"`, 'success');
  };

  const handleDeleteElement = (id: string) => {
    const match = elements.find((e) => e.id === id);
    if (match) {
      setElements((prev) => prev.filter((el) => el.id !== id));
      if (selectedId === id) setSelectedId(null);
      log(`Deleted canvas layer: "${match.name}"`, 'warn');
    }
  };

  const handleExecuteCommand = (cmd: string) => {
    log(cmd, 'input');
    const clean = cmd.trim();

    if (clean === '/clear') {
      setLogs([]);
    } else {
      log(`Action command "${clean}" not recognized.`, 'warn');
    }
  };

  const handleOpenFile = (name: string, content: string) => {
    log(`File decoded: "${name}"`, 'success');
    log(content, 'info');
  };

  const demoContextValue = {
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
    onClearLogs: () => setLogs([]),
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
        
        // Pass App Layout header & theme controllers
        headerComponent={null}
        
        // Pass micro status footer
        footerComponent={
          <>
            {/* Optional empty backdrop fallback or status bar panel */}
          </>
        }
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
