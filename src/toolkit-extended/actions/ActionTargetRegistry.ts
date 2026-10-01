import { useEffect, useRef } from 'react';

/**
 * IActionTarget
 * Action delegation contract for standard document/panel operations.
 * 
 * Panels implement and register an IActionTarget so that global commands
 * (Delete, Copy, Cut, Paste, Select All, Duplicate, Undo, Redo) remain generic
 * and dumb, delegating semantic execution to the currently focused panel.
 */
export interface IActionTarget {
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
