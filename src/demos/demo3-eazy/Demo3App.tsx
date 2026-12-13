import React, { useState, useRef, useMemo, useCallback } from 'react';

// Import isolated developer toolkit layout engine
import { createSeamLayoutEngine } from '../../toolkit';
import { useWorkspaceState } from '../../toolkit/useWorkspaceState';
import WorkspaceLayout from '../../toolkit/WorkspaceLayout';

// Import app panels and shared dependencies
import { DemoAppContext } from '../../DemoAppContext';
import { registerSharedPanels } from '../shared-registry';
import PanelCreatorModal, { PanelOption } from '../shared-kit/labs/panel-creator/PanelCreatorModal';
import { PluginManagerModal } from '../plugins';
import { CommandDef, globalCommandRegistry } from '../../toolkit/CommandRegistry';
import { DEMO_PAYLOAD_OPTIONS } from '../demoPayloadOptions';
import { usePanelContextMenu } from '../shared-kit/PanelContextMenu';
import { createLocalStoragePersistenceAdapter } from '../shared-kit/persistence/LocalStoragePersistenceAdapter';
import {
  DEFAULT_VISUALIZER_IDS,
  HistoryBoundaryToast,
  UseWorkspaceHistoryReturn,
  WorkspaceHistoryProvider,
  createClassicIdeLayoutEngine,
  createTabbedStackEngine,
  loadAweModules,
  registerDefaultVisualizers,
  useWorkspaceHistory,
} from '../shared-kit';
import { getGlobalPopoutChannel, isProtectedAppFramePanel, Panel } from '../../toolkit';
import { globalDynamicSignals } from '../../../packages/awe-core/src/registries/DynamicContentEngine';
import { registerDemoDynamicProfiles } from './dynamicProfiles';

// Modular SoC slices
import { SYSTEM_LAYOUTS } from './constants';
import { useCanvasState } from './useCanvasState';
import { useConsoleCommands } from './useConsoleCommands';
import { useDemoHotkeys } from './useDemoHotkeys';

const POPOUT_APP_ROOT_ID = 'popout-app-root';

function buildPopoutSystemLayouts(params: URLSearchParams): typeof SYSTEM_LAYOUTS {
  const panelId = params.get('panelId') || `popout-${Date.now()}`;
  const panelType = params.get('panelType') || 'standard';
  const title = params.get('title') || 'Popout Window';
  const variant = (params.get('variant') as Panel['variant']) || 'standard';
  const headerVariant = (params.get('headerVariant') as Panel['headerVariant']) || 'default';

  let savedPanel: Partial<Panel> | null = null;
  let savedChildren: Panel[] = [];
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(`awe_popout_panel_${panelId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        savedPanel = parsed.panel ?? parsed;
        if (Array.isArray(parsed.children)) {
          savedChildren = parsed.children;
        }
      }
    } catch {}
  }

  const rootPanel: Panel = {
    ...(savedPanel as Panel | undefined),
    id: panelId,
    type: savedPanel?.type ?? panelType,
    title: savedPanel?.title ?? title,
    parentId: POPOUT_APP_ROOT_ID,
    zone: 'center',
    variant: savedPanel?.variant ?? variant,
    headerVariant: savedPanel?.headerVariant ?? headerVariant,
    floatingPos: undefined,
    state: {
      ...(savedPanel?.state ?? {}),
      popoutWindowId: undefined,
    },
  };

  return [
    {
      id: 'popout-workspace',
      name: `${rootPanel.title} (Window)`,
      isSystem: true,
      leftWidth: 0,
      rightWidth: 0,
      bottomHeight: 0,
      panels: [
        {
          id: POPOUT_APP_ROOT_ID,
          title: rootPanel.title,
          type: 'app-frame',
          zone: 'center',
          variant: 'app-frame',
          headerVariant: 'app-shell',
          state: {
            isPopoutRoot: true,
            showMenuBar: false,
          },
        },
        rootPanel,
        ...savedChildren,
      ],
    },
  ];
}

export default function Demo3App() {
  const urlParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const isPopoutMode = urlParams.get('popout') === 'true';
  const popoutPanelId = urlParams.get('panelId') || '';

  const activeSystemLayouts = useMemo(
    () => (isPopoutMode ? buildPopoutSystemLayouts(urlParams) : SYSTEM_LAYOUTS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isPopoutMode, popoutPanelId]
  );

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

  // Persistence adapter from Extended (disabled in popout windows so main workspace snapshot stays clean)
  const persistenceAdapter = useRef(
    isPopoutMode ? undefined : createLocalStoragePersistenceAdapter({ storagePrefix: 'awe_demo3_eazy' })
  ).current;

  // Popout Close Behavior ('return' = auto-return panels to Main on X close; 'close' = truly close)
  const [popoutCloseBehavior, setPopoutCloseBehavior] = useState<'return' | 'close'>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage?.getItem('awe_demo3_popout_close_behavior') : null;
      return saved === 'close' ? 'close' : 'return';
    } catch {
      return 'return';
    }
  });

  // Call-site LayoutEngineAdapter selection (tree-shakeable SeamGrid vs ClassicIDE vs TabbedStack)
  const [engineKind, setEngineKind] = useState<'seam-grid' | 'classic-ide' | 'tabbed-stack'>('seam-grid');
  const pendingSeamProfileRef = useRef<string | null>(null);

  const layoutEngine = useMemo(() => {
    if (engineKind === 'classic-ide') {
      return createClassicIdeLayoutEngine({
        leftWidth: activeSystemLayouts[0].leftWidth,
        rightWidth: activeSystemLayouts[0].rightWidth,
        bottomHeight: activeSystemLayouts[0].bottomHeight,
      });
    }
    if (engineKind === 'tabbed-stack') {
      return createTabbedStackEngine();
    }
    return createSeamLayoutEngine({
      initialPanels: activeSystemLayouts[0].panels,
      profileId: pendingSeamProfileRef.current ?? undefined,
      appFrameHasSubheader: !isPopoutMode,
    });
  }, [engineKind, activeSystemLayouts, isPopoutMode]);

  // Workspace layout state engine (delegates entirely to injected LayoutEngineAdapter)
  const workspace = useWorkspaceState({
    systemLayouts: activeSystemLayouts,
    defaultActiveLayoutId: activeSystemLayouts[0].id,
    persistenceAdapter,
    layoutEngine,
    popoutCloseBehavior,
    popoutFloatingBehavior: 'route-to-main',
    onLog: log,
  });

  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;

  // Modal & contextual help states
  const [showPanelCreator, setShowPanelCreator] = useState(false);
  const [showPluginManager, setShowPluginManager] = useState(false);
  const [contextualHelp, setContextualHelp] = useState<{ title: string; body: string } | null>(null);

  React.useEffect(() => {
    registerDefaultVisualizers();
    const disposeDynamicProfiles = registerDemoDynamicProfiles();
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

    const togglePopoutCloseCmd = 'demo.popout.toggle-close-behavior';
    globalCommandRegistry.register({
      id: togglePopoutCloseCmd,
      name: 'Popout Close Behavior: Return to Main / Truly Close',
      information: 'Toggles whether closing an independent popout window returns its panels to Main or truly closes them.',
      plugin: 'Demo3',
      section: 'Window',
      type: 'Command',
      icon: 'popout',
      handler: () => {
        setPopoutCloseBehavior((prev) => {
          const next = prev === 'return' ? 'close' : 'return';
          try {
            window.localStorage?.setItem('awe_demo3_popout_close_behavior', next);
          } catch {}
          log(`Popout Close Behavior: ${next === 'return' ? 'Return to Main' : 'Truly Close'}`, 'info');
          return next;
        });
      },
    });

    return () => {
      disposeModules?.();
      disposeDynamicProfiles();
      globalCommandRegistry.unregister(togglePopoutCloseCmd);
      window.removeEventListener('awe:open-plugin-manager', handleOpenPluginManager);
      window.removeEventListener('awe:layout-engine-switch', handleEngineSwitch);
      window.removeEventListener('awe:layout-engine-query', handleEngineQuery);
    };
  }, []);

  // Sync modifier keys & active selection type into DynamicSignalStore
  React.useEffect(() => {
    const syncModifiers = (e: KeyboardEvent) => {
      globalDynamicSignals.setSignals({
        'modifier.ctrl': e.ctrlKey || e.metaKey,
        'modifier.shift': e.shiftKey,
        'modifier.alt': e.altKey,
      });
    };
    const clearModifiers = () => {
      globalDynamicSignals.setSignals({
        'modifier.ctrl': false,
        'modifier.shift': false,
        'modifier.alt': false,
      });
    };
    window.addEventListener('keydown', syncModifiers);
    window.addEventListener('keyup', syncModifiers);
    window.addEventListener('blur', clearModifiers);
    return () => {
      window.removeEventListener('keydown', syncModifiers);
      window.removeEventListener('keyup', syncModifiers);
      window.removeEventListener('blur', clearModifiers);
    };
  }, []);

  React.useEffect(() => {
    const sel = elements.find((el) => el.id === selectedId);
    globalDynamicSignals.setSignal('selectionType', sel?.type ?? null);
  }, [elements, selectedId]);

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
      onHelp: (targetPanel) => {
        const activeToolName = globalDynamicSignals.getSignal<string>('activeToolName');
        const activeTool = globalDynamicSignals.getSignal<string>('activeTool');
        const topic =
          targetPanel.type === 'toolbar' && activeToolName
            ? `Tool Reference: ${activeToolName} (${activeTool})`
            : `Panel Reference: ${targetPanel.title}`;
        const body =
          targetPanel.type === 'toolbar' && activeToolName
            ? `Showing contextual help for active tool "${activeToolName}". Right-click grouped tools (small corner triangle) for sub-tools, or bind a Dynamic Companion panel to view live tool options.`
            : `Panel "${targetPanel.title}" (${targetPanel.variant || 'standard'} role). Drag the grip handle to dock into any seam, right-click for presets/locks, or toggle Full-Screen inside AppFrame.`;
        setContextualHelp({ title: topic, body });
        log(`Opened contextual help -> ${topic}`, 'info');
      },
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

  React.useEffect(() => {
    if (!isPopoutMode) return;
    registerSharedPanels();
    const channel = getGlobalPopoutChannel();
    const unsub = channel.subscribe((ev) => {
      if ((ev.type === 'CLOSE_POPOUT' || ev.type === 'POPOUT_RESTORE_ACK') && ev.panelId === popoutPanelId) {
        window.close();
      }
    });
    return () => {
      unsub();
    };
  }, [isPopoutMode, popoutPanelId]);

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

      {contextualHelp && (
        <div className="fixed bottom-4 right-4 z-[9200] max-w-sm rounded-lg border border-sky-500/40 bg-neutral-900/95 text-neutral-100 shadow-2xl p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="font-semibold text-sky-400">{contextualHelp.title}</span>
            <button
              type="button"
              onClick={() => setContextualHelp(null)}
              className="px-1.5 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer"
            >
              Close
            </button>
          </div>
          <p className="text-neutral-300 leading-relaxed">{contextualHelp.body}</p>
        </div>
      )}
    </DemoAppContext.Provider>
  );
}
