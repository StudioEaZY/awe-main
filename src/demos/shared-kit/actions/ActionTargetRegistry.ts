import { useEffect, useRef } from 'react';

/**
 * IActionTarget
 * Open action delegation contract for panel and workspace operations.
 * 
 * Panels implement and register an IActionTarget so that global commands
 * (standard clipboard/history commands or custom arbitrary actions like 'refresh',
 * 'clear', 'export-csv') remain generic, delegating execution to the currently focused panel.
 */
export interface IActionTarget {
  /**
   * Open capability execution handler:
   * Executes an action by arbitrary string identifier.
   */
  executeAction?(actionId: string, payload?: any): boolean | void;

  /**
   * Open capability query handler:
   * Checks whether this target can execute the specified actionId.
   */
  canExecuteAction?(actionId: string): boolean;

  // Standard semantic convenience aliases
  canDelete?(): boolean;
  delete?(): void;
  canCopy?(): boolean;
  copy?(): void;
  canCut?(): boolean;
  cut?(): void;
  canPaste?(): boolean;
  paste?(): void;
  canSelectAll?(): boolean;
  selectAll?(): void;
  canDuplicate?(): boolean;
  duplicate?(): void;
  canUndo?(): boolean;
  undo?(): void;
  canRedo?(): boolean;
  redo?(): void;
}

/**
 * ActionTargetRegistry
 * Central directory of panel action providers in Toolkit Extended.
 */
export class ActionTargetRegistry {
  private targets = new Map<string, IActionTarget>();

  register(panelId: string, target: IActionTarget): void {
    if (!panelId) return;
    this.targets.set(panelId.toLowerCase(), target);
  }

  unregister(panelId: string): void {
    if (!panelId) return;
    this.targets.delete(panelId.toLowerCase());
  }

  get(panelId?: string): IActionTarget | undefined {
    if (!panelId) return undefined;
    return this.targets.get(panelId.toLowerCase());
  }

  has(panelId: string): boolean {
    return this.targets.has(panelId.toLowerCase());
  }

  clear(): void {
    this.targets.clear();
  }

  /**
   * Executes an action on the registered target for the given panelId.
   * Checks executeAction first, then falls back to named semantic methods.
   */
  execute(panelId: string, actionId: string, payload?: any): boolean {
    const target = this.get(panelId);
    if (!target) return false;

    if (target.executeAction) {
      const res = target.executeAction(actionId, payload);
      if (res !== false) return true;
    }

    switch (actionId) {
      case 'delete': target.delete?.(); return true;
      case 'copy': target.copy?.(); return true;
      case 'cut': target.cut?.(); return true;
      case 'paste': target.paste?.(); return true;
      case 'selectAll': target.selectAll?.(); return true;
      case 'duplicate': target.duplicate?.(); return true;
      case 'undo': target.undo?.(); return true;
      case 'redo': target.redo?.(); return true;
      default: return false;
    }
  }

  /**
   * Checks if an action can be executed on the registered target for the given panelId.
   */
  canExecute(panelId: string, actionId: string): boolean {
    const target = this.get(panelId);
    if (!target) return false;

    if (target.canExecuteAction) {
      return Boolean(target.canExecuteAction(actionId));
    }

    switch (actionId) {
      case 'delete': return Boolean(target.canDelete?.());
      case 'copy': return Boolean(target.canCopy?.());
      case 'cut': return Boolean(target.canCut?.());
      case 'paste': return Boolean(target.canPaste?.());
      case 'selectAll': return Boolean(target.canSelectAll?.());
      case 'duplicate': return Boolean(target.canDuplicate?.());
      case 'undo': return Boolean(target.canUndo?.());
      case 'redo': return Boolean(target.canRedo?.());
      default: return false;
    }
  }
}

export const globalActionTargetRegistry = new ActionTargetRegistry();

/**
 * useActionTarget (Toolkit Extended)
 * React hook that registers an action delegation target for the panel lifecycle.
 * Auto-unregisters upon panel unmount.
 */
export function useActionTarget(panelId: string, target: IActionTarget): void {
  const targetRef = useRef<IActionTarget>(target);
  targetRef.current = target;

  useEffect(() => {
    if (!panelId) return;

    // Stable proxy delegating to latest ref value
    const proxyTarget: IActionTarget = {
      executeAction: (actionId, payload) => targetRef.current.executeAction?.(actionId, payload),
      canExecuteAction: (actionId) => targetRef.current.canExecuteAction?.(actionId) ?? false,
      canDelete: () => targetRef.current.canDelete?.() ?? false,
      delete: () => targetRef.current.delete?.(),
      canCopy: () => targetRef.current.canCopy?.() ?? false,
      copy: () => targetRef.current.copy?.(),
      canCut: () => targetRef.current.canCut?.() ?? false,
      cut: () => targetRef.current.cut?.(),
      canPaste: () => targetRef.current.canPaste?.() ?? false,
      paste: () => targetRef.current.paste?.(),
      canSelectAll: () => targetRef.current.canSelectAll?.() ?? false,
      selectAll: () => targetRef.current.selectAll?.(),
      canDuplicate: () => targetRef.current.canDuplicate?.() ?? false,
      duplicate: () => targetRef.current.duplicate?.(),
      canUndo: () => targetRef.current.canUndo?.() ?? false,
      undo: () => targetRef.current.undo?.(),
      canRedo: () => targetRef.current.canRedo?.() ?? false,
      redo: () => targetRef.current.redo?.(),
    };

    globalActionTargetRegistry.register(panelId, proxyTarget);

    return () => {
      globalActionTargetRegistry.unregister(panelId);
    };
  }, [panelId]);
}
