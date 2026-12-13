import { CommandDef, CommandContext, globalCommandRegistry } from '../../../../toolkit/CommandRegistry';

/**
 * Modern Command Registry 2.0 Plugin Proposal: Sample Extension Operators
 * 
 * Demonstrates:
 * 1. Namespaced Operator IDs (e.g., 'sample.operator.process')
 * 2. Static Metadata (name, icon, shortcut, plugin, section)
 * 3. Context Validators:
 *    - canExecute(ctx): returns false when disabled (grayed out)
 *    - isVisible(ctx): returns false when hidden
 * 4. Decoupled Handler: handler(ctx, args) receiving pure state context
 *    without coupling to React component closures.
 */
export const SAMPLE_EXTENSION_OPERATORS: CommandDef[] = [
  {
    id: 'sample.operator.process',
    name: 'Process Item',
    aliases: ['cmd:sample-process'],
    information: 'Executes batch processing transformation on the active panel context',
    shortcut: 'Ctrl+Shift+P',
    plugin: 'Sample Extension',
    section: 'Processing',
    type: 'Command',
    icon: 'activity',
    static: true,

    // Disabled (grayed out) when no active or focused panel exists
    canExecute: (ctx: CommandContext): boolean => {
      return Boolean(ctx.activePanelId || ctx.focusedPanelId);
    },

    // Completely hidden if in read-only or presentation modes
    isVisible: (ctx: CommandContext): boolean => {
      return ctx.mode !== 'presentation';
    },

    // Decoupled Handler: Pure state transformation without React closure leaks
    handler: (ctx: CommandContext, args?: { intensity?: number }) => {
      const intensity = args?.intensity ?? 1;
      const targetPanel = ctx.activePanelId || ctx.focusedPanelId;
      return { success: true, targetPanel, intensity };
    },
  },
  {
    id: 'sample.operator.export',
    name: 'Export State',
    aliases: ['cmd:sample-export'],
    information: 'Exports current panel state to a serialized snapshot',
    shortcut: 'Ctrl+Shift+E',
    plugin: 'Sample Extension',
    section: 'Processing',
    type: 'Command',
    icon: 'package',
    static: true,

    canExecute: (ctx: CommandContext): boolean => {
      return Boolean(ctx.activePanelId || ctx.focusedPanelId);
    },

    handler: (ctx: CommandContext) => {
      const targetPanel = ctx.activePanelId || ctx.focusedPanelId;
      return { success: true, targetPanel, exportedAt: Date.now() };
    },
  },
];

/**
 * Registers the Sample Extension Operators package with Command Registry 2.0.
 */
export function registerSampleExtensionPlugin(): void {
  globalCommandRegistry.registerMany(SAMPLE_EXTENSION_OPERATORS);
}

/**
 * Unregisters the Sample Extension Operators package cleanly.
 */
export function unregisterSampleExtensionPlugin(): void {
  SAMPLE_EXTENSION_OPERATORS.forEach((op) => globalCommandRegistry.unregister(op.id));
}
