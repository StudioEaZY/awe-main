import {
  InMemoryPopoutHandler,
  Panel,
  WorkspaceController,
  WorkspaceControllerState,
  sanitizeWindowLabel,
} from '@awe/core';
import { DropZoneOverlayView } from './DropZoneOverlayView';
import type { SeamGridView } from './SeamGridView';

export interface DragWindowTarget {
  readonly rootId: string;
  readonly win: Window;
  readonly doc: Document;
  containsScreenPoint(screenX: number, screenY: number): boolean;
  toLocalPoint(screenX: number, screenY: number): { readonly x: number; readonly y: number };
}

interface OpenPopoutEntry {
  readonly popoutRootId: string;
  readonly win: Window;
  readonly doc: Document;
  readonly rootEl: HTMLElement;
  readonly overlay: DropZoneOverlayView;
  readonly offset: { x: number; y: number };
  readonly headObserver: MutationObserver;
  readonly abort: AbortController;
}

/**
 * Dockview-style Same-Origin Live DOM Popout Manager for browsers.
 * Shares ONE WorkspaceController & PanelBodyPool in memory: moves live SeamGrid &
 * PanelContainerView DOM subtrees directly into a chromeless `popoutWin.document.body`
 * (zero duplicate AppFrame, zero menu bar, zero Dock Back button, zero unmount).
 */
export class SameOriginPopoutManager implements InMemoryPopoutHandler {
  private readonly controller: WorkspaceController;
  private readonly getTheme: () => 'light' | 'dark';
  private readonly sourceEl: HTMLElement;
  private readonly entries = new Map<string, OpenPopoutEntry>();

  constructor(options: {
    readonly controller: WorkspaceController;
    readonly sourceEl: HTMLElement;
    readonly getTheme: () => 'light' | 'dark';
  }) {
    this.controller = options.controller;
    this.sourceEl = options.sourceEl;
    this.getTheme = options.getTheme;
  }

  public openPopout(
    panel: Panel,
    opts?: {
      readonly width?: number;
      readonly height?: number;
      readonly x?: number;
      readonly y?: number;
      readonly popoutRootId?: string;
    }
  ): boolean {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;

    const popoutRootId = opts?.popoutRootId ?? `awe-popout-${sanitizeWindowLabel(panel.id)}`;
    const existing = this.entries.get(popoutRootId);
    if (existing && !existing.win.closed) {
      existing.win.focus();
      return true;
    }
    if (existing) {
      this.cleanupEntry(popoutRootId, false);
    }

    const label = sanitizeWindowLabel(popoutRootId);
    const w = Math.max(220, Math.round(opts?.width ?? panel.floatingPos?.width ?? 640));
    const h = Math.max(160, Math.round(opts?.height ?? panel.floatingPos?.height ?? 480));
    const left = typeof opts?.x === 'number' ? `,left=${Math.round(opts.x)}` : '';
    const top = typeof opts?.y === 'number' ? `,top=${Math.round(opts.y)}` : '';

    const win = window.open(
      '',
      label,
      `width=${w},height=${h}${left}${top},menubar=no,status=no,toolbar=no,location=no`
    );
    if (!win) return false;

    const popDoc = win.document;
    popDoc.title = panel.title;
    popDoc.documentElement.style.height = '100%';
    popDoc.documentElement.style.margin = '0';
    popDoc.body.style.height = '100%';
    popDoc.body.style.margin = '0';
    popDoc.body.style.overflow = 'hidden';

    this.syncHeadAndTokens(popDoc);

    const headObserver = new MutationObserver(() => {
      if (!win.closed) this.syncHeadAndTokens(popDoc);
    });
    headObserver.observe(document.head, { childList: true, subtree: true, characterData: true });

    const rootEl = popDoc.createElement('div');
    rootEl.className = 'awe-root awe-popout-live-root';
    rootEl.dataset.aweTheme = this.getTheme();
    rootEl.style.width = '100%';
    rootEl.style.height = '100%';

    const overlay = new DropZoneOverlayView({ doc: popDoc });
    rootEl.appendChild(overlay.el);
    popDoc.body.replaceChildren(rootEl);

    const offset = {
      x: (win.screenX ?? 0) + Math.round(Math.max(0, (win.outerWidth ?? w) - (win.innerWidth || w)) / 2),
      y: (win.screenY ?? 0) + Math.max(0, (win.outerHeight ?? h) - (win.innerHeight || h) - 8),
    };

    const abort = new AbortController();
    win.addEventListener(
      'pointermove',
      (ev: PointerEvent) => {
        if (ev.view === win) {
          offset.x = ev.screenX - ev.clientX;
          offset.y = ev.screenY - ev.clientY;
        }
      },
      { passive: true, signal: abort.signal }
    );

    win.addEventListener(
      'beforeunload',
      () => {
        this.cleanupEntry(popoutRootId, false);
        this.controller.handlePopoutWindowClosed(popoutRootId);
      },
      { signal: abort.signal }
    );

    this.entries.set(popoutRootId, {
      popoutRootId,
      win,
      doc: popDoc,
      rootEl,
      overlay,
      offset,
      headObserver,
      abort,
    });

    return true;
  }

  public syncPopoutGrid(
    popoutRootId: string,
    title: string,
    gridView: SeamGridView,
    state: WorkspaceControllerState
  ): boolean {
    const entry = this.entries.get(popoutRootId);
    if (!entry || entry.win.closed) {
      if (entry) this.cleanupEntry(popoutRootId, false);
      return false;
    }

    entry.rootEl.dataset.aweTheme = this.getTheme();
    entry.doc.title = title;
    this.copyCssCustomProperties(entry.doc);

    if (gridView.el.parentElement !== entry.rootEl) {
      entry.rootEl.insertBefore(gridView.el, entry.overlay.el);
    }
    if (entry.overlay.el.parentElement !== entry.rootEl) {
      entry.rootEl.appendChild(entry.overlay.el);
    }
    entry.overlay.render(state, popoutRootId);
    return true;
  }

  public getWindowTargets(): DragWindowTarget[] {
    const out: DragWindowTarget[] = [];
    for (const entry of this.entries.values()) {
      if (entry.win.closed) continue;
      out.push({
        rootId: entry.popoutRootId,
        win: entry.win,
        doc: entry.doc,
        containsScreenPoint: (sx: number, sy: number) => {
          const lx = sx - entry.offset.x;
          const ly = sy - entry.offset.y;
          return (
            lx >= 0 &&
            lx <= entry.win.innerWidth &&
            ly >= 0 &&
            ly <= entry.win.innerHeight
          );
        },
        toLocalPoint: (sx: number, sy: number) => ({
          x: sx - entry.offset.x,
          y: sy - entry.offset.y,
        }),
      });
    }
    return out;
  }

  public closePopout(popoutRootId: string): void {
    this.cleanupEntry(popoutRootId, true);
  }

  public pruneClosed(activePopoutIds: ReadonlySet<string>): void {
    for (const id of Array.from(this.entries.keys())) {
      if (!activePopoutIds.has(id)) {
        this.cleanupEntry(id, true);
      }
    }
  }

  public destroy(): void {
    for (const id of Array.from(this.entries.keys())) {
      this.cleanupEntry(id, true);
    }
  }

  private cleanupEntry(popoutRootId: string, closeWin: boolean): void {
    const entry = this.entries.get(popoutRootId);
    if (!entry) return;
    this.entries.delete(popoutRootId);
    entry.abort.abort();
    entry.headObserver.disconnect();
    entry.overlay.destroy();
    if (closeWin && !entry.win.closed) {
      try {
        entry.win.close();
      } catch {}
    }
  }

  private syncHeadAndTokens(popDoc: Document): void {
    const existingKeys = new Set<string>();
    popDoc.head.querySelectorAll('[data-awe-cloned-style="true"]').forEach((n) => {
      existingKeys.add(n.getAttribute('data-awe-style-key') || '');
    });

    let seq = 0;
    document.head.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
      const key =
        node.tagName === 'LINK'
          ? `link:${(node as HTMLLinkElement).href}`
          : `style:${seq++}:${(node.textContent || '').length}`;
      if (existingKeys.has(key)) return;
      const clone = popDoc.importNode(node, true) as HTMLElement;
      clone.dataset.aweClonedStyle = 'true';
      clone.dataset.aweStyleKey = key;
      popDoc.head.appendChild(clone);
    });

    this.copyCssCustomProperties(popDoc);
  }

  private copyCssCustomProperties(popDoc: Document): void {
    // Copy inline CSS vars (e.g. Praxis tokens mapped on container) & documentElement theme class/attrs
    const targetDocStyle = popDoc.documentElement.style;
    for (const el of [document.documentElement, this.sourceEl]) {
      const st = el.style;
      for (let i = 0; i < st.length; i++) {
        const prop = st[i];
        if (prop.startsWith('--')) {
          targetDocStyle.setProperty(prop, st.getPropertyValue(prop));
        }
      }
    }
    if (document.documentElement.classList.contains('dark')) {
      popDoc.documentElement.classList.add('dark');
    } else {
      popDoc.documentElement.classList.remove('dark');
    }
  }
}
