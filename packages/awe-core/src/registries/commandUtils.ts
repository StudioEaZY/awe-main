import { CommandDef, globalCommandRegistry } from './CommandRegistry';

export function slugifyCommandName(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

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
  const scope = def.plugin ? slugifyCommandName(def.plugin) : 'cmd';
  const id = def.id || `${scope}:${slugifyCommandName(def.name)}`;
  return {
    ...def,
    id,
  };
}

export function portActionMap(
  scope: string,
  actions: Record<string, { shortcut?: string; icon?: string; execute?: (context?: any) => void }>
): CommandDef[] {
  const commands: CommandDef[] = Object.entries(actions).map(([name, item]) => {
    const id = `${slugifyCommandName(scope)}:${slugifyCommandName(name)}`;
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
