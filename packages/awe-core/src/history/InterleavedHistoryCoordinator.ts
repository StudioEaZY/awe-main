export type HistoryStreamKind = 'document' | 'layout';

export interface HistoryStreamAdapter {
  readonly canUndo: () => boolean;
  readonly canRedo: () => boolean;
  readonly undo: () => void;
  readonly redo: () => void;
}

export type BoundaryPromptKind =
  | 'layout-to-document-hint'
  | 'document-to-layout-gate';

export interface BoundaryPromptState {
  readonly kind: BoundaryPromptKind;
  readonly layoutRunCount: number;
  readonly documentRemainingCount: number;
  readonly message: string;
  readonly hint: string;
  readonly expiresAt: number;
}

export interface InterleavedUndoResult {
  readonly performed: HistoryStreamKind | 'none';
  readonly prompted?: BoundaryPromptKind;
  readonly skippedLayoutRun?: boolean;
}

export interface InterleavedRedoResult {
  readonly performed: HistoryStreamKind | 'none';
}

export interface InterleavedHistoryCoordinatorOptions {
  readonly layoutAdapter: HistoryStreamAdapter;
  /** Optional host application document undo/redo adapter. */
  readonly documentAdapter?: HistoryStreamAdapter | null;
  /** Active warning session window in milliseconds (default: 15000ms). */
  readonly sessionTimeoutMs?: number;
  /** Optional clock provider for deterministic testing. */
  readonly now?: () => number;
}

/**
 * InterleavedHistoryCoordinator (Toolkit Extended)
 *
 * Unifies a host application's Document undo/redo stack with AWE's Layout undo/redo stack
 * using chronological last-done-first ordering and non-intrusive boundary gates:
 *
 * 1. Layout -> Document boundary:
 *    Undoing a trailing layout run proceeds without warning. Crossing into document changes
 *    pauses ONCE with a toast (`layout-to-document-hint`) and opens a 15s session (reset on
 *    timeout or any new document/layout mutation). Next Ctrl+Z proceeds into document undo.
 *    Redo always streams straight through without blocking warnings.
 *
 * 2. Document -> Layout boundary (buried layout run):
 *    Undoing document changes and hitting a buried layout run pauses with a gate
 *    (`document-to-layout-gate`):
 *    - Press `↑` / `↓` (or click / modifier action -> `requestUndo({ enterLayout: true })`)
 *      to step into that layout run; once inside, normal `Ctrl+Z` continues through the rest
 *      of that layout run until its exit hint back to document undo.
 *    - Press `Ctrl+Z` directly to bypass the layout run and continue undoing document changes.
 */
export class InterleavedHistoryCoordinator {
  private readonly layoutAdapter: HistoryStreamAdapter;
  private documentAdapter: HistoryStreamAdapter | null;
  private readonly sessionTimeoutMs: number;
  private readonly now: () => number;

  private undoTimeline: HistoryStreamKind[] = [];
  private redoTimeline: HistoryStreamKind[] = [];
  private lastUndoneStream: HistoryStreamKind | null = null;
  private enteredLayoutRun = false;
  private documentWarnedInSession = false;
  private sessionExpiresAt = 0;
  private prompt: BoundaryPromptState | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(options: InterleavedHistoryCoordinatorOptions) {
    this.layoutAdapter = options.layoutAdapter;
    this.documentAdapter = options.documentAdapter ?? null;
    this.sessionTimeoutMs = options.sessionTimeoutMs ?? 15_000;
    this.now = options.now ?? (() => Date.now());
  }

  public setDocumentAdapter(adapter: HistoryStreamAdapter | null): void {
    this.documentAdapter = adapter;
  }

  public recordDocumentChange(): void {
    this.undoTimeline.push('document');
    this.redoTimeline = [];
    this.resetSession();
    this.notify();
  }

  public recordLayoutChange(): void {
    this.undoTimeline.push('layout');
    this.redoTimeline = [];
    this.resetSession();
    this.notify();
  }

  public clear(): void {
    this.undoTimeline = [];
    this.redoTimeline = [];
    this.resetSession();
    this.notify();
  }

  public dismissPrompt(): void {
    if (!this.prompt) return;
    this.prompt = null;
    this.notify();
  }

  public getPrompt(): BoundaryPromptState | null {
    this.pruneExpiredSession();
    return this.prompt;
  }

  public getTimelineSnapshot(): {
    readonly undoTimeline: readonly HistoryStreamKind[];
    readonly redoTimeline: readonly HistoryStreamKind[];
    readonly activePrompt: BoundaryPromptState | null;
  } {
    this.pruneExpiredSession();
    return {
      undoTimeline: [...this.undoTimeline],
      redoTimeline: [...this.redoTimeline],
      activePrompt: this.prompt,
    };
  }

  public canUndo(): boolean {
    if (this.undoTimeline.length > 0) {
      return this.layoutAdapter.canUndo() || Boolean(this.documentAdapter?.canUndo());
    }
    return this.layoutAdapter.canUndo() || Boolean(this.documentAdapter?.canUndo());
  }

  public canRedo(): boolean {
    if (this.redoTimeline.length > 0) {
      return this.layoutAdapter.canRedo() || Boolean(this.documentAdapter?.canRedo());
    }
    return this.layoutAdapter.canRedo() || Boolean(this.documentAdapter?.canRedo());
  }

  public requestUndo(options?: { readonly enterLayout?: boolean }): InterleavedUndoResult {
    this.pruneExpiredSession();
    const enterLayout = Boolean(options?.enterLayout);

    // Pure single-stream fallback when no host document adapter is attached
    if (!this.documentAdapter) {
      if (!this.layoutAdapter.canUndo()) return { performed: 'none' };
      if (this.undoTimeline.length > 0) {
        this.undoTimeline.pop();
        this.redoTimeline.push('layout');
      }
      this.layoutAdapter.undo();
      this.notify();
      return { performed: 'layout' };
    }

    // Prune stale timeline entries whose backing stack is empty
    this.reconcileTimelineTop();

    if (this.undoTimeline.length === 0) {
      if (this.documentAdapter.canUndo()) {
        this.documentAdapter.undo();
        this.lastUndoneStream = 'document';
        this.enteredLayoutRun = false;
        this.prompt = null;
        this.touchSession();
        this.notify();
        return { performed: 'document' };
      }
      if (this.layoutAdapter.canUndo()) {
        this.layoutAdapter.undo();
        this.lastUndoneStream = 'layout';
        this.enteredLayoutRun = true;
        this.documentWarnedInSession = false;
        this.prompt = null;
        this.touchSession();
        this.notify();
        return { performed: 'layout' };
      }
      return { performed: 'none' };
    }

    const top = this.undoTimeline[this.undoTimeline.length - 1];

    if (top === 'layout') {
      const canEnterImmediately =
        enterLayout ||
        this.enteredLayoutRun ||
        this.lastUndoneStream === null ||
        this.lastUndoneStream === 'layout';

      if (canEnterImmediately) {
        if (!this.layoutAdapter.canUndo()) return { performed: 'none' };
        this.undoTimeline.pop();
        this.redoTimeline.push('layout');
        this.layoutAdapter.undo();
        this.lastUndoneStream = 'layout';
        this.enteredLayoutRun = true;
        this.documentWarnedInSession = false;
        this.prompt = null;
        this.touchSession();
        this.notify();
        return { performed: 'layout' };
      }

      // Hit a buried layout run while undoing document changes
      if (this.prompt?.kind === 'document-to-layout-gate') {
        // Second Ctrl+Z without enterLayout -> skip buried layout run and keep undoing document
        const nextDocIdx = this.findLastIndex(this.undoTimeline, 'document');
        if (nextDocIdx !== -1 && this.documentAdapter.canUndo()) {
          this.undoTimeline.splice(nextDocIdx, 1);
          this.redoTimeline.push('document');
          this.documentAdapter.undo();
          this.lastUndoneStream = 'document';
          this.enteredLayoutRun = false;
          this.prompt = null;
          this.touchSession();
          this.notify();
          return { performed: 'document', skippedLayoutRun: true };
        }
        // No document changes left beneath layout -> enter layout cleanly
        if (!this.layoutAdapter.canUndo()) return { performed: 'none' };
        this.undoTimeline.pop();
        this.redoTimeline.push('layout');
        this.layoutAdapter.undo();
        this.lastUndoneStream = 'layout';
        this.enteredLayoutRun = true;
        this.documentWarnedInSession = false;
        this.prompt = null;
        this.touchSession();
        this.notify();
        return { performed: 'layout' };
      }

      // First press hitting Document -> Layout boundary: show gate prompt & wait for ↑/↓, click, or Ctrl+Z
      const layoutRunCount = this.countTrailingRun('layout');
      const documentRemainingCount = this.undoTimeline.filter((k) => k === 'document').length;
      const expiresAt = this.now() + this.sessionTimeoutMs;
      this.sessionExpiresAt = expiresAt;
      this.prompt = {
        kind: 'document-to-layout-gate',
        layoutRunCount,
        documentRemainingCount,
        message: `${layoutRunCount} layout change${layoutRunCount === 1 ? '' : 's'} here`,
        hint:
          documentRemainingCount > 0
            ? 'Press ↑ / ↓ or Click to undo layout · Press Ctrl+Z to keep undoing document'
            : 'Press ↑ / ↓ or Click to undo layout changes',
        expiresAt,
      };
      this.notify();
      return { performed: 'none', prompted: 'document-to-layout-gate' };
    }

    // top === 'document'
    if (this.lastUndoneStream === 'layout' && !this.documentWarnedInSession) {
      const expiresAt = this.now() + this.sessionTimeoutMs;
      this.sessionExpiresAt = expiresAt;
      this.documentWarnedInSession = true;
      this.enteredLayoutRun = false;
      const documentRemainingCount = this.undoTimeline.filter((k) => k === 'document').length;
      this.prompt = {
        kind: 'layout-to-document-hint',
        layoutRunCount: 0,
        documentRemainingCount,
        message: 'End of layout undo — document changes next',
        hint: 'Press Ctrl+Z again to undo document changes (redo streams straight through)',
        expiresAt,
      };
      this.notify();
      return { performed: 'none', prompted: 'layout-to-document-hint' };
    }

    if (!this.documentAdapter.canUndo()) return { performed: 'none' };
    this.undoTimeline.pop();
    this.redoTimeline.push('document');
    this.documentAdapter.undo();
    this.lastUndoneStream = 'document';
    this.enteredLayoutRun = false;
    this.prompt = null;
    this.touchSession();
    this.notify();
    return { performed: 'document' };
  }

  /**
   * Redo streams straight through without blocking warnings so users are never overloaded.
   */
  public requestRedo(): InterleavedRedoResult {
    this.pruneExpiredSession();
    this.prompt = null;

    if (!this.documentAdapter) {
      if (!this.layoutAdapter.canRedo()) return { performed: 'none' };
      if (this.redoTimeline.length > 0) {
        this.redoTimeline.pop();
        this.undoTimeline.push('layout');
      }
      this.layoutAdapter.redo();
      this.notify();
      return { performed: 'layout' };
    }

    while (this.redoTimeline.length > 0) {
      const next = this.redoTimeline.pop()!;
      if (next === 'document' && this.documentAdapter.canRedo()) {
        this.undoTimeline.push('document');
        this.documentAdapter.redo();
        this.touchSession();
        this.notify();
        return { performed: 'document' };
      }
      if (next === 'layout' && this.layoutAdapter.canRedo()) {
        this.undoTimeline.push('layout');
        this.layoutAdapter.redo();
        this.touchSession();
        this.notify();
        return { performed: 'layout' };
      }
    }

    if (this.documentAdapter.canRedo()) {
      this.documentAdapter.redo();
      this.touchSession();
      this.notify();
      return { performed: 'document' };
    }
    if (this.layoutAdapter.canRedo()) {
      this.layoutAdapter.redo();
      this.touchSession();
      this.notify();
      return { performed: 'layout' };
    }

    return { performed: 'none' };
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private countTrailingRun(kind: HistoryStreamKind): number {
    let count = 0;
    for (let i = this.undoTimeline.length - 1; i >= 0; i--) {
      if (this.undoTimeline[i] !== kind) break;
      count++;
    }
    return count;
  }

  private findLastIndex(arr: readonly HistoryStreamKind[], target: HistoryStreamKind): number {
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i] === target) return i;
    }
    return -1;
  }

  private reconcileTimelineTop(): void {
    while (this.undoTimeline.length > 0) {
      const top = this.undoTimeline[this.undoTimeline.length - 1];
      if (top === 'layout' && !this.layoutAdapter.canUndo()) {
        this.undoTimeline.pop();
      } else if (top === 'document' && !this.documentAdapter?.canUndo()) {
        this.undoTimeline.pop();
      } else {
        break;
      }
    }
  }

  private touchSession(): void {
    this.sessionExpiresAt = this.now() + this.sessionTimeoutMs;
  }

  private resetSession(): void {
    this.lastUndoneStream = null;
    this.enteredLayoutRun = false;
    this.documentWarnedInSession = false;
    this.sessionExpiresAt = 0;
    this.prompt = null;
  }

  private pruneExpiredSession(): void {
    if (this.sessionExpiresAt > 0 && this.now() >= this.sessionExpiresAt) {
      this.resetSession();
    }
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }
}
