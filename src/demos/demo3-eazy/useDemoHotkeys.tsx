import React, { useEffect } from 'react';
import { globalCommandRegistry, isProtectedAppFramePanel } from '../../toolkit/CommandRegistry';
import { globalSystemRegistry } from '../../toolkit-extended/labs/system-switcher';
import { globalGripRegistry } from '../../toolkit/GripRegistry';
import { globalContextMenuRegistry } from '../../toolkit-extended/ContextMenuRegistry';
import { globalHeaderRegistry } from '../../toolkit-extended/headers';
import { registerSharedPanels } from '../shared-registry';
import { registerDefaultCommands } from '../../toolkit-extended/defaultCommands';
import { registerLabLearnCommands } from '../../toolkit-extended/labs/labCommands';
import { ExtendedUnifiedHeader, ExtendedCustomHeader } from '../../toolkit-extended/ExtendedHeaders';
import { UseWorkspaceHistoryReturn, useCommandDispatcher } from '../../toolkit-extended';
import { registerCyberHudExperiment, CyberHudHeader } from './experimental';
import { EventBus } from '../../toolkit/EventBus';
import { Panel } from '../../types';

interface UseDemoHotkeysProps {
  eventBus?: EventBus;
  workspaceRef: React.MutableRefObject<any>;
  historyRef?: React.MutableRefObject<UseWorkspaceHistoryReturn | undefined>;
  setShowPanelCreator: React.Dispatch<React.SetStateAction<boolean>>;
  setPanels: React.Dispatch<React.SetStateAction<Panel[]>>;
  onLog: (text: string, type?: 'info' | 'success' | 'warn' | 'error' | 'input') => void;
}

export function useDemoHotkeys({
  eventBus,
  workspaceRef,
  historyRef,
  setShowPanelCreator,
  setPanels,
  onLog,
}: UseDemoHotkeysProps) {
  // Mount headless keyboard dispatcher for canonical shortcuts (Ctrl+Alt+R, Alt+Shift+P, etc.)
  useCommandDispatcher({ enabled: true });

  // Mount initial registries and command definitions
  useEffect(() => {
    registerSharedPanels();
    registerDefaultCommands();
    registerLabLearnCommands();

    // Map core variant in Demo 3 to 3x3 dotted grid handle
    globalGripRegistry.mapVariant('core', 'dots-3x3');
    globalContextMenuRegistry.configure({
      defaultVariant: 'standard',
      defaultHeaderVariant: 'unified',
      defaultGripType: 'full-width',
    });

    // Register clean unopinionated ExtendedUnifiedHeader as default 'unified' header
    globalHeaderRegistry.register({
      id: 'unified',
      name: 'Unified Compact Bar (EaZY)',
      description: 'Clean compact 28px toolbar combining move drag, handle docking trigger, latent tabs, and title.',
      hasTitlebar: false,
      controlHost: 'subheader',
      controlFilter: ['close'],
      render: (props) => <ExtendedUnifiedHeader {...props} minimalControls={true} />,
    });
    globalHeaderRegistry.register({
      id: 'custom',
      name: 'Custom Bespoke Header (EaZY)',
      description: 'Clean single-row custom panel header without tab strip.',
      hasTitlebar: false,
      controlHost: 'subheader',
      controlFilter: ['close'],
      render: (props) => <ExtendedCustomHeader {...props} minimalControls={true} />,
    });
    globalHeaderRegistry.setDefaultVariant('unified');
    registerCyberHudExperiment();

    onLog('Desktop Workspace Shell loaded. Unified State Engine mounted.', 'success');

    // Register primary desktop commands into globalCommandRegistry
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
      id: 'awe.history.undo',
      aliases: ['cmd:workspace-undo'],
      name: 'Undo Workspace Action',
      information: 'Undoes the most recent panel layout, docking, resize, or body customization change',
      shortcut: historyRef?.current?.undoShortcut ?? 'Ctrl+Z',
      plugin: 'Workspace',
      section: 'Workspace',
      type: 'Command',
      icon: 'undo',
      canExecute: () => Boolean(historyRef?.current?.canUndo),
      handler: () => {
        const res = historyRef?.current?.undo();
        if (res?.performed && res.performed !== 'none') {
          onLog(`Undo (${res.performed})`, 'info');
        }
      },
    });

    globalCommandRegistry.register({
      id: 'awe.history.redo',
      aliases: ['cmd:workspace-redo'],
      name: 'Redo Workspace Action',
      information: 'Redoes the previously undone panel layout or body customization change',
      shortcut: historyRef?.current?.redoShortcut ?? 'Ctrl+Shift+Z',
      plugin: 'Workspace',
      section: 'Workspace',
      type: 'Command',
      icon: 'redo',
      canExecute: () => Boolean(historyRef?.current?.canRedo),
      handler: () => {
        const res = historyRef?.current?.redo();
        if (res?.performed && res.performed !== 'none') {
          onLog(`Redo (${res.performed})`, 'info');
        }
      },
    });

    globalCommandRegistry.register({
      id: 'awe.panel.collapse',
      aliases: ['cmd:panel-collapse'],
      name: 'Toggle Collapse Panel',
      information: 'Collapses or expands the active panel while respecting tab-strip position and orientation',
      shortcut: 'Alt+Z',
      plugin: 'Workspace',
      section: 'Panel Controls',
      type: 'Command',
      icon: 'minimize',
      canExecute: (ctx) => !isProtectedAppFramePanel(ctx.activePanel),
      handler: (ctx) => {
        const id = ctx.targetPanelId || ctx.activePanelId || ctx.focusedPanelId || workspaceRef.current?.focusedPanelId;
        if (id) workspaceRef.current?.handleToggleCollapse(id);
      },
    });

    globalCommandRegistry.register({
      id: 'awe.panel.deepCollapse',
      aliases: ['cmd:panel-deep-collapse'],
      name: 'Toggle Deep Collapse Rail',
      information: 'Folds a docked or floating panel into a slim 2x∞ rail, returning freed flex space to siblings',
      shortcut: 'Alt+Shift+Z',
      plugin: 'Workspace',
      section: 'Panel Controls',
      type: 'Command',
      icon: 'minimize',
      canExecute: (ctx) => !isProtectedAppFramePanel(ctx.activePanel),
      handler: (ctx) => {
        const id = ctx.targetPanelId || ctx.activePanelId || ctx.focusedPanelId || workspaceRef.current?.focusedPanelId;
        if (id) workspaceRef.current?.handleToggleCollapse(id, { deep: true });
      },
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

    globalCommandRegistry.register({
      id: 'awe.workspace.registry-manager',
      aliases: ['cmd:registry-manager', 'cmd:command-manager', 'awe.registry.manager'],
      name: 'Registry Manager',
      information: 'Opens the central Registry Manager & Palette Customizer',
      shortcut: 'Shift+F12',
      plugin: 'Workspace',
      type: 'Command',
      icon: 'sliders',
      handler: () => {
        const panels = (workspaceRef.current?.panels || []) as Panel[];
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
      },
    });

    globalCommandRegistry.register({
      id: 'awe.plugin.manager',
      aliases: ['cmd:plugin-manager'],
      name: 'Extensions & Plugins',
      information: 'Manage modular third-party extensions, loaded panels, and tool packages',
      shortcut: 'Shift+F10',
      plugin: 'Workspace',
      type: 'Command',
      icon: 'package',
      handler: () => window.dispatchEvent(new CustomEvent('awe:open-plugin-manager')),
    });

    globalCommandRegistry.register({
      id: 'awe.panel.create-radial',
      aliases: ['cmd:create-radial'],
      name: 'Create Radial Action Dial',
      information: 'Spawns a touch-optimized frameless circular panel with radial tools',
      shortcut: 'Alt+Shift+C',
      plugin: 'Workspace',
      type: 'Command',
      icon: 'compass',
      handler: () => {
        workspaceRef.current.handleCreatePanel({
          title: 'Radial Dial',
          type: 'radial-palette',
          variant: 'standard',
          headerVariant: 'none',
          floatingPos: {
            x: 280 + Math.random() * 50,
            y: 160 + Math.random() * 50,
            width: 220,
            height: 220,
            zIndex: 650,
          },
          state: {
            shape: 'circle',
            isCircle: true,
            headerPlacement: 'center',
            touchMode: true,
          },
        });
        onLog('Spawned Radial Action Dial (touch-optimized circular panel)', 'success');
      },
    });

    globalCommandRegistry.register({
      id: 'awe.panel.create-cyber-hud',
      aliases: ['cmd:create-cyber-hud', 'cmd:spawn-cyber-hud'],
      name: 'Spawn Cyber HUD Experiment',
      information: 'Spawns an experimental third-party floating Cyberpunk HUD panel with a bespoke header variant',
      shortcut: 'Ctrl+Alt+H',
      plugin: 'Workspace',
      type: 'Command',
      icon: 'zap',
      handler: () => {
        workspaceRef.current.handleCreatePanel({
          title: '⚡ QUANTUM HUD [EX-01]',
          type: 'cyber-hud-diagnostics',
          variant: 'standard',
          headerVariant: 'cyber-hud',
          headerComponent: CyberHudHeader,
          zone: 'floating',
          floatingPos: {
            x: 420 + Math.random() * 40,
            y: 120 + Math.random() * 40,
            width: 360,
            height: 340,
            zIndex: 670,
          },
          state: {
            suppressTitlebar: true,
            controlHost: 'subheader',
            controlFilter: ['close', 'fullscreen'],
          },
        });
        onLog('Spawned Cyber HUD Experiment (Third-party custom header variant)', 'success');
      },
    });

    globalCommandRegistry.register({
      id: 'awe.system.switch.1',
      name: 'System 1',
      information: 'Switch to System 1 Layout Mode',
      shortcut: 'Alt+1',
      plugin: 'Workspace',
      type: 'Command',
      handler: () => globalSystemRegistry.setMode('system1'),
    });

    globalCommandRegistry.register({
      id: 'awe.system.switch.2',
      name: 'System 2',
      information: 'Switch to System 2 Layout Mode',
      shortcut: 'Alt+2',
      plugin: 'Workspace',
      type: 'Command',
      handler: () => globalSystemRegistry.setMode('system2'),
    });

    globalCommandRegistry.register({
      id: 'awe.system.switch.3',
      name: 'System 3',
      information: 'Switch to System 3 Layout Mode',
      shortcut: 'Alt+3',
      plugin: 'Workspace',
      type: 'Command',
      handler: () => globalSystemRegistry.setMode('system3'),
    });
  }, []);

  // Subscribe to OPEN_PANEL_CREATOR events
  useEffect(() => {
    const unsubscribe = eventBus?.subscribe('OPEN_PANEL_CREATOR', () => {
      setShowPanelCreator(true);
    });
    const handleCustomOpen = () => setShowPanelCreator(true);
    window.addEventListener('awe:open-panel-creator', handleCustomOpen);

    return () => {
      unsubscribe?.();
      window.removeEventListener('awe:open-panel-creator', handleCustomOpen);
    };
  }, [eventBus, setShowPanelCreator]);

  // Subscribe to System Mode changes (System 1 / 2 / 3)
  useEffect(() => {
    const unsub = globalSystemRegistry.subscribe((mode) => {
      setPanels((prev) => globalSystemRegistry.transformPanelsForSystem(prev, mode));
      onLog(`Switched to ${globalSystemRegistry.getDefinition(mode).name}`, 'success');
    });
    return () => unsub();
  }, [setPanels, onLog]);
}
