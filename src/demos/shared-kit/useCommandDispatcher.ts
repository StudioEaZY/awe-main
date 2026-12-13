import { useEffect, useRef } from 'react';
import { globalCommandRegistry, ShortcutResolutionContext, CommandDef } from '../../toolkit/CommandRegistry';
import { globalActiveContextStore } from './context/ActiveContextStore';
import { HistoryAdapter, ClipboardAdapter } from './adapters/CommandAdapters';

export interface UseCommandDispatcherOptions {
  /**
   * Optional manual override for the currently focused panel ID.
   * If omitted, the dispatcher inspects document.activeElement or the active registry context.
   */
  focusedPanelId?: string;
  /**
   * Explicit toggle to enable or disable the keyboard dispatcher. Defaults to true.
   */
  enabled?: boolean;
  /**
   * Custom filter callback. Return false to prevent dispatching a specific keyboard event.
   */
  filter?: (e: KeyboardEvent) => boolean;
  /**
   * Direct history adapter for zero-overhead document undo/redo (Zig-first plumbing).
   * When provided, intercepts Ctrl+Z and Ctrl+Shift+Z / Ctrl+Y before command registry.
   */
  historyAdapter?: HistoryAdapter;
  /**
   * Direct clipboard adapter for zero-overhead clipboard actions (Zig-first plumbing).
   * When provided, intercepts Ctrl+X, Ctrl+C, and Ctrl+V before command registry.
   */
  clipboardAdapter?: ClipboardAdapter;
}

/**
 * Checks whether an event target is an interactive text input element.
 * Golden Invariant: Native browser text input, backspace, and cursor navigation ALWAYS wins.
 */
export function isTextInput(target: EventTarget | null): boolean {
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

/**
 * Formats a KeyboardEvent into a canonical dot/plus shortcut string
 * (e.g. 'Ctrl+S', 'Ctrl+Shift+Z', 'Alt+Shift+C', 'Del', 'B', 'Escape').
 */
export function formatShortcutFromEvent(e: KeyboardEvent): string {
  const parts: string[] = [];

  // Modifiers in canonical order: Ctrl/Meta -> Alt -> Shift
  if (e.ctrlKey || e.metaKey) {
    parts.push('Ctrl');
  }
  if (e.altKey) {
    parts.push('Alt');
  }
  if (e.shiftKey) {
    // Only append Shift if not a printable key without ctrl/alt
    // E.g., Shift+F12, Shift+A, Ctrl+Shift+Z
    parts.push('Shift');
  }

  // Key normalization
  let key = e.key;
  if (key === ' ' || key === 'Spacebar') {
    key = 'Space';
  } else if (key === 'Delete') {
    key = 'Del';
  } else if (key === 'Escape' || key === 'Esc') {
    key = 'Escape';
  } else if (key.length === 1) {
    key = key.toUpperCase();
  }

  // Prevent duplicate modifier names if key itself was the modifier press (e.g. Control, Shift)
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
    return '';
  }

  parts.push(key);
  return parts.join('+');
}

/**
 * useCommandDispatcher (Toolkit Extended)
 * Headless opt-in keyboard dispatcher hook mounted in AppFrame or custom root shells.
 * 
 * Enforces the 3 Golden Invariants:
 * 1. Input-field exclusion: Typing in inputs, textareas, and contenteditable fields is never blocked.
 * 2. Scoped precedence: user override > focusPanel match > activeContext match > global fallback.
 * 3. Non-interfering: Only calls e.preventDefault() if a matching command exists and passes canExecute().
 */
const handledKeyEvents = new WeakSet<KeyboardEvent>();

export function useCommandDispatcher(options: UseCommandDispatcherOptions = {}): void {
  const { enabled = true, focusedPanelId, filter, historyAdapter, clipboardAdapter } = options;

  const lastKeyRef = useRef<string>('');
  const lastTimeRef = useRef<number>(0);
  const historyAdapterRef = useRef<HistoryAdapter | undefined>(historyAdapter);
  historyAdapterRef.current = historyAdapter;
  const clipboardAdapterRef = useRef<ClipboardAdapter | undefined>(clipboardAdapter);
  clipboardAdapterRef.current = clipboardAdapter;

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent duplicate execution if multiple AppFrame/shell dispatchers are mounted
      if (handledKeyEvents.has(e)) {
        return;
      }

      // 1. Invariant 1: Always yield to native text inputs
      if (isTextInput(e.target)) {
        return;
      }

      // Optional user filter
      if (filter && !filter(e)) {
        return;
      }

      const shortcut = formatShortcutFromEvent(e);
      if (!shortcut) return;

      // -------------------------------------------------------------
      // Direct Adapter Injection (Zig-first zero-cost plumbing)
      // If a host adapter is provided, route directly with zero registry lookup
      // -------------------------------------------------------------
      const hist = historyAdapterRef.current;
      if (hist) {
        if (shortcut === 'Ctrl+Z') {
          if (!hist.canUndo || hist.canUndo()) {
            handledKeyEvents.add(e);
            e.preventDefault();
            hist.undo();
            return;
          }
        } else if (shortcut === 'Ctrl+Shift+Z' || shortcut === 'Ctrl+Y') {
          if (!hist.canRedo || hist.canRedo()) {
            handledKeyEvents.add(e);
            e.preventDefault();
            hist.redo();
            return;
          }
        }
      }

      const clip = clipboardAdapterRef.current;
      if (clip) {
        if (shortcut === 'Ctrl+X') {
          if (!clip.canCut || clip.canCut()) {
            handledKeyEvents.add(e);
            e.preventDefault();
            clip.cut?.();
            return;
          }
        } else if (shortcut === 'Ctrl+C') {
          if (!clip.canCopy || clip.canCopy()) {
            handledKeyEvents.add(e);
            e.preventDefault();
            clip.copy?.();
            return;
          }
        } else if (shortcut === 'Ctrl+V') {
          if (!clip.canPaste || clip.canPaste()) {
            handledKeyEvents.add(e);
            e.preventDefault();
            clip.paste?.();
            return;
          }
        }
      }

      // Determine active focus panel
      let resolvedFocusId = focusedPanelId;
      if (!resolvedFocusId && e.target instanceof HTMLElement) {
        const closestPanel = e.target.closest('[data-panel-id]');
        if (closestPanel) {
          resolvedFocusId = closestPanel.getAttribute('data-panel-id') || undefined;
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

      // Consecutive key tracking for tool cycling
      const now = Date.now();
      const isConsecutive = lastKeyRef.current === shortcut && now - lastTimeRef.current < 1500;
      lastKeyRef.current = shortcut;
      lastTimeRef.current = now;

      // 2. Resolve command against policy
      let cmd: CommandDef | undefined = globalCommandRegistry.getByShortcut(shortcut, resolvedCtx, {
        isShift: e.shiftKey,
        isConsecutive,
      });

      // Fail-safe: if 'Del' was checked, also check 'Delete', or vice-versa
      if (!cmd && shortcut.includes('Del')) {
        const altShortcut = shortcut.replace('Del', 'Delete');
        cmd = globalCommandRegistry.getByShortcut(altShortcut, resolvedCtx, {
          isShift: e.shiftKey,
          isConsecutive,
        });
      }

      // If no command handled this key
      if (!cmd) {
        if ((import.meta as any).env?.DEV && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
          console.debug(
            `[Dispatcher] ${shortcut} unhandled: focus=${resolvedCtx.focusedPanelId ?? 'none'}, context=${resolvedCtx.activeContextId ?? 'none'}`
          );
        }
        return; // Propagate naturally
      }

      // Invariant: Evaluate canExecute guard
      if (cmd.canExecute && !cmd.canExecute(resolvedCtx)) {
        return; // Guard returned false, yield to browser
      }

      // Handled! Mark event processed, prevent default, and execute
      handledKeyEvents.add(e);
      e.preventDefault();
      if (cmd.handler) {
        cmd.handler(resolvedCtx);
      } else if (cmd.execute) {
        cmd.execute(resolvedCtx);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled, focusedPanelId, filter]);
}
