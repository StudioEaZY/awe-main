import React, { useState, useEffect } from 'react';
import { SceneElement, Layout, LogMessage, Panel } from '../../types';
import { useWorkspaceState } from '../../toolkit/useWorkspaceState';
import WorkspaceLayout from '../../toolkit/WorkspaceLayout';
import { globalPanelRegistry } from '../../toolkit/PanelRegistry';
import { useWorkspace, usePanelContext } from '../../toolkit/WorkspaceContext';
import PanelWrapper from '../../toolkit/PanelWrapper';
import { DemoAppContext } from '../../DemoAppContext';
import { registerSharedPanels } from '../shared-registry';
import { ClassicIdeZoning } from '../../toolkit-extended/zoning';
import { PopoutPanelContainer } from '../../toolkit-extended';
import { 
  Layers, 
  Code, 
  Database, 
  Activity, 
  RotateCcw, 
  Plus, 
  CheckCircle2, 
  Sparkles,
  Maximize2,
  Crosshair
} from 'lucide-react';

const DEFAULT_ELEMENTS: SceneElement[] = [
  {
    id: 'rect-test-1',
    name: 'Slot Test Target Rect',
    type: 'rectangle',
    x: 60,
    y: 80,
    width: 220,
    height: 160,
    color: '#3b82f6',
    opacity: 0.9,
    rotation: 0,
  },
  {
    id: 'circle-test-2',
    name: 'Core Inward Target Orb',
    type: 'circle',
    x: 320,
    y: 110,
    width: 130,
    height: 130,
    color: '#10b981',
    opacity: 0.9,
    rotation: 0,
  },
];

// Custom Component for Pathway 2: Descriptor Component Slot
function DescriptorProbePanel() {
  const [pulseCount, setPulseCount] = useState(0);
  return (
    <div className="p-4 space-y-3 text-xs">
      <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold">
        <Code size={16} />
        <span>Pathway 2: Descriptor Slot (`panel.component`)</span>
      </div>
      <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
        This component is attached directly to the <code className="px-1 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 font-mono">PanelDescriptor.component</code> property in state. No global registration required.
      </p>
      <div className="p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 flex items-center justify-between">
        <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-300">
          State Pulses: <span className="font-bold text-emerald-600 dark:text-emerald-400">{pulseCount}</span>
        </span>
        <button
          type="button"
          onClick={() => setPulseCount((c) => c + 1)}
          className="cursor-pointer px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-colors"
        >
          Pulse State
        </button>
      </div>
      <div className="text-[10px] text-neutral-500 font-mono">
        Precedence: Direct JSX Children &rarr; <span className="text-emerald-500 font-bold">Descriptor Slot</span> &rarr; Global Registry
      </div>
    </div>
  );
}

// Initial System Layout for Demo 4
const SYSTEM_LAYOUTS: Layout[] = [
  {
    id: 'preset-slot-testing-lab',
    name: 'Component Injection & Slot Testing Lab',
    isSystem: true,
    leftWidth: 300,
    rightWidth: 320,
    bottomHeight: 180,
    panels: [
      {
        id: 'slot-direct-demo',
        title: 'Pathway 1: Direct JSX Children',
        type: 'custom',
        zone: 'left',
        variant: 'standard',
        headerVariant: 'default',
      },
      {
        id: 'slot-descriptor-demo',
        title: 'Pathway 2: Descriptor Slot',
        type: 'custom',
        zone: 'right',
        variant: 'standard',
        headerVariant: 'default',
        component: () => <DescriptorProbePanel />,
      },
      {
        id: 'viewport',
        title: 'Interactive Canvas (Core Inward Docking)',
        type: 'viewport',
        zone: 'center',
        variant: 'core',
        headerVariant: 'default',
      },
      {
        id: 'slot-registry-demo',
        title: 'Pathway 3: Global Registry (Console)',
        type: 'console',
        zone: 'bottom',
        variant: 'standard',
        headerVariant: 'unified',
      },
      {
        id: 'slot-inspector',
        title: 'Live Architecture & Slot Inspector',
        type: 'custom',
        zone: 'floating',
        variant: 'standard',
        headerVariant: 'unified',
        floatingPos: { x: 340, y: 70, width: 440, height: 420, zIndex: 610 },
      },
    ],
  },
];

export default function Demo4App() {
  const urlParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const isPopoutMode = urlParams.get('popout') === 'true';
  const popoutPanelType = urlParams.get('panelType');
  const popoutTitle = urlParams.get('title') || 'AWE Slot Testing Lab';
  const popoutPanelId = urlParams.get('panelId');

  const [logs, setLogs] = useState<LogMessage[]>([]);
  const [directCount, setDirectCount] = useState<number>(0);

  const log = (text: string, type: LogMessage['type'] = 'info') => {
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
  };

  const workspace = useWorkspaceState({
    systemLayouts: SYSTEM_LAYOUTS,
    defaultActiveLayoutId: 'preset-slot-testing-lab',
    storagePrefix: 'awe_demo4',
    onLog: log,
  });

  const [elements, setElements] = useState<SceneElement[]>(DEFAULT_ELEMENTS);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    registerSharedPanels();
    log('Demo 4: Component Injection & Slot Testing Lab initialized.', 'success');
    log('Validating 3 injection pathways: Direct JSX, Descriptor Slot, and Registry.', 'info');
  }, []);

  const handleSelectElement = (id: string | null) => {
    setSelectedId(id);
    if (id) {
      const el = elements.find((e: SceneElement) => e.id === id);
      if (el) log(`Element selected: "${el.name}"`, 'info');
    }
  };

  const handleUpdateElement = (id: string, updates: Partial<SceneElement>) => {
    setElements((prev: SceneElement[]) => prev.map((el: SceneElement) => (el.id === id ? { ...el, ...updates } : el)));
  };

  const handleAddElement = (type: SceneElement['type']) => {
    const count = elements.filter((e: SceneElement) => e.type === type).length + 1;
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
      text: type === 'text' ? 'Testing Lab typography' : undefined,
    };
    setElements((prev: SceneElement[]) => [newEl, ...prev]);
    setSelectedId(newEl.id);
    log(`Inserted canvas element: "${newEl.name}"`, 'success');
  };

  const handleDeleteElement = (id: string) => {
    const match = elements.find((e: SceneElement) => e.id === id);
    if (match) {
      setElements((prev: SceneElement[]) => prev.filter((el: SceneElement) => el.id !== id));
      if (selectedId === id) setSelectedId(null);
      log(`Deleted canvas element: "${match.name}"`, 'warn');
    }
  };

  const handleExecuteCommand = (cmd: string) => {
    log(cmd, 'input');
    const clean = cmd.trim();
    if (clean === '/clear') {
      setLogs([]);
    } else if (clean === '/reset') {
      workspace.handleResetLayouts();
      log('Workspace layout reset to factory preset.', 'success');
    } else {
      log(`Command "${clean}" executed. Type /reset to reset layout.`, 'info');
    }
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
    onOpenFile: (name: string, content: string) => log(`File decoded: "${name}"\n${content}`, 'success'),
    logs,
    onClearLogs: () => setLogs([]),
    onExecuteCommand: handleExecuteCommand,
    handleUpdatePanel: workspace.handleUpdatePanel,
  };

  // Helper to inject a new test panel via Pathway 1 (Direct JSX)
  const handleSpawnDirectPanel = () => {
    const id = `slot-direct-${Date.now()}`;
    workspace.handleCreatePanel({
      id,
      title: `Direct Slot Panel #${workspace.panels.length + 1}`,
      type: 'custom',
      zone: 'floating',
      variant: 'standard',
      headerVariant: 'default',
      state: { injectionPathway: 'direct-jsx' },
      floatingPos: { x: 240 + Math.random() * 80, y: 120 + Math.random() * 60, width: 340, height: 260, zIndex: 650 },
    });
    log(`Spawned new Direct Slot Panel (${id})`, 'success');
  };

  // Helper to inject a new test panel via Pathway 2 (Descriptor component)
  const handleSpawnDescriptorPanel = () => {
    const id = `slot-descriptor-${Date.now()}`;
    workspace.handleCreatePanel({
      id,
      title: `Descriptor Slot Panel #${workspace.panels.length + 1}`,
      type: 'custom',
      zone: 'floating',
      variant: 'standard',
      headerVariant: 'default',
      component: () => <DescriptorProbePanel />,
      floatingPos: { x: 280 + Math.random() * 80, y: 160 + Math.random() * 60, width: 340, height: 260, zIndex: 650 },
    });
    log(`Spawned new Descriptor Slot Panel (${id})`, 'success');
  };

  if (isPopoutMode && popoutPanelType) {
    registerSharedPanels();
    return (
      <DemoAppContext.Provider value={demoContextValue}>
        <PopoutPanelContainer />
      </DemoAppContext.Provider>
    );
  }

  // Pre-process panels to inject custom content where appropriate
  const enrichedPanels: Panel[] = workspace.panels.map((p: Panel) => {
    // Pathway 1: Direct JSX children test panel
    if (p.id === 'slot-direct-demo') {
      return {
        ...p,
        component: () => (
          <div className="p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400 font-bold">
              <Layers size={16} />
              <span>Pathway 1: Direct JSX Children Slot</span>
            </div>
            <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Standard React children rendered straight through <code className="px-1 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 font-mono">&lt;PanelWrapper&gt;</code>. Full React context and props passing.
            </p>
            <div className="p-3 rounded-lg border border-sky-500/20 bg-sky-500/5 flex items-center justify-between">
              <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-300">
                Direct Prop Counter: <span className="font-bold text-sky-600 dark:text-sky-400">{directCount}</span>
              </span>
              <button
                type="button"
                onClick={() => setDirectCount((c) => c + 1)}
                className="cursor-pointer px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold transition-colors"
              >
                Increment
              </button>
            </div>
            <div className="text-[10px] text-neutral-500 font-mono">
              Precedence: <span className="text-sky-500 font-bold">Direct JSX Children (1st)</span> &rarr; Descriptor Slot &rarr; Global Registry
            </div>
          </div>
        ),
      };
    }

    // Diagnostic Slot Inspector
    if (p.id === 'slot-inspector') {
      return {
        ...p,
        component: () => (
          <div className="p-4 space-y-4 text-xs h-full flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-neutral-800 dark:text-neutral-200 font-bold">
                <Activity size={16} className="text-amber-500" />
                <span>Slot Model & Layout Inspector</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
                {workspace.panels.length} panels
              </span>
            </div>

            {/* Quick Actions to Test Slot Injection */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                Spawn Test Panels
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleSpawnDirectPanel}
                  className="cursor-pointer flex items-center justify-center gap-1.5 p-2 rounded-lg border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-600 dark:text-sky-400 font-semibold transition-colors text-[11px]"
                >
                  <Plus size={13} />
                  <span>Spawn Direct JSX</span>
                </button>
                <button
                  type="button"
                  onClick={handleSpawnDescriptorPanel}
                  className="cursor-pointer flex items-center justify-center gap-1.5 p-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-semibold transition-colors text-[11px]"
                >
                  <Plus size={13} />
                  <span>Spawn Descriptor</span>
                </button>
              </div>
            </div>

            {/* Live Panels Status */}
            <div className="space-y-2 flex-1">
              <div className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                Active Panels State
              </div>
              <div className="space-y-1.5">
                {workspace.panels.map((pan: Panel) => {
                  const pathway = pan.component
                    ? 'Descriptor Slot'
                    : globalPanelRegistry.get(pan.type)
                    ? 'Global Registry'
                    : pan.customContent
                    ? 'Custom Content'
                    : 'Unregistered';
                  return (
                    <div
                      key={pan.id}
                      className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#181818] space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate max-w-[180px]">
                          {pan.title}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
                          {pan.zone}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                        <span>Pathway: <span className="text-sky-600 dark:text-sky-400 font-bold">{pathway}</span></span>
                        <span>Role: {pan.variant || 'standard'}</span>
                      </div>
                      {pan.zone === 'floating' && pan.floatingPos && (
                        <div className="text-[10px] font-mono text-neutral-400">
                          pos: x:{Math.round(pan.floatingPos.x)} y:{Math.round(pan.floatingPos.y)} w:{Math.round(pan.floatingPos.width)} h:{Math.round(pan.floatingPos.height)} z:{pan.floatingPos.zIndex}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Reset Layout */}
            <button
              type="button"
              onClick={() => {
                workspace.handleResetLayouts();
                log('Reset Demo 4 layout to initial system preset.', 'warn');
              }}
              className="cursor-pointer w-full py-2 px-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-[#1a1a1a] hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCcw size={13} />
              <span>Reset Testing Lab Presets</span>
            </button>
          </div>
        ),
      };
    }

    return p;
  });

  return (
    <DemoAppContext.Provider value={demoContextValue}>
      <WorkspaceLayout
        zoningMode="classic"
        zoningComponent={ClassicIdeZoning}
        panels={enrichedPanels}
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
        headerComponent={
          <div className="h-9 px-4 border-b border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-[#161616]/90 flex items-center justify-between select-none text-xs shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-bold tracking-wider uppercase text-[11px] text-neutral-700 dark:text-neutral-300">
                Demo 4: Component Injection & Slot Testing Lab
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold">
                Verification Active
              </span>
            </div>
            <div className="flex items-center gap-2 text-neutral-500 text-[11px]">
              <span className="hidden sm:inline">Press <kbd className="px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 font-mono text-[10px]">Alt+Shift+M</kbd> for Dev Hub</span>
              <button
                type="button"
                onClick={handleSpawnDescriptorPanel}
                className="cursor-pointer px-2.5 py-1 rounded bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-semibold text-[11px] hover:opacity-90 transition-opacity"
              >
                + Inject Test Panel
              </button>
            </div>
          </div>
        }
      />
    </DemoAppContext.Provider>
  );
}
