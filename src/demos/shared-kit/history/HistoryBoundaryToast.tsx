import React, { useEffect } from 'react';
import { BoundaryPromptState } from './InterleavedHistoryCoordinator';
import { isTextInput } from '../useCommandDispatcher';

export interface HistoryBoundaryToastProps {
  readonly prompt: BoundaryPromptState | null;
  readonly onEnterLayout: () => void;
  readonly onContinueDocument: () => void;
  readonly onDismiss: () => void;
}

/**
 * Opt-in floating boundary toast for InterleavedHistoryCoordinator.
 * - Zero DOM & zero listeners when `prompt === null`.
 * - While a `document-to-layout-gate` prompt is active, `ArrowUp` / `ArrowDown`
 *   immediately enters the buried layout run so subsequent `Ctrl+Z` presses step
 *   through layout changes normally.
 */
export const HistoryBoundaryToast: React.FC<HistoryBoundaryToastProps> = ({
  prompt,
  onEnterLayout,
  onContinueDocument,
  onDismiss,
}) => {
  useEffect(() => {
    if (!prompt) return;

    const remainingMs = Math.max(0, prompt.expiresAt - Date.now());
    const timer = window.setTimeout(() => {
      onDismiss();
    }, remainingMs);

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTextInput(e.target)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismiss();
        return;
      }
      if (
        prompt.kind === 'document-to-layout-gate' &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        e.stopPropagation();
        onEnterLayout();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [prompt, onEnterLayout, onDismiss]);

  if (!prompt) return null;

  const isGate = prompt.kind === 'document-to-layout-gate';

  return (
    <div
      role="status"
      aria-live="polite"
      data-awe-history-toast={prompt.kind}
      className="fixed bottom-12 left-1/2 -translate-x-1/2 z-[1050] pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white/95 dark:bg-neutral-900/95 text-neutral-800 dark:text-neutral-100 shadow-xl backdrop-blur-sm text-xs select-none"
    >
      <div className="flex flex-col gap-0.5">
        <span className="font-semibold tracking-tight">{prompt.message}</span>
        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">{prompt.hint}</span>
      </div>

      {isGate ? (
        <div className="flex items-center gap-1.5 ml-1">
          <button
            type="button"
            onClick={onEnterLayout}
            className="px-2 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 dark:text-sky-400 font-semibold transition-colors cursor-pointer"
          >
            Undo Layout (↑/↓)
          </button>
          {prompt.documentRemainingCount > 0 && (
            <button
              type="button"
              onClick={onContinueDocument}
              className="px-2 py-1 rounded bg-neutral-200/80 dark:bg-neutral-800 hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 font-medium transition-colors cursor-pointer"
            >
              Document (Ctrl+Z)
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={onContinueDocument}
          className="px-2 py-1 rounded bg-neutral-200/80 dark:bg-neutral-800 hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 font-medium transition-colors cursor-pointer"
        >
          Undo Document (Ctrl+Z)
        </button>
      )}
    </div>
  );
};

export default HistoryBoundaryToast;
