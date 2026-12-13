/**
 * CommandAdapters (Toolkit Extended)
 * 
 * Zig-First Architecture Principles:
 * - Direct Adapter Injection: Zero registry lookup overhead, zero dummy commands registered.
 * - Visible Dispatch Cost: Keyboard dispatcher routes directly to injected adapters.
 * - Framework Agnostic: Compatible with Zustand, Redux, Nanostores, or vanilla state machines.
 */

export interface HistoryAdapter {
  /**
   * Optional pre-condition guard. When omitted or returning true, allows undo.
   */
  canUndo?: () => boolean;
  /**
   * Executes the undo operation.
   */
  undo: () => void;
  /**
   * Optional pre-condition guard. When omitted or returning true, allows redo.
   */
  canRedo?: () => boolean;
  /**
   * Executes the redo operation.
   */
  redo: () => void;
}

export interface ClipboardAdapter {
  canCut?: () => boolean;
  cut?: () => void;
  canCopy?: () => boolean;
  copy?: () => void;
  canPaste?: () => boolean;
  paste?: () => void;
}
