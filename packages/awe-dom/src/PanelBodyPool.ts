import {
  AweContentRenderer,
  AweRendererFactory,
  Panel,
  PanelMountContext,
  WorkspaceController,
  globalPanelRegistry,
} from '@awe/core';

export interface PanelBodyEntry {
  readonly viewKey: string;
  readonly el: HTMLElement;
  renderer: AweContentRenderer | null;
  mounted: boolean;
  lastCtx: PanelMountContext | null;
}

export type RendererResolver = (
  panel: Panel,
  viewType: string,
  ctx: PanelMountContext
) => AweContentRenderer | AweRendererFactory | undefined;

/**
 * Persistent Light-DOM body pool.
 * Guarantees each panel/tab gets ONE `HTMLElement` created once and reparented via `appendChild`
 * whenever docking, tabbing, or floating changes its host container (zero unmount / zero GPU context loss).
 */
export class PanelBodyPool {
  private readonly entries = new Map<string, PanelBodyEntry>();
  private readonly controller: WorkspaceController;
  private readonly resolveCustomRenderer?: RendererResolver;

  constructor(controller: WorkspaceController, resolveCustomRenderer?: RendererResolver) {
    this.controller = controller;
    this.resolveCustomRenderer = resolveCustomRenderer;
  }

  public getEntry(viewKey: string): PanelBodyEntry | undefined {
    return this.entries.get(viewKey);
  }

  public attachBody(
    hostEl: HTMLElement,
    viewKey: string,
    panel: Panel,
    viewType: string,
    ctx: PanelMountContext
  ): HTMLElement {
    let entry = this.entries.get(viewKey);

    if (!entry) {
      const el = document.createElement('div');
      el.className = 'awe-body-slot';
      el.dataset.aweViewKey = viewKey;
      el.dataset.panelType = viewType;

      entry = {
        viewKey,
        el,
        renderer: null,
        mounted: false,
        lastCtx: null,
      };
      this.entries.set(viewKey, entry);
    }

    if (entry.el.parentElement !== hostEl) {
      hostEl.appendChild(entry.el);
    }

    if (!entry.mounted) {
      const candidate =
        panel.renderer ??
        this.resolveCustomRenderer?.(panel, viewType, ctx) ??
        globalPanelRegistry.getRenderer(viewType);

      if (candidate) {
        entry.renderer = typeof candidate === 'function' ? candidate(ctx) : candidate;
        entry.renderer.mount(entry.el, ctx);
        entry.mounted = true;
      } else if (panel.customContent) {
        entry.el.textContent = panel.customContent;
        entry.mounted = true;
      }
    } else if (entry.renderer?.update) {
      entry.renderer.update(ctx);
    }

    entry.lastCtx = ctx;
    return entry.el;
  }

  public pruneUnused(activeViewKeys: ReadonlySet<string>): void {
    for (const [key, entry] of this.entries.entries()) {
      if (!activeViewKeys.has(key)) {
        try {
          entry.renderer?.unmount?.();
        } catch (err) {
          console.error(`[PanelBodyPool] Failed to unmount view "${key}":`, err);
        }
        entry.el.remove();
        this.entries.delete(key);
      }
    }
  }

  public destroy(): void {
    for (const [key, entry] of this.entries.entries()) {
      try {
        entry.renderer?.unmount?.();
      } catch (err) {
        console.error(`[PanelBodyPool] Failed to unmount view "${key}":`, err);
      }
      entry.el.remove();
    }
    this.entries.clear();
  }
}
