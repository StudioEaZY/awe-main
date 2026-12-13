export interface IActionTarget {
  executeAction?(actionId: string, payload?: any): boolean | void;
  canExecuteAction?(actionId: string): boolean;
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
