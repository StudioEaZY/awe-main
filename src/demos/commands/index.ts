import { CommandDef, globalCommandRegistry } from '../../toolkit/CommandRegistry';
import { DEMO_VECTOR_TOOLS } from './vector';
import { DEMO_RASTER_TOOLS } from './raster';
import { DEMO_MESH_TOOLS } from './mesh';
import { DEMO_EDIT_COMMANDS } from './edit';
import { DEMO_VIEW_COMMANDS } from './view';
import { DEMO_TOOLBAR_COMMANDS } from './toolbar';

export * from './vector';
export * from './raster';
export * from './mesh';
export * from './edit';
export * from './view';
export * from './toolbar';

/**
 * Combined catalog of all shared demo tools and actions.
 * Isolated from Toolkit Extended and Toolkit Core.
 */
export const DEMO_COMMANDS: CommandDef[] = [
  ...DEMO_EDIT_COMMANDS,
  ...DEMO_VIEW_COMMANDS,
  ...DEMO_TOOLBAR_COMMANDS,
  ...DEMO_VECTOR_TOOLS,
  ...DEMO_RASTER_TOOLS,
  ...DEMO_MESH_TOOLS,
];

/**
 * Registers all demo tools and commands into globalCommandRegistry.
 * 
 * Zig-First Architecture:
 * - Pure data export by default: importing does not register or allocate.
 * - Explicit user-triggered or demo setup action.
 */
export function registerDemoCommands(): void {
  DEMO_COMMANDS.forEach((cmd) => {
    if (!globalCommandRegistry.get(cmd.id)) {
      globalCommandRegistry.register(cmd);
    }
  });
}

/**
 * Unregisters all demo tools and commands cleanly.
 */
export function unregisterDemoCommands(): void {
  DEMO_COMMANDS.forEach((cmd) => {
    globalCommandRegistry.unregister(cmd.id);
  });
}
