/**
 * ActiveScopeStore / ActiveContextStore (Toolkit Extended)
 * 
 * Separates keyboard input focus (`focusedPanelId`) from active document/target scope (`activeContextId`).
 * Implements the entity-agnostic 6-rule Active Scope Model:
 * 1. Only user-initiated selections write; programmatic/undo/paste selections do not.
 * 2. Empty, mixed-kind, or kindless selections are no-ops (deselecting never clears context).
 * 3. Every state transition is logged in dev mode with its origin source.
 * 4. Prefer active target reference (kind derived from active target/scope) over static kind.
 * 5. Stale target references are lazily recovered on get().
 * 6. Last write wins (no complex priority tables or timestamp races).
 */

export type ContextKind = string;
export type WriteSource = 'target' | 'viewport' | 'selection' | 'workspace-default' | 'manual';

export interface ActiveContext {
  /** Target scope category or entity kind (e.g. 'canvas', 'terminal', 'document', 'metric') */
  kind: ContextKind;
  /** Active entity / target identifier */
  targetId?: string;
  /** Active scope, container, or document identifier */
  scopeId?: string;
  /** Specific entity or data type classification */
  entityType?: string;
  /** Backwards compatibility alias for targetId */
  viewportId?: string;
  /** Backwards compatibility alias for scopeId */
  documentId?: string;
  /** Origin source of the write */
  source: WriteSource;
  /** Optional arbitrary target payload or descriptor */
  payload?: any;
}

export interface WorkspaceScopeAdapter {
  getActiveTarget?(id: string): { id: string; kind: ContextKind; scopeId?: string; entityType?: string; documentId?: string } | undefined;
  findTargetFor?(item: any): { id: string; kind: ContextKind; scopeId?: string; entityType?: string; documentId?: string } | undefined;
  anyActiveTarget?(): { id: string; kind: ContextKind; scopeId?: string; entityType?: string; documentId?: string } | undefined;
  defaultContext?: ContextKind;

  // Backwards compatibility methods
  getViewport?(id: string): { id: string; kind: ContextKind; scopeId?: string; documentId?: string } | undefined;
  findViewportFor?(item: any): { id: string; kind: ContextKind; scopeId?: string; documentId?: string } | undefined;
  anyOpenViewport?(): { id: string; kind: ContextKind; scopeId?: string; documentId?: string } | undefined;
}

export type WorkspaceContextAdapter = WorkspaceScopeAdapter;

export class ActiveScopeStore {
  private current?: ActiveContext;
  private workspace?: WorkspaceScopeAdapter;
  private listeners = new Set<(ctx?: ActiveContext) => void>();

  constructor(workspace?: WorkspaceScopeAdapter) {
    this.workspace = workspace;
  }

  setWorkspace(workspace: WorkspaceScopeAdapter): void {
    this.workspace = workspace;
  }

  get(): ActiveContext | undefined {
    const c = this.current;
    if (!c) return this.workspaceDefault();

    if (c.source === 'viewport' && c.viewportId && this.workspace?.getViewport) {
      const vp = this.workspace.getViewport(c.viewportId);
      if (!vp) {
        return this.recover(); // Stale viewport closed; lazy recovery
      }
      return { ...c, kind: vp.kind }; // Derive kind, never drifts
    }

    if (c.source === 'target' && c.targetId && this.workspace?.getActiveTarget) {
      const target = this.workspace.getActiveTarget(c.targetId);
      if (!target) {
        return this.recover(); // Stale target closed; lazy recovery
      }
      return { ...c, kind: target.kind }; // Derive kind, never drifts
    }

    return c;
  }

  private write(next: ActiveContext): void {
    if ((import.meta as any).env?.DEV) {
      console.debug(`[ctx] ${this.current?.kind ?? 'none'} → ${next.kind} (${next.source})`);
    }
    this.current = next;
    this.notify();
  }

  /**
   * Called when an active target (editor, canvas, terminal, tab, or tool) receives pointerdown or focus.
   * Entity-agnostic entry point.
   */
  fromActiveTarget(
    target: {
      id: string;
      kind?: ContextKind;
      entityType?: string;
      scopeId?: string;
      documentId?: string;
      payload?: any;
    },
    source: WriteSource = 'target'
  ): void {
    const kind = target.kind || target.entityType || 'default';
    const scope = target.scopeId || target.documentId;
    this.write({
      kind,
      targetId: target.id,
      viewportId: target.id,
      scopeId: scope,
      documentId: scope,
      entityType: target.entityType || kind,
      source,
      payload: target.payload,
    });
  }

  /**
   * Backwards-compatible alias for fromActiveTarget().
   * Called when a viewport receives pointerdown or focus.
   */
  fromViewport(vp: { id: string; kind: ContextKind; documentId?: string }): void {
    this.fromActiveTarget(
      {
        id: vp.id,
        kind: vp.kind,
        documentId: vp.documentId,
        scopeId: vp.documentId,
      },
      'viewport'
    );
  }

  /**
   * Called when selection changes in a navigator, inspector, or sidebar list.
   * Rule 1: Only user selections write.
   * Rule 2: Empty/mixed/kindless selections are no-ops.
   */
  fromSelection(
    items: Array<{ kind?: ContextKind; entityType?: string; scopeId?: string; documentId?: string }>,
    origin: 'user' | 'programmatic' = 'user'
  ): void {
    if (origin !== 'user' || !items || items.length === 0) return;

    const kinds = Array.from(new Set(items.map((i) => i.kind || i.entityType).filter(Boolean))) as ContextKind[];
    if (kinds.length !== 1) {
      // Empty, mixed-kind, or kindless selection is a no-op
      return;
    }

    const kind = kinds[0];
    const targetFinder = this.workspace?.findTargetFor ?? this.workspace?.findViewportFor;
    const target = targetFinder ? targetFinder.call(this.workspace, items[0]) : undefined;
    const targetId = target?.id;
    const scopeId = items[0].scopeId || items[0].documentId || target?.documentId;

    this.write({
      kind,
      targetId,
      viewportId: targetId,
      scopeId,
      documentId: scopeId,
      source: 'selection',
    });
  }

  /**
   * Explicit manual write (e.g. workspace switcher, template init).
   */
  setContext(kind: ContextKind, documentId?: string, extra?: { targetId?: string; scopeId?: string; entityType?: string }): void {
    const scopeId = extra?.scopeId || documentId;
    this.write({
      kind,
      targetId: extra?.targetId,
      viewportId: extra?.targetId,
      scopeId,
      documentId: scopeId,
      entityType: extra?.entityType || kind,
      source: 'manual',
    });
  }

  /**
   * Rule 5: Lazy recovery when current target is closed or missing.
   */
  private recover(): ActiveContext | undefined {
    const recoveryFinder = this.workspace?.anyActiveTarget ?? this.workspace?.anyOpenViewport;
    const target = recoveryFinder ? recoveryFinder.call(this.workspace) : undefined;
    this.current = target
      ? {
          kind: target.kind,
          targetId: target.id,
          viewportId: target.id,
          scopeId: target.scopeId || target.documentId,
          documentId: target.documentId || target.scopeId,
          source: 'target',
        }
      : undefined;
    const resolved = this.current ?? this.workspaceDefault();
    this.notify();
    return resolved;
  }

  private workspaceDefault(): ActiveContext | undefined {
    const defaultKind = this.workspace?.defaultContext;
    return defaultKind ? { kind: defaultKind, source: 'workspace-default' } : undefined;
  }

  subscribe(listener: (ctx?: ActiveContext) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    const snapshot = this.current;
    this.listeners.forEach((fn) => fn(snapshot));
  }

  reset(): void {
    this.current = undefined;
    this.notify();
  }
}

/** Backwards-compatibility alias for ActiveScopeStore */
export const ActiveContextStore = ActiveScopeStore;
export type ActiveContextStore = ActiveScopeStore;

/**
 * Singleton instances of ActiveScopeStore for Toolkit Extended.
 */
export const globalActiveScopeStore = new ActiveScopeStore();
export const globalActiveContextStore = globalActiveScopeStore;

