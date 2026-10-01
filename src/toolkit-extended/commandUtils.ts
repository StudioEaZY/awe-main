import { CommandDef, globalCommandRegistry } from '../toolkit/CommandRegistry';
import { slugify } from './useCommand';

/**
 * defineCommand (Toolkit Extended)
 * Helper factory to declare commands with explicit or derived IDs.
 */
export function defineCommand(def: {
  id?: string;
  name: string;
  shortcut?: string;
  icon?: string;
  plugin?: string;
  section?: string;
  type?: string;
  information?: string;
  execute?: (context?: any) => void;
}): CommandDef {
  const scope = def.plugin ? slugify(def.plugin) : 'cmd';
  const id = def.id || `${scope}:${slugify(def.name)}`;
  return {
    ...def,
    id,
  };
}

/**
 * portActionMap (Toolkit Extended)
 * Ingests batch dictionaries of legacy tools/actions into CommandRegistry.
 */
export function portActionMap(
  scope: string,
  actions: Record<string, { shortcut?: string; icon?: string; execute?: (context?: any) => void }>
): CommandDef[] {
  const commands: CommandDef[] = Object.entries(actions).map(([name, item]) => {
    const id = `${slugify(scope)}:${slugify(name)}`;
    const cmd: CommandDef = {
      id,
      name,
      shortcut: item.shortcut,
      icon: item.icon,
      plugin: scope,
      execute: item.execute,
    };
    globalCommandRegistry.register(cmd);
    return cmd;
  });
  return commands;
}
