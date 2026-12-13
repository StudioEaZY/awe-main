import {
  AweContentRenderer,
  AweRendererFactory,
  HostWindowBridge,
  PanelMountContext,
  PlatformConfig,
  WorkspaceController,
  getHostDragRegionAttributes,
  globalPlatformRegistry,
  handleHostDragDoubleClick,
  handleHostDragPointerDown,
} from '@awe/core';
import { AWE_DOM_ICONS } from './icons';

export type WindowChromeMode = 'auto' | 'custom' | 'native' | 'embedded';

export interface AppFrameSlots {
  readonly titlebar?: AweContentRenderer | AweRendererFactory;
  readonly windowControls?: AweContentRenderer | AweRendererFactory;
  readonly menuBar?: AweContentRenderer | AweRendererFactory;
}

export interface AppFrameViewOptions {
  readonly controller: WorkspaceController;
  readonly appPanelId: string;
  readonly title?: string;
  readonly windowChrome?: WindowChromeMode;
  readonly slots?: AppFrameSlots;
  readonly onPopoutRestore?: () => void;
}

/**
 * Pure Light-DOM Root Application Shell (`app-frame`).
 * Adapts to custom frameless OS shells (Tauri / Electron / CEF), native OS decorations, or embedded web frames.
 */
export class AppFrameView {
  public readonly el: HTMLElement;
  public readonly workspaceHostEl: HTMLElement;
  private readonly titlebarEl: HTMLElement;
  private readonly menuBarEl: HTMLElement;

  private readonly controller: WorkspaceController;
  private readonly appPanelId: string;
  private titleText: string;
  private windowChrome: WindowChromeMode;
  private readonly slots?: AppFrameSlots;
  private readonly onPopoutRestore?: () => void;
  private readonly abort = new AbortController();

  private platformUnsub: (() => void) | null = null;
  private platformConfig: PlatformConfig = globalPlatformRegistry.getConfig();
  private hostBridge: HostWindowBridge = globalPlatformRegistry.getHostBridge();

  private mountedTitlebarSlot: AweContentRenderer | null = null;
  private mountedMenuBarSlot: AweContentRenderer | null = null;

  constructor(options: AppFrameViewOptions) {
    this.controller = options.controller;
    this.appPanelId = options.appPanelId;
    this.titleText = options.title || 'AWE Workspace';
    this.windowChrome = options.windowChrome ?? 'auto';
    this.slots = options.slots;
    this.onPopoutRestore = options.onPopoutRestore;

    this.el = document.createElement('div');
    this.el.className = 'awe-app-frame';
    this.el.dataset.panelId = this.appPanelId;

    this.titlebarEl = document.createElement('header');
    this.titlebarEl.className = 'awe-app-titlebar';

    this.menuBarEl = document.createElement('div');
    this.menuBarEl.className = 'awe-app-menubar';
    this.menuBarEl.style.display = 'none';

    this.workspaceHostEl = document.createElement('div');
    this.workspaceHostEl.className = 'awe-app-workspace-host';

    this.el.append(this.titlebarEl, this.menuBarEl, this.workspaceHostEl);

    this.titlebarEl.addEventListener(
      'pointerdown',
      (e) => {
        handleHostDragPointerDown(e, this.hostBridge);
      },
      { signal: this.abort.signal }
    );

    this.titlebarEl.addEventListener(
      'dblclick',
      (e) => {
        handleHostDragDoubleClick(e, this.hostBridge);
      },
      { signal: this.abort.signal }
    );

    this.platformUnsub = globalPlatformRegistry.subscribe((cfg) => {
      this.platformConfig = cfg;
      this.hostBridge = globalPlatformRegistry.getHostBridge();
      this.render();
    });

    this.render();
  }

  public setWindowChrome(mode: WindowChromeMode): void {
    if (this.windowChrome === mode) return;
    this.windowChrome = mode;
    this.render();
  }

  public setTitle(title: string): void {
    if (this.titleText === title) return;
    this.titleText = title;
    this.render();
  }

  public resolveChromeMode(): 'custom' | 'native' | 'embedded' {
    if (this.windowChrome !== 'auto') return this.windowChrome;
    const hasNativeBridgeControls = Boolean(
      this.hostBridge.hasNativeWindowControls ||
        this.hostBridge.minimize ||
        this.hostBridge.toggleMaximize ||
        this.hostBridge.close
    );
    return hasNativeBridgeControls ? 'custom' : 'embedded';
  }

  public render(): void {
    const mode = this.resolveChromeMode();
    this.el.className = `awe-app-frame awe-app-frame--${mode}`;
    this.el.dataset.windowChrome = mode;

    const appPanel = this.controller.getState().panels.find((p) => p.id === this.appPanelId);
    const ctx: PanelMountContext = {
      panelId: this.appPanelId,
      panelType: 'app-frame',
      panel: appPanel ?? {
        id: this.appPanelId,
        type: 'app-frame',
        title: this.titleText,
        zone: 'center',
        variant: 'app-frame',
      },
      isFocused: false,
      isCollapsed: false,
      orientation: 'vertical',
      zone: 'center',
      controller: this.controller,
    };

    if (mode === 'native') {
      this.titlebarEl.style.display = 'none';
    } else {
      this.titlebarEl.style.display = 'flex';
      const dragAttrs = getHostDragRegionAttributes(true, this.hostBridge);
      this.titlebarEl.removeAttribute('data-awe-drag-region');
      this.titlebarEl.removeAttribute('data-tauri-drag-region');
      this.titlebarEl.removeAttribute('data-awe-css-drag-region');
      for (const [k, v] of Object.entries(dragAttrs)) {
        if (v) this.titlebarEl.setAttribute(k, v);
      }

      if (this.slots?.titlebar) {
        if (!this.mountedTitlebarSlot) {
          this.titlebarEl.replaceChildren();
          this.mountedTitlebarSlot =
            typeof this.slots.titlebar === 'function'
              ? this.slots.titlebar(ctx)
              : this.slots.titlebar;
          this.mountedTitlebarSlot.mount(this.titlebarEl, ctx);
        } else {
          this.mountedTitlebarSlot.update?.(ctx);
        }
      } else {
        this.renderDefaultTitlebar(ctx);
      }
    }

    if (this.slots?.menuBar) {
      this.menuBarEl.style.display = 'flex';
      if (!this.mountedMenuBarSlot) {
        this.menuBarEl.replaceChildren();
        this.mountedMenuBarSlot =
          typeof this.slots.menuBar === 'function'
            ? this.slots.menuBar(ctx)
            : this.slots.menuBar;
        this.mountedMenuBarSlot.mount(this.menuBarEl, ctx);
      } else {
        this.mountedMenuBarSlot.update?.(ctx);
      }
    } else {
      this.menuBarEl.style.display = 'none';
    }
  }

  private renderDefaultTitlebar(ctx: PanelMountContext): void {
    this.titlebarEl.replaceChildren();
    const isMac = this.platformConfig.controlsPosition === 'left';

    const leftEl = document.createElement('div');
    leftEl.className = 'awe-app-titlebar-left';

    const rightEl = document.createElement('div');
    rightEl.className = 'awe-app-titlebar-right';

    const titleEl = document.createElement('span');
    titleEl.className = 'awe-app-title';
    titleEl.textContent = this.titleText;

    const controlsEl = this.createWindowControls(isMac, ctx);

    const makeRestoreBtn = () => {
      if (!this.onPopoutRestore) return null;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'awe-popout-restore-btn';
      btn.innerHTML = `${AWE_DOM_ICONS.restore}<span>Dock Back</span>`;
      btn.title = 'Dock Back to Main Window (Ctrl+Shift+R)';
      btn.onclick = () => this.onPopoutRestore?.();
      return btn;
    };

    const restoreBtn = makeRestoreBtn();

    if (isMac) {
      leftEl.appendChild(controlsEl);
      const centerEl = document.createElement('div');
      centerEl.className = 'awe-app-titlebar-center';
      centerEl.appendChild(titleEl);
      if (restoreBtn) rightEl.appendChild(restoreBtn);
      this.titlebarEl.append(leftEl, centerEl, rightEl);
    } else {
      const dot = document.createElement('span');
      dot.className = 'awe-app-dot';
      leftEl.append(dot, titleEl);
      if (restoreBtn) rightEl.appendChild(restoreBtn);
      rightEl.appendChild(controlsEl);
      this.titlebarEl.append(leftEl, rightEl);
    }
  }

  private createWindowControls(isMac: boolean, ctx: PanelMountContext): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = isMac ? 'awe-window-controls awe-window-controls--macos' : 'awe-window-controls';

    if (this.slots?.windowControls) {
      const renderer =
        typeof this.slots.windowControls === 'function'
          ? this.slots.windowControls(ctx)
          : this.slots.windowControls;
      renderer.mount(wrap, ctx);
      return wrap;
    }

    const hasBridgeActions = Boolean(
      this.hostBridge.minimize || this.hostBridge.toggleMaximize || this.hostBridge.close
    );
    if (this.resolveChromeMode() !== 'custom' && !hasBridgeActions) {
      return wrap;
    }

    const onMin = () => {
      if (this.hostBridge.minimize) {
        this.hostBridge.minimize();
      } else if ((import.meta as any).env?.DEV) {
        console.warn('[AWE AppFrame] Minimize clicked without HostWindowBridge.minimize configured.');
      }
    };

    const onMax = () => {
      if (this.hostBridge.toggleMaximize) {
        this.hostBridge.toggleMaximize();
      } else if ((import.meta as any).env?.DEV) {
        console.warn('[AWE AppFrame] Maximize clicked without HostWindowBridge.toggleMaximize configured.');
      }
    };

    const onClose = () => {
      if (this.hostBridge.close) {
        this.hostBridge.close();
      } else if ((import.meta as any).env?.DEV) {
        console.warn('[AWE AppFrame] Close clicked without HostWindowBridge.close configured.');
      }
    };

    if (isMac) {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'awe-traffic-btn awe-traffic-btn--close';
      closeBtn.title = 'Close';
      closeBtn.onclick = onClose;

      const minBtn = document.createElement('button');
      minBtn.type = 'button';
      minBtn.className = 'awe-traffic-btn awe-traffic-btn--min';
      minBtn.title = 'Minimize';
      minBtn.onclick = onMin;

      const maxBtn = document.createElement('button');
      maxBtn.type = 'button';
      maxBtn.className = 'awe-traffic-btn awe-traffic-btn--max';
      maxBtn.title = 'Maximize';
      maxBtn.onclick = onMax;

      wrap.append(closeBtn, minBtn, maxBtn);
      return wrap;
    }

    const minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.className = 'awe-window-btn';
    minBtn.title = 'Minimize';
    minBtn.innerHTML = AWE_DOM_ICONS.minimize;
    minBtn.onclick = onMin;

    const maxBtn = document.createElement('button');
    maxBtn.type = 'button';
    maxBtn.className = 'awe-window-btn';
    maxBtn.title = 'Maximize / Restore';
    maxBtn.innerHTML = AWE_DOM_ICONS.maximize;
    maxBtn.onclick = onMax;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'awe-window-btn awe-window-btn--close';
    closeBtn.title = 'Close';
    closeBtn.innerHTML = AWE_DOM_ICONS.close;
    closeBtn.onclick = onClose;

    wrap.append(minBtn, maxBtn, closeBtn);
    return wrap;
  }

  public destroy(): void {
    this.abort.abort();
    this.platformUnsub?.();
    this.mountedTitlebarSlot?.unmount?.();
    this.mountedMenuBarSlot?.unmount?.();
    this.el.remove();
  }
}
