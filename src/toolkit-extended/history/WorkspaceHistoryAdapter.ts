import { Panel } from '../../toolkit/types';
import {
  HistoryTransaction,
  TransactionHistoryStore,
} from './TransactionHistoryStore';

export interface WorkspaceHistorySnapshot {
  readonly panels: Panel[];
  readonly containerLayouts: Record<string, unknown>;
}

export interface BodyChangePayload<T = unknown> {
  readonly panelId: string;
  readonly description: string;
  readonly before: T;
  readonly after: T;
  readonly apply: (value: T) => void;
}

export interface WorkspaceHistoryAdapterOptions {
  /** Zero-Cost Opt-Out: set false to bypass all snapshot allocation and history stacks. */
  enabled?: boolean;
  /** Maximum undo stack depth (default: 100). */
  maxDepth?: number;
  /** Optional external TransactionHistoryStore instance. */
  store?: TransactionHistoryStore;
  /** Callback invoked when undo/redo restores a snapshot. */
  applySnapshot?: (snapshot: WorkspaceHistorySnapshot) => void;
  /** Optional callback used to read current state when commitGesture is called without args. */
  captureSnapshot?: () => WorkspaceHistorySnapshot;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  // Preserve React elements without descending into fiber/symbol trees
  if ('$$typeof' in (value as Record<string, unknown>)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Structurally clones plain objects and arrays while preserving function
 * references (e.g. `panel.component`, `panel.headerComponent`, React elements).
 */
export function clonePlainValue<T>(value: T, seen?: WeakMap<object, unknown>): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  const visited = seen ?? new WeakMap<object, unknown>();
  if (visited.has(value as unknown as object)) {
    return visited.get(value as unknown as object) as T;
  }

  if (Array.isArray(value)) {
    const copy: unknown[] = [];
    visited.set(value as unknown as object, copy);
    for (let i = 0; i < value.length; i++) {
      copy.push(clonePlainValue(value[i], visited));
    }
    return copy as unknown as T;
  }

  if (!isPlainObject(value)) {
    return value;
  }

  const objCopy: Record<string, unknown> = {};
  visited.set(value as unknown as object, objCopy);
  const keys = Object.keys(value);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    objCopy[k] = clonePlainValue(value[k], visited);
  }
  return objCopy as T;
}

export function clonePanels(panels: readonly Panel[]): Panel[] {
  return panels.map((panel) => {
    const {
      component,
      headerComponent,
      state,
      floatingPos,
      seamGrid,
      ...rest
    } = panel;
    const clonedRest = clonePlainValue(rest);
    const cloned: Panel = {
      ...(clonedRest as Omit<Panel, 'id' | 'title' | 'type' | 'variant'> & Pick<Panel, 'id' | 'title' | 'type' | 'variant'>),
      component,
      headerComponent,
      floatingPos: floatingPos ? { ...floatingPos } : undefined,
      seamGrid: seamGrid ? clonePlainValue(seamGrid) : undefined,
      state: state ? clonePlainValue(state) : undefined,
    };
    return cloned;
  });
}

export function cloneWorkspaceSnapshot(
  snapshot: WorkspaceHistorySnapshot,
): WorkspaceHistorySnapshot {
  return {
    panels: clonePanels(snapshot.panels),
    containerLayouts: clonePlainValue(snapshot.containerLayouts) || {},
  };
}

function serializeCanonical(
  value: unknown,
  seen: WeakSet<object>,
  ignoreZIndex: boolean,
): string {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'string') return JSON.stringify(value);
  if (t === 'number' || t === 'boolean') return String(value);
  if (t === 'undefined') return 'undefined';
  if (t === 'function') return '"[fn]"';
  if (t !== 'object') return String(value);

  const obj = value as object;
  if ('$$typeof' in (value as Record<string, unknown>)) {
    return '"[react-el]"';
  }
  if (seen.has(obj)) return '"[circular]"';
  seen.add(obj);

  if (Array.isArray(value)) {
    let out = '[';
    for (let i = 0; i < value.length; i++) {
      if (i > 0) out += ',';
      out += serializeCanonical(value[i], seen, false);
    }
    out += ']';
    seen.delete(obj);
    return out;
  }

  if (!isPlainObject(value)) {
    seen.delete(obj);
    return '"[obj]"';
  }

  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  let out = '{';
  let wrote = false;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (ignoreZIndex && k === 'zIndex') continue;
    const v = record[k];
    if (v === undefined || typeof v === 'function') continue;
    if (wrote) out += ',';
    wrote = true;
    const childIgnoreZ = k === 'floatingPos';
    out += `${JSON.stringify(k)}:${serializeCanonical(v, seen, childIgnoreZ)}`;
  }
  out += '}';
  seen.delete(obj);
  return out;
}

/**
 * Produces a canonical structural signature of panels + containerLayouts while
 * ignoring transient `floatingPos.zIndex` so window focus clicks do not pollute undo.
 */
export function computeStructuralSignature(
  snapshot: WorkspaceHistorySnapshot,
): string {
  const seen = new WeakSet<object>();
  const panelsSig = serializeCanonical(snapshot.panels, seen, false);
  const layoutsSig = serializeCanonical(snapshot.containerLayouts, seen, false);
  return `${panelsSig}|${layoutsSig}`;
}

let txSequence = 0;
function nextTxId(prefix: string): string {
  txSequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${txSequence}`;
}

/**
 * WorkspaceHistoryAdapter (Toolkit Extended — Zero-Cost Opt-Out)
 *
 * Bridges workspace layout snapshots (`panels` + `containerLayouts`) and
 * opt-in in-panel body customization transactions onto `TransactionHistoryStore`.
 */
export class WorkspaceHistoryAdapter {
  public readonly enabled: boolean;
  private readonly store: TransactionHistoryStore | null;
  private applySnapshotFn?: (snapshot: WorkspaceHistorySnapshot) => void;
  private captureSnapshotFn?: () => WorkspaceHistorySnapshot;

  private applying = false;
  private baseline: WorkspaceHistorySnapshot | null = null;
  private baselineSignature: string | null = null;
  private activeGesture: {
    description: string;
    snapshot: WorkspaceHistorySnapshot;
    signature: string;
  } | null = null;

  constructor(options: WorkspaceHistoryAdapterOptions = {}) {
    this.enabled = options.enabled !== false;
    this.store = this.enabled
      ? options.store ?? new TransactionHistoryStore(options.maxDepth ?? 100)
      : null;
    this.applySnapshotFn = options.applySnapshot;
    this.captureSnapshotFn = options.captureSnapshot;
  }

  public setCallbacks(callbacks: {
    applySnapshot?: (snapshot: WorkspaceHistorySnapshot) => void;
    captureSnapshot?: () => WorkspaceHistorySnapshot;
  }): void {
    if (!this.enabled) return;
    if (callbacks.applySnapshot !== undefined) {
      this.applySnapshotFn = callbacks.applySnapshot;
    }
    if (callbacks.captureSnapshot !== undefined) {
      this.captureSnapshotFn = callbacks.captureSnapshot;
    }
  }

  public isApplyingHistory(): boolean {
    return this.applying;
  }

  public isGestureActive(): boolean {
    return this.activeGesture !== null;
  }

  public getStore(): TransactionHistoryStore | null {
    return this.store;
  }

  public runWithSuppression<R>(fn: () => R): R {
    const prev = this.applying;
    this.applying = true;
    try {
      return fn();
    } finally {
      this.applying = prev;
    }
  }

  /**
   * Initializes or replaces the tracked baseline without pushing an undo entry.
   */
  public seedBaseline(snapshot: WorkspaceHistorySnapshot): void {
    if (!this.enabled) return;
    this.baseline = cloneWorkspaceSnapshot(snapshot);
    this.baselineSignature = computeStructuralSignature(this.baseline);
  }

  /**
   * Synchronizes the latest workspace snapshot. If structurally unchanged (e.g. only
   * focus zIndex shifted), refreshes the baseline silently without creating an entry.
   */
  public syncState(
    nextSnapshot: WorkspaceHistorySnapshot,
    description: string = 'Update Workspace Layout',
  ): boolean {
    if (!this.enabled || !this.store || this.applying) return false;

    if (!this.baseline || this.baselineSignature === null) {
      this.seedBaseline(nextSnapshot);
      return false;
    }

    if (this.activeGesture) {
      // Defer pushing until commitGesture(), keeping live baseline up to date
      const nextCloned = cloneWorkspaceSnapshot(nextSnapshot);
      this.baseline = nextCloned;
      this.baselineSignature = computeStructuralSignature(nextCloned);
      return false;
    }

    const nextSig = computeStructuralSignature(nextSnapshot);
    if (nextSig === this.baselineSignature) {
      // Refresh non-structural metadata such as floatingPos.zIndex
      this.baseline = cloneWorkspaceSnapshot(nextSnapshot);
      return false;
    }

    const prevCloned = this.baseline;
    const nextCloned = cloneWorkspaceSnapshot(nextSnapshot);
    this.pushSnapshotTransaction(description, prevCloned, nextCloned);
    this.baseline = nextCloned;
    this.baselineSignature = nextSig;
    return true;
  }

  /**
   * Begins a coalesced drag/resize gesture. Subsequent intermediate transitions
   * collapse into a single transaction when `commitGesture()` runs.
   */
  public beginGesture(
    description: string,
    explicitBaseline?: WorkspaceHistorySnapshot,
  ): void {
    if (!this.enabled) return;
    if (this.activeGesture) return;

    const source =
      explicitBaseline ??
      this.baseline ??
      this.captureSnapshotFn?.() ??
      null;
    if (!source) return;

    const cloned = cloneWorkspaceSnapshot(source);
    const sig = computeStructuralSignature(cloned);
    this.activeGesture = {
      description,
      snapshot: cloned,
      signature: sig,
    };
    if (!this.baseline) {
      this.baseline = cloned;
      this.baselineSignature = sig;
    }
  }

  /**
   * Ends an active gesture and pushes ONE coalesced transaction if state changed.
   */
  public commitGesture(nextSnapshot?: WorkspaceHistorySnapshot): boolean {
    if (!this.enabled || !this.store) return false;
    const gesture = this.activeGesture;
    this.activeGesture = null;

    const target = nextSnapshot ?? this.captureSnapshotFn?.() ?? this.baseline;
    if (!gesture || !target) return false;

    const nextSig = computeStructuralSignature(target);
    const nextCloned = cloneWorkspaceSnapshot(target);
    this.baseline = nextCloned;
    this.baselineSignature = nextSig;

    if (nextSig === gesture.signature) {
      return false;
    }

    this.pushSnapshotTransaction(gesture.description, gesture.snapshot, nextCloned);
    return true;
  }

  public cancelGesture(): void {
    this.activeGesture = null;
  }

  /**
   * Explicitly records a before -> after structural layout transition.
   */
  public recordTransition(
    description: string,
    beforeSnapshot: WorkspaceHistorySnapshot,
    afterSnapshot: WorkspaceHistorySnapshot,
  ): boolean {
    if (!this.enabled || !this.store || this.applying) return false;

    const beforeSig = computeStructuralSignature(beforeSnapshot);
    const afterSig = computeStructuralSignature(afterSnapshot);
    if (beforeSig === afterSig) return false;

    const prevCloned = cloneWorkspaceSnapshot(beforeSnapshot);
    const nextCloned = cloneWorkspaceSnapshot(afterSnapshot);
    this.pushSnapshotTransaction(description, prevCloned, nextCloned);
    this.baseline = nextCloned;
    this.baselineSignature = afterSig;
    return true;
  }

  /**
   * Records an in-panel body customization change (tool reorder, slider edit, config toggle)
   * onto the unified workspace undo/redo stack.
   */
  public recordBodyChange<T>(payload: BodyChangePayload<T>): void {
    if (!this.enabled || !this.store || this.applying) return;

    const beforeCloned = clonePlainValue(payload.before);
    const afterCloned = clonePlainValue(payload.after);
    const apply = payload.apply;

    this.store.push({
      id: nextTxId('body'),
      panelId: payload.panelId,
      description: payload.description,
      timestamp: Date.now(),
      undo: () => {
        this.runWithSuppression(() => apply(clonePlainValue(beforeCloned)));
      },
      redo: () => {
        this.runWithSuppression(() => apply(clonePlainValue(afterCloned)));
      },
    });
  }

  public undo(): HistoryTransaction | undefined {
    if (!this.enabled || !this.store) return undefined;
    return this.store.undo();
  }

  public redo(): HistoryTransaction | undefined {
    if (!this.enabled || !this.store) return undefined;
    return this.store.redo();
  }

  public canUndo(): boolean {
    return this.enabled && Boolean(this.store?.canUndo());
  }

  public canRedo(): boolean {
    return this.enabled && Boolean(this.store?.canRedo());
  }

  public getUndoStack(): readonly HistoryTransaction[] {
    return this.store ? this.store.getUndoStack() : [];
  }

  public getRedoStack(): readonly HistoryTransaction[] {
    return this.store ? this.store.getRedoStack() : [];
  }

  public clear(): void {
    this.activeGesture = null;
    this.store?.clear();
  }

  public subscribe(listener: () => void): () => void {
    if (!this.enabled || !this.store) return () => {};
    return this.store.subscribe(listener);
  }

  private pushSnapshotTransaction(
    description: string,
    prevSnapshot: WorkspaceHistorySnapshot,
    nextSnapshot: WorkspaceHistorySnapshot,
  ): void {
    if (!this.store) return;
    const nextSig = computeStructuralSignature(nextSnapshot);
    const prevSig = computeStructuralSignature(prevSnapshot);

    this.store.push({
      id: nextTxId('layout'),
      description,
      timestamp: Date.now(),
      undo: () => {
        const restored = cloneWorkspaceSnapshot(prevSnapshot);
        this.runWithSuppression(() => {
          this.baseline = restored;
          this.baselineSignature = prevSig;
          this.applySnapshotFn?.(restored);
        });
      },
      redo: () => {
        const restored = cloneWorkspaceSnapshot(nextSnapshot);
        this.runWithSuppression(() => {
          this.baseline = restored;
          this.baselineSignature = nextSig;
          this.applySnapshotFn?.(restored);
        });
      },
    });
  }
}
