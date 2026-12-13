import { useEffect, useRef } from 'react';
import { globalCommandRegistry, CommandDef, CommandContext } from '../../toolkit/CommandRegistry';

export interface UseCommandOptions extends Omit<Partial<CommandDef>, 'name' | 'execute' | 'handler'> {
  name: string;
  handler?: (ctx: CommandContext, args?: any) => any;
  execute?: (context?: any) => void;
  scope?: string;
  id?: string;
  /**
   * If true, the command definition will be completely removed from the registry on component unmount.
   * Defaults to false: command definition remains in catalog, while live React handler is detached.
   */
  ephemeral?: boolean;
}

export function slugify(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * useCommand (Toolkit Extended)
 * Declarative React hook for registering commands with Command Registry 2.0.
 * 
 * Lifecycle Invariant:
 * - By default, commands are preserved in the catalog across panel unmounts.
 * - Live React execution closures are safely detached on unmount without blowing away
 *   catalog metadata, keybindings, or toolbar configurations.
 * - Ephemeral commands (e.g. transient dialog actions) can explicitly pass `ephemeral: true`.
 */
export function useCommand(options: UseCommandOptions): CommandDef {
  const scope = options.scope || 'awe';
  const id = options.id || `${scope}.${slugify(options.name)}`;
  
  // Keep live handler and execute closures in refs to avoid re-registering on every render
  const handlerRef = useRef(options.handler);
  handlerRef.current = options.handler;

  const executeRef = useRef(options.execute);
  executeRef.current = options.execute;

  const canExecuteRef = useRef(options.canExecute);
  canExecuteRef.current = options.canExecute;

  const isVisibleRef = useRef(options.isVisible);
  isVisibleRef.current = options.isVisible;

  useEffect(() => {
    const isStatic = options.static ?? (options.source === 'system' || options.source === 'developer' || !options.ephemeral);

    const cmdDef: CommandDef = {
      ...options,
      id,
      name: options.name,
      static: isStatic,
      canExecute: (ctx: CommandContext) => {
        return canExecuteRef.current ? Boolean(canExecuteRef.current(ctx)) : true;
      },
      isVisible: (ctx: CommandContext) => {
        return isVisibleRef.current ? Boolean(isVisibleRef.current(ctx)) : true;
      },
      handler: (ctx: CommandContext, args?: any) => {
        if (handlerRef.current) {
          return handlerRef.current(ctx, args);
        }
        if (executeRef.current) {
          return executeRef.current(ctx);
        }
      },
      execute: (ctx?: any) => {
        if (handlerRef.current) {
          return handlerRef.current(ctx);
        }
        if (executeRef.current) {
          return executeRef.current(ctx);
        }
      },
    };

    globalCommandRegistry.register(cmdDef);

    return () => {
      // Ephemeral commands get completely unregistered
      if (options.ephemeral) {
        globalCommandRegistry.unregister(id);
      } else {
        // Static/catalog commands remain registered; live handlers are safely detached
        handlerRef.current = undefined;
        executeRef.current = undefined;
      }
    };
  }, [id, options.name, options.shortcut, options.icon, options.section, options.plugin, options.type, options.ephemeral]);

  return {
    ...options,
    id,
  };
}

export default useCommand;
