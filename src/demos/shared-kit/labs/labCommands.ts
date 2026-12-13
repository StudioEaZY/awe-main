import { CommandDef, globalCommandRegistry } from '../../../toolkit/CommandRegistry';

/**
 * Developer, Lab, and Diagnostic Commands (@internal / @experimental)
 * These commands are intended solely for development, system exploration, and testing.
 * They should NOT ship in finished production applications.
 */
export const DEFAULT_LAB_COMMANDS: CommandDef[] = [
  {
    id: 'awe.registry.manager',
    aliases: ['cmd:registry-manager', 'cmd:command-manager'],
    name: 'Registry Manager',
    information: 'Opens the central Registry Manager & Palette Customizer',
    shortcut: 'Shift+F12',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'sliders',
  },
  {
    id: 'awe.panel.creator',
    aliases: ['cmd:open-panel-creator'],
    name: 'Add Panels',
    information: 'Opens the panel creator catalog to instantiate core or standard palettes',
    shortcut: 'Alt+Shift+P',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'plus',
  },
  {
    id: 'awe.plugin.manager',
    aliases: ['cmd:plugin-manager'],
    name: 'Extensions & Plugins',
    information: 'Manage modular third-party extensions, loaded panels, and tool packages',
    shortcut: 'Shift+F10',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'package',
  },
  {
    id: 'awe.system.switch.system1',
    aliases: ['cmd:system-switch-system1'],
    name: 'Switch to System 1 (Unified)',
    information: 'Switches the active layout system to System 1 Unified Header with headroom-measured titles',
    shortcut: 'Alt+1',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'layout',
  },
  {
    id: 'awe.system.switch.system2',
    aliases: ['cmd:system-switch-system2'],
    name: 'Switch to System 2 (Classic)',
    information: 'Switches the active layout system to System 2 Decoupled Multi-Tier header',
    shortcut: 'Alt+2',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'layout',
  },
  {
    id: 'awe.system.switch.system3',
    aliases: ['cmd:system-switch-system3'],
    name: 'Switch to System 3 (Tab-First)',
    information: 'Switches the active layout system to System 3 Tab-First Stacking & Latent Groups',
    shortcut: 'Alt+3',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'layers',
  },
  {
    id: 'awe.dev.hub',
    aliases: ['cmd:dev-hub'],
    name: 'Dev Hub',
    information: 'Opens the central Developer Diagnostics, Command Registry, and System Hub modal',
    shortcut: 'Alt+Shift+M',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'sliders',
  },
];

/**
 * Registers Developer and Learning Lab commands in globalCommandRegistry.
 * 
 * @internal
 * @experimental
 * Call only in development, testing playgrounds, or demo environments.
 */
export function registerLabLearnCommands(): void {
  if (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'production') {
    console.warn(
      '[AWE Guardrail] registerLabLearnCommands() was invoked in a production environment. ' +
      'Developer/Lab diagnostics and system switchers should be omitted from finished production apps.'
    );
  }

  DEFAULT_LAB_COMMANDS.forEach((cmd) => {
    if (!globalCommandRegistry.get(cmd.id)) {
      globalCommandRegistry.register(cmd);
    }
  });
}

export const registerLabCommands = registerLabLearnCommands;
