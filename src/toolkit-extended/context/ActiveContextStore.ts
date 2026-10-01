/**
 * ActiveContextStore (Toolkit Extended)
 * 
 * Separates keyboard input focus (`focusedPanelId`) from active document/canvas context (`activeContextId`).
 * Implements the 6-rule Active Context Model:
 * 1. Only user-initiated selections write; programmatic/undo/paste selections do not.
 * 2. Empty, mixed-kind, or kindless selections are no-ops (deselecting never clears context).
 * 3. Every state transition is logged in dev mode with its origin source.
 * 4. Prefer viewport reference (kind derived from open viewport) over static kind.
 * 5. Stale viewport references are lazily recovered on get().
 * 6. Last write wins (no complex priority tables or timestamp races).
 */

export type ContextKind = string;
export type WriteSource = 'viewport' | 'selection' | 'workspace-default' | 'manual';

export interface ActiveContext {
  kind: ContextKind;
  viewportId?: string;
  documentId?: string;
  source: WriteSource;
}

export interface WorkspaceContextAdapter {
  getViewport?(id: string): { id: string; kind: ContextKind; documentId?: string } | undefined;
  findViewportFor?(item: any): { id: string; kind: ContextKind; documentId?: string } | undefined;
  anyOpenViewport?(): { id: string; kind: ContextKind; documentId?: string } | undefined;
  defaultContext?: ContextKind;
}

export class ActiveContextStore {
  private current?: ActiveContext;
  private workspace?: WorkspaceContextAdapter;
  private listeners = new Set<(ctx?: ActiveContext) => void>();

  constructor(workspace?: WorkspaceContextAdapter) {
    this.workspace = workspace;
  }

  setWorkspace(workspace: WorkspaceContextAdapter): void {
    this.workspace = workspace;
  }

  get(): ActiveContext | undefined {
    const c = this.current;
    if (c?.viewportId && this.workspace?.getViewport) {
      const vp = this.workspace.getViewport(c.viewportId);
      if (!vp) {
        return this.recover(); // Stale viewport closed; lazy recovery
      }
      return { ...c, kind: vp.kind }; // Derive kind, never drifts
    }
    return c ?? this.workspaceDefault();
  }

  private write(next: ActiveContext): void {
    if ((import.meta as any).env?.DEV) {
      console.debug(`[ctx] ${this.current?.kind ?? 'none'} → ${next.kind} (${next.source})`);
    }
    this.current = next;
    this.notify();
  }

  /**
   * Called when a viewport receives pointerdown or focus.
   */
  fromViewport(vp: { id: string; kind: ContextKind; documentId?: string }): void {
    this.write({
      kind: vp.kind,
      viewportId: vp.id,
      documentId: vp.documentId,
      source: 'viewport',
    });
  }

  /**
   * Called when selection changes in a sidebar like Layers or Outliner.
   * Rule 1: Only user selections write.
   * Rule 2: Empty/mixed/kindless selections are no-ops.
   */
  fromSelection(
    items: Array<{ kind?: ContextKind; documentId?: string }>,
    origin: 'user' | 'programmatic' = 'user'
  ): void {
    if (origin !== 'user' || !items || items.length === 0) return;

    const kinds = Array.from(new Set(items.map((i) => i.kind).filter(Boolean))) as ContextKind[];
    if (kinds.length !== 1) {
      // Empty, mixed-kind, or kindless selection is a no-op
      return;
    }

    const kind = kinds[0];
    const vp = this.workspace?.findViewportFor ? this.workspace.findViewportFor(items[0]) : undefined;

    this.write(
      vp
        ? { kind, viewportId: vp.id, documentId: vp.documentId, source: 'selection' }
        : { kind, documentId: items[0].documentId, source: 'selection' }
    );
  }

  /**
   * Explicit manual write (e.g. workspace switcher, template init).
   */
  setContext(kind: ContextKind, documentId?: string): void {
    this.write({
      kind,
      documentId,
      source: 'manual',
    });
  }

  /**
   * Rule 5: Lazy recovery when current viewport is closed or missing.
   */
  private recover(): ActiveContext | undefined {
    const vp = this.workspace?.anyOpenViewport ? this.workspace.anyOpenViewport() : undefined;
    this.current = vp
      ? { kind: vp.kind, viewportId: vp.id, source: 'viewport' }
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

/**
 * Singleton instance of ActiveContextStore for Toolkit Extended.
 */
export const globalActiveContextStore = new ActiveContextStore();
