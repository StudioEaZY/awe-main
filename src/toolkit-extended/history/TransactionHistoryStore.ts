/**
 * TransactionHistoryStore (Toolkit Extended)
 * 
 * Zig-First Architecture Principles:
 * - Visible Costs & Fixed Bounds: Fixed maximum depth (100) prevents unbounded memory growth.
 * - Deterministic Control Flow: Chronological linear stack with explicit state transitions.
 * - Zero React Coupling: Vanilla TypeScript class, fully executable in headless runtimes.
 * - Single Source of Truth: Undo and Redo operate across the active document/workspace,
 *   completely independent of which sidebar panel happens to hold keyboard focus.
 */

export interface HistoryTransaction {
  readonly id: string;
  readonly panelId?: string;
  readonly description: string;
  readonly timestamp?: number;
  readonly undo: () => void;
  readonly redo: () => void;
}

export class TransactionHistoryStore {
  private undoStack: HistoryTransaction[] = [];
  private redoStack: HistoryTransaction[] = [];
  private listeners = new Set<() => void>();
  private maxDepth: number;

  constructor(maxDepth: number = 100) {
    this.maxDepth = maxDepth;
  }

  /**
   * Pushes a new transaction onto the undo stack and clears the redo stack.
   * Enforces maxDepth bound by shifting the oldest transaction if capacity is exceeded.
   */
  push(tx: HistoryTransaction): void {
    if (!tx || typeof tx.undo !== 'function' || typeof tx.redo !== 'function') {
      return;
    }

    this.undoStack.push(tx);
    if (this.undoStack.length > this.maxDepth) {
      this.undoStack.shift();
    }
    // New action invalidates the redo branch
    if (this.redoStack.length > 0) {
      this.redoStack = [];
    }
    this.notify();
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /**
   * Pops and executes the topmost transaction from the undo stack,
   * moving it to the redo stack.
   */
  undo(): HistoryTransaction | undefined {
    const tx = this.undoStack.pop();
    if (!tx) return undefined;

    try {
      tx.undo();
      this.redoStack.push(tx);
      this.notify();
      return tx;
    } catch (err) {
      console.error(`[History] Failed to undo transaction "${tx.description}":`, err);
      this.notify();
      return undefined;
    }
  }

  /**
   * Pops and re-executes the topmost transaction from the redo stack,
   * moving it back to the undo stack.
   */
  redo(): HistoryTransaction | undefined {
    const tx = this.redoStack.pop();
    if (!tx) return undefined;

    try {
      tx.redo();
      this.undoStack.push(tx);
      this.notify();
      return tx;
    } catch (err) {
      console.error(`[History] Failed to redo transaction "${tx.description}":`, err);
      this.notify();
      return undefined;
    }
  }

  /**
   * Returns a read-only list of transactions currently in the undo stack.
   */
  getUndoStack(): readonly HistoryTransaction[] {
    return this.undoStack;
  }

  /**
   * Returns a read-only list of transactions currently in the redo stack.
   */
  getRedoStack(): readonly HistoryTransaction[] {
    return this.redoStack;
  }

  /**
   * Resets all history stacks to zero.
   */
  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.notify();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }
}

/**
 * Singleton instance of TransactionHistoryStore for Toolkit Extended.
 */
export const globalTransactionHistoryStore = new TransactionHistoryStore();
