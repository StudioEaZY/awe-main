import {
  Panel,
  WorkspaceController,
  getGlobalPopoutChannel,
  getPopoutParams,
  globalPlatformRegistry,
  isProtectedAppFramePanel,
} from '@awe/core';
import type { MountAweWorkspaceOptions, MountedAweWorkspace } from './mountWorkspace';

export const POPOUT_APP_ROOT_ID = 'popout-app-root';

export interface PopoutHostOptions {
  readonly controller?: WorkspaceController;
  readonly theme?: 'light' | 'dark';
  readonly mountWorkspace: (rootEl: HTMLElement, options: MountAweWorkspaceOptions) => MountedAweWorkspace;
  readonly workspaceOptions?: MountAweWorkspaceOptions;
}

/**
 * Full-Fidelity Light-DOM Popout Window Host.
 * Boots a complete `mountAweWorkspace` inside detached OS/browser windows so popout
 * panels retain 100% SeamGrid docking, tab stacking/peeling, floating windows,
 * inward docking, undo/redo, and bidirectional RETURN_PANEL synchronization.
 */
export class PopoutHostController {
  public readonly el: HTMLElement;
  private readonly panelId: string;
  private readonly primaryPanel: Panel;
  private readonly abort = new AbortController();
  private readonly channel = getGlobalPopoutChannel();
  private readonly mounted: MountedAweWorkspace;
  private unsubChannel: (() => void) | null = null;
  private unsubController: (() => void) | null = null;

  constructor(options: PopoutHostOptions) {
    const params = getPopoutParams();
    this.panelId = params.panelId;

    let savedPanel: Partial<Panel> | null = null;
    let savedChildren: Panel[] = [];
    try {
      const raw = window.localStorage?.getItem(`awe_popout_panel_${params.panelId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        savedPanel = parsed.panel ?? parsed;
        if (Array.isArray(parsed.children)) {
          savedChildren = parsed.children;
        }
      }
    } catch {}

    const resolvedTheme = options.theme ?? params.theme ?? 'dark';
    const rootVariant = savedPanel?.variant ?? params.variant ?? 'standard';
    const rootDocked: Panel = {
      ...(savedPanel as Panel | undefined),
      id: params.panelId,
      type: savedPanel?.type ?? params.panelType,
      title: savedPanel?.title ?? params.title,
      parentId: POPOUT_APP_ROOT_ID,
      zone: 'center',
      variant: rootVariant,
      headerVariant: savedPanel?.headerVariant ?? params.headerVariant,
      floatingPos: undefined,
      state: savedPanel?.state ?? {},
    };
    this.primaryPanel = rootDocked;

    const appFrame: Panel = {
      id: POPOUT_APP_ROOT_ID,
      title: rootDocked.title,
      type: 'app-frame',
      zone: 'center',
      variant: 'app-frame',
    };

    const initialPanels: Panel[] = [appFrame, rootDocked, ...savedChildren];

    this.el = document.createElement('div');
    this.el.className = 'awe-popout-host';
    this.el.style.width = '100%';
    this.el.style.height = '100%';

    const wsOpts = options.workspaceOptions;
    this.mounted = options.mountWorkspace(this.el, {
      ...wsOpts,
      controller: options.controller,
      persistence: null,
      systemLayouts: undefined,
      initialPanels,
      theme: resolvedTheme,
      appTitle: rootDocked.title,
      windowChrome: 'none',
      appFrameHasSubheader: false,
      autoHandlePopout: false,
    });

    this.unsubController = this.mounted.controller.subscribe((st) => {
      const remaining = st.panels.filter((p) => !isProtectedAppFramePanel(p));
      if (remaining.length === 0) {
        this.closeWindow();
      }
    });

    this.unsubChannel = this.channel.subscribe((ev) => {
      if (
        (ev.type === 'CLOSE_POPOUT' || ev.type === 'POPOUT_RESTORE_ACK') &&
        ev.panelId === this.panelId
      ) {
        this.closeHostWindow();
      } else if (ev.type === 'TRANSFER_PANEL' && ev.panel) {
        const incoming = ev.panel as Panel;
        const cur = this.mounted.controller.getState().panels;
        if (!cur.some((p) => p.id === incoming.id)) {
          this.mounted.controller.addPanel({
            ...incoming,
            zone: incoming.zone ?? 'floating',
            floatingPos: incoming.floatingPos ?? { x: 80, y: 80, width: 320, height: 260, zIndex: 620 },
          });
        }
        if (Array.isArray(ev.children)) {
          for (const child of ev.children as Panel[]) {
            if (!this.mounted.controller.getState().panels.some((p) => p.id === child.id)) {
              this.mounted.controller.addPanel(child);
            }
          }
        }
      }
    });

    window.addEventListener(
      'beforeunload',
      () => {
        if (this.mounted.controller.getState().popoutCloseBehavior === 'return') {
          const live = this.mounted.controller
            .getState()
            .panels.filter((p) => !isProtectedAppFramePanel(p));
          if (live.length > 0) {
            this.restoreToMain();
          }
        } else {
          try {
            window.localStorage?.removeItem(`awe_popout_panel_${this.panelId}`);
          } catch {}
        }
      },
      { signal: this.abort.signal }
    );
  }

  public getController(): WorkspaceController {
    return this.mounted.controller;
  }

  public setTheme(theme: 'light' | 'dark'): void {
    this.mounted.setTheme(theme);
  }

  public restoreToMain(): void {
    const livePanels = this.mounted.controller
      .getState()
      .panels.filter((p) => !isProtectedAppFramePanel(p));
    const rootMatch = livePanels.find((p) => p.id === this.panelId) ?? livePanels[0] ?? this.primaryPanel;
    const extraPanels = livePanels
      .filter((p) => p.id !== rootMatch.id)
      .map((p) =>
        p.parentId === POPOUT_APP_ROOT_ID
          ? {
              ...p,
              parentId: undefined,
              zone: 'floating' as const,
              floatingPos: p.floatingPos ?? { x: 180, y: 140, width: 360, height: 280, zIndex: 650 },
            }
          : p
      );

    const restoredRoot: Panel = {
      ...rootMatch,
      parentId: undefined,
      zone: 'floating',
      floatingPos: rootMatch.floatingPos ?? {
        x: 160,
        y: 120,
        width: window.innerWidth,
        height: window.innerHeight,
        zIndex: 650,
      },
    };

    const payload = {
      type: 'RETURN_PANEL' as const,
      panelId: restoredRoot.id,
      panelType: restoredRoot.type,
      panelTitle: restoredRoot.title,
      targetZone: 'floating' as const,
      width: window.innerWidth,
      height: window.innerHeight,
      state: restoredRoot.state,
      panel: restoredRoot,
      children: extraPanels,
    };

    this.channel.publish(payload);

    if (window.opener) {
      try {
        window.opener.postMessage(payload, '*');
      } catch {}
    }

    try {
      window.localStorage?.removeItem(`awe_popout_panel_${this.panelId}`);
    } catch {}

    setTimeout(() => this.closeHostWindow(), 120);
  }

  private closeWindow(): void {
    try {
      window.localStorage?.removeItem(`awe_popout_panel_${this.panelId}`);
    } catch {}
    this.closeHostWindow();
  }

  private closeHostWindow(): void {
    const bridge = globalPlatformRegistry.getHostBridge();
    if (bridge.closePopoutWindow) {
      void bridge.closePopoutWindow(this.panelId);
      return;
    }
    if (bridge.close) {
      bridge.close();
      return;
    }
    window.close();
  }

  public destroy(): void {
    this.abort.abort();
    this.unsubChannel?.();
    this.unsubController?.();
    this.mounted.destroy();
    this.el.remove();
  }
}
