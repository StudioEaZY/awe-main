import { useEffect } from 'react';
import { globalCommandRegistry } from '../../toolkit/CommandRegistry';
import { registerSharedPanels } from '../shared-registry';
import { registerDefaultCommands } from '../../toolkit-extended/defaultCommands';
import { LogMessage } from '../../types';

interface UseDemoHotkeysOptions {
  eventBus?: any;
  onResetLayout: () => void;
  onOpenPanelCreator: () => void;
  onToggleRegistryManager: () => void;
  log: (text: string, type?: LogMessage['type']) => void;
}

export function useDemoHotkeys({
  eventBus,
  onResetLayout,
  onOpenPanelCreator,
  onToggleRegistryManager,
  log,
}: UseDemoHotkeysOptions) {
  // Initial greeting logs and command registry bindings (runs once on mount)
  useEffect(() => {
    registerSharedPanels();
    registerDefaultCommands();
    log('Desktop Workspace Shell loaded. Unified State Engine mounted.', 'success');
    log('Type /help inside console to discover advanced key binds.', 'info');

    globalCommandRegistry.register({
      id: 'awe.layout.reset',
      aliases: ['cmd:layout-reset'],
      name: 'Reset Layout',
      information: 'Instantly resets the workspace layout to factory defaults without reloading the browser',
      shortcut: 'Ctrl+Alt+R',
      plugin: 'Workspace',
      type: 'Command',
      icon: 'reset',
      handler: () => onResetLayout(),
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
      handler: () => onOpenPanelCreator(),
    });

    globalCommandRegistry.register({
      id: 'awe.workspace.registry-manager',
      aliases: ['cmd:registry-manager'],
      name: 'Toggle Registry Manager',
      information: 'Opens or toggles the Universal Registry Manager panel',
      shortcut: 'Shift+F12',
      plugin: 'Workspace',
      type: 'Command',
      icon: 'slidersHorizontal',
      handler: () => onToggleRegistryManager(),
    });
  }, []);

  // Subscribe to OPEN_PANEL_CREATOR from AppFrame and window events
  useEffect(() => {
    const unsubscribe = eventBus?.subscribe('OPEN_PANEL_CREATOR', () => {
      onOpenPanelCreator();
    });
    const handleCustomOpen = () => onOpenPanelCreator();
    window.addEventListener('awe:open-panel-creator', handleCustomOpen);

    return () => {
      unsubscribe?.();
      window.removeEventListener('awe:open-panel-creator', handleCustomOpen);
    };
  }, [eventBus, onOpenPanelCreator]);
}
