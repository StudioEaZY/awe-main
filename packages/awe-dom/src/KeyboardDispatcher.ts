import {
  CommandDef,
  ShortcutResolutionContext,
  WorkspaceController,
  globalActiveContextStore,
  globalCommandRegistry,
} from '@awe/core';

export function isTextInputTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable ||
    target.getAttribute('contenteditable') === 'true'
  );
}

export function formatDomShortcut(e: KeyboardEvent): string {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return '';
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  let key = e.key;
  if (key === ' ' || key === 'Spacebar') key = 'Space';
  else if (key === 'Delete') key = 'Del';
  else if (key === 'Escape' || key === 'Esc') key = 'Escape';
  else if (key.length === 1) key = key.toUpperCase();

  parts.push(key);
  return parts.join('+');
}

/**
 * Pure Light-DOM Keyboard Dispatcher enforcing the 3 Golden Invariants:
 * 1. Native text inputs always win.
 * 2. Scoped precedence (`globalCommandRegistry.getByShortcut`).
 * 3. Only calls `e.preventDefault()` if a command actually executes.
 */
export class KeyboardDispatcher {
  private readonly controller: WorkspaceController;
  private readonly abort = new AbortController();
  private lastKey = '';
  private lastTime = 0;

  constructor(controller: WorkspaceController, target: Window | HTMLElement = window) {
    this.controller = controller;
    target.addEventListener('keydown', this.handleKeyDown as EventListener, {
      signal: this.abort.signal,
    });
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (isTextInputTarget(e.target)) return;

    const shortcut = formatDomShortcut(e);
    if (!shortcut) return;

    // Built-in fallback for Ctrl+Y redo alongside Ctrl+Shift+Z
    if (this.controller.historyEnabled && shortcut === 'Ctrl+Y' && this.controller.getState().canRedo) {
      e.preventDefault();
      this.controller.redo();
      return;
    }

    let resolvedFocusId = this.controller.getState().focusedPanelId ?? undefined;
    if (!resolvedFocusId && e.target instanceof HTMLElement) {
      const closest = e.target.closest('[data-panel-id]');
      if (closest) {
        resolvedFocusId = closest.getAttribute('data-panel-id') || undefined;
      }
    }

    const activeCtx = globalActiveContextStore.get();
    const baseCtx = globalCommandRegistry.getActiveContext();
    const resolvedCtx: ShortcutResolutionContext = {
      ...baseCtx,
      focusedPanelId: resolvedFocusId ?? baseCtx.focusedPanelId,
      activePanelId: resolvedFocusId ?? baseCtx.activePanelId,
      activeContextId: activeCtx?.kind ?? baseCtx.activeContextId,
      isTextInputFocused: false,
    };

    const now = Date.now();
    const isConsecutive = this.lastKey === shortcut && now - this.lastTime < 1500;
    this.lastKey = shortcut;
    this.lastTime = now;

    let cmd: CommandDef | undefined = globalCommandRegistry.getByShortcut(shortcut, resolvedCtx, {
      isShift: e.shiftKey,
      isConsecutive,
    });

    if (!cmd && shortcut.includes('Del')) {
      cmd = globalCommandRegistry.getByShortcut(shortcut.replace('Del', 'Delete'), resolvedCtx, {
        isShift: e.shiftKey,
        isConsecutive,
      });
    }

    if (!cmd) return;
    if (cmd.canExecute && !cmd.canExecute(resolvedCtx)) return;

    e.preventDefault();
    if (cmd.handler) cmd.handler(resolvedCtx);
    else if (cmd.execute) cmd.execute(resolvedCtx);
  };

  public destroy(): void {
    this.abort.abort();
  }
}
