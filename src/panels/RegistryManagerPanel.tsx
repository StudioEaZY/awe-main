import { RegistryManagerPanel, RegistryLook } from '../toolkit-extended/lab_learn/registry-manager';
import { useDemoApp } from '../DemoAppContext';
import { usePanelContext, useWorkspace } from '../toolkit/WorkspaceContext';
import { CommandDef, globalCommandRegistry } from '../toolkit/CommandRegistry';

import { registerDefaultCommands } from '../toolkit-extended/defaultCommands';
import { registerDemoCommands } from '../demos/commands';

export const RegistryManagerWidget: React.FC = () => {
  const ctx = useDemoApp();
  const workspace = useWorkspace();
  const panelCtx = usePanelContext();

  const handleCreatePalette = (title: string, cmds: CommandDef[]) => {
    const newPanel = {
      title,
      type: 'toolbar',
      variant: 'standard' as const,
      headerVariant: 'unified' as const,
      floatingPos: {
        x: 260 + Math.random() * 40,
        y: 120 + Math.random() * 40,
        width: 220,
        height: 260,
        zIndex: 650,
      },
      state: {
        commands: cmds.map((c) => ({
          id: c.id,
          name: c.name,
          icon: c.icon,
          shortcut: c.shortcut,
        })),
      },
    };

    window.dispatchEvent(new CustomEvent('awe:create-panel', { detail: newPanel }));
    workspace.eventBus.publish({
      type: 'panel:create',
      payload: newPanel,
    });
  };

  const handleResetToolbar = () => {
    globalCommandRegistry.execute('awe.layout.reset');
  };

  const handleTogglePanel = (panelType: string, active: boolean) => {
    if (!workspace) return;
    const existing = workspace.panels.find((p) => p.type === panelType);
    if (active && !existing) {
      const newPanel = {
        title: panelType.charAt(0).toUpperCase() + panelType.slice(1),
        type: panelType,
        variant: 'core' as const,
        zone: 'floating' as const,
        floatingPos: { x: 300, y: 150, width: 320, height: 400, zIndex: 650 },
      };
      window.dispatchEvent(new CustomEvent('awe:create-panel', { detail: newPanel }));
      workspace.eventBus.publish({ type: 'panel:create', payload: newPanel });
    } else if (!active && existing) {
      workspace.actions.onClosePanel(existing.id);
    }
  };

  const handleLoadPresets = () => {
    registerDefaultCommands();
    registerDemoCommands();
  };

  return (
    <RegistryManagerPanel
      defaultLook="grid"
      showLookSwitcher={true}
      onCreatePalette={handleCreatePalette}
      onResetToolbar={handleResetToolbar}
      onTogglePanel={handleTogglePanel}
      onLoadPresets={handleLoadPresets}
      onLog={(msg) => console.log(msg)}
    />
  );
};

export default RegistryManagerWidget;
