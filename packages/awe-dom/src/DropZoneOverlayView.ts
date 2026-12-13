import { SeamZone, WorkspaceControllerState } from '@awe/core';

/**
 * Pure Light-DOM Drop Zone & Tab Stack Overlay (Z-Index Tier 800: Drag HUD).
 */
export class DropZoneOverlayView {
  public readonly el: HTMLElement;
  private readonly doc: Document;

  constructor(options?: { readonly doc?: Document }) {
    this.doc = options?.doc ?? document;
    this.el = this.doc.createElement('div');
    this.el.className = 'awe-drop-overlay';
    this.el.style.display = 'none';
  }

  public render(state: WorkspaceControllerState, expectedRootId?: string | null): void {
    this.el.replaceChildren();
    if (
      !state.draggedPanel ||
      (expectedRootId !== undefined &&
        state.activeDragRootId !== null &&
        state.activeDragRootId !== expectedRootId)
    ) {
      this.el.style.display = 'none';
      return;
    }

    this.el.style.display = 'block';

    // Tab stack highlight over hovered panel header (scoped to this window's document)
    if (state.hoveredTabTargetPanelId) {
      const targetEl = this.doc.querySelector<HTMLElement>(
        `[data-panel-id="${CSS.escape(state.hoveredTabTargetPanelId)}"]`
      );
      if (targetEl) {
        const r = targetEl.getBoundingClientRect();
        const ring = this.doc.createElement('div');
        ring.className = 'awe-tab-drop-ring';
        ring.style.left = `${r.left + 4}px`;
        ring.style.top = `${r.top + 4}px`;
        ring.style.width = `${Math.max(40, r.width - 8)}px`;
        ring.style.height = '28px';
        ring.textContent = `Stack into Tab`;
        this.el.appendChild(ring);
        return;
      }
    }

    // Active SeamZone ghost preview
    if (state.activeSeamZone) {
      const ghost = this.createRectEl('awe-drop-ghost', state.activeSeamZone.ghostRect);
      this.el.appendChild(ghost);
    }

    // Available SeamZone bands
    for (const z of state.computedSeamZones) {
      if (z.flagged) continue;
      const isActive = state.activeSeamZone?.key === z.key;
      const pill = this.createRectEl('awe-drop-zone-pill', z.rect);
      pill.dataset.active = isActive ? 'true' : 'false';
      this.el.appendChild(pill);
    }
  }

  private createRectEl(className: string, rect: SeamZone['rect']): HTMLElement {
    const el = this.doc.createElement('div');
    el.className = className;
    el.style.left = `${rect.x}px`;
    el.style.top = `${rect.y}px`;
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
    return el;
  }

  public destroy(): void {
    this.el.remove();
  }
}
