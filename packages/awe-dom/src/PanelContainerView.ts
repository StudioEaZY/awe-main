import {
  AweContentRenderer,
  AweRendererFactory,
  Panel,
  PanelMountContext,
  TabManager,
  WorkspaceController,
  globalShapeRegistry,
  isProtectedAppFramePanel,
} from '@awe/core';
import { AWE_DOM_ICONS } from './icons';
import { PanelBodyPool } from './PanelBodyPool';

export interface PanelContainerSlots {
  readonly titlebar?: AweContentRenderer | AweRendererFactory;
  readonly header?: AweContentRenderer | AweRendererFactory;
  readonly subheader?: AweContentRenderer | AweRendererFactory;
  readonly handle?: AweContentRenderer | AweRendererFactory;
}

export interface PanelContainerOptions {
  readonly controller: WorkspaceController;
  readonly bodyPool: PanelBodyPool;
  readonly slots?: PanelContainerSlots;
  readonly onDockPointerDown?: (panel: Panel, e: PointerEvent) => void;
  readonly onMovePointerDown?: (panel: Panel, e: PointerEvent) => void;
  readonly onContextMenu?: (panel: Panel, e: MouseEvent) => void;
}

/**
 * Pure Light-DOM Panel Container owning the 5 strict primitives:
 * Titlebar -> Header (latent tab strip) -> Subheader -> Handle -> Body.
 */
export class PanelContainerView {
  public readonly el: HTMLElement;
  private readonly titlebarEl: HTMLElement;
  private readonly headerEl: HTMLElement;
  private readonly subheaderEl: HTMLElement;
  private readonly bodyHostEl: HTMLElement;
  private readonly controller: WorkspaceController;
  private readonly bodyPool: PanelBodyPool;
  private readonly options: PanelContainerOptions;
  private readonly abort = new AbortController();

  private currentPanel: Panel;
  private currentIsFloating = false;
  private currentIsFocused = false;

  private slotInstances: Partial<Record<keyof PanelContainerSlots, { host: HTMLElement; renderer: AweContentRenderer }>> = {};

  constructor(panel: Panel, options: PanelContainerOptions) {
    this.currentPanel = panel;
    this.controller = options.controller;
    this.bodyPool = options.bodyPool;
    this.options = options;

    this.el = document.createElement('section');
    this.el.className = 'awe-panel';
    this.el.dataset.panelId = panel.id;

    this.titlebarEl = document.createElement('div');
    this.titlebarEl.className = 'awe-panel-titlebar';

    this.headerEl = document.createElement('div');
    this.headerEl.className = 'awe-panel-header awe-scroll-hidden';
    this.headerEl.setAttribute('role', 'tablist');

    this.subheaderEl = document.createElement('div');
    this.subheaderEl.className = 'awe-panel-subheader';

    this.bodyHostEl = document.createElement('div');
    this.bodyHostEl.className = 'awe-panel-body';

    this.el.append(this.titlebarEl, this.headerEl, this.subheaderEl, this.bodyHostEl);

    this.el.addEventListener(
      'pointerdown',
      () => {
        this.controller.focusPanel(this.currentPanel.id);
      },
      { capture: true, signal: this.abort.signal }
    );

    if (options.onContextMenu) {
      this.el.addEventListener(
        'contextmenu',
        (e) => {
          options.onContextMenu?.(this.currentPanel, e);
        },
        { signal: this.abort.signal }
      );
    }
  }

  public getBodyHostEl(): HTMLElement {
    return this.bodyHostEl;
  }

  public update(panel: Panel, isFloating: boolean, isFocused: boolean): void {
    this.currentPanel = panel;
    this.currentIsFloating = isFloating;
    this.currentIsFocused = isFocused;

    const shapeAdapter = globalShapeRegistry.resolve(panel);
    const useCustomShape = globalShapeRegistry.shouldUseCustomShapeLayout(panel, isFloating);
    const hideChrome = Boolean(useCustomShape && shapeAdapter.disableStandardFrameChrome);

    this.el.dataset.panelId = panel.id;
    this.el.dataset.variant = panel.variant || 'standard';
    this.el.dataset.orientation =
      panel.state?.orientation === 'row' || panel.state?.orientation === 'horizontal' ? 'horizontal' : 'vertical';
    this.el.dataset.focused = isFocused ? 'true' : 'false';
    this.el.dataset.collapsed = panel.isCollapsed ? 'true' : 'false';
    this.el.dataset.fullscreen = panel.isFullScreen ? 'true' : 'false';
    this.el.dataset.tabDropTarget = isProtectedAppFramePanel(panel) ? '' : panel.id;

    if (hideChrome) {
      this.titlebarEl.style.display = 'none';
      this.headerEl.style.display = 'none';
      this.subheaderEl.style.display = 'none';
    } else {
      this.titlebarEl.style.display = '';
      this.headerEl.style.display = '';
      this.subheaderEl.style.display = '';
      this.renderTitlebar(panel, isFloating);
      this.renderHeaderTabs(panel);
      this.renderSubheader(panel, isFloating);
    }

    this.syncBody(panel);
  }

  private createCtx(panel: Panel, viewType: string, activeTabId?: string): PanelMountContext {
    return {
      panelId: panel.id,
      panelType: viewType,
      panel,
      isFocused: this.currentIsFocused,
      isCollapsed: Boolean(panel.isCollapsed),
      orientation:
        panel.state?.orientation === 'row' || panel.state?.orientation === 'horizontal'
          ? 'horizontal'
          : 'vertical',
      zone: panel.zone,
      activeTabId,
      controller: this.controller,
    };
  }

  private renderSlotOr(
    slotKey: keyof PanelContainerSlots,
    hostEl: HTMLElement,
    ctx: PanelMountContext,
    fallback: () => void
  ): boolean {
    const candidate = this.options.slots?.[slotKey];
    if (!candidate) {
      if (this.slotInstances[slotKey]) {
        this.slotInstances[slotKey]!.renderer.unmount?.();
        this.slotInstances[slotKey] = undefined;
      }
      fallback();
      return false;
    }

    let inst = this.slotInstances[slotKey];
    if (!inst) {
      hostEl.replaceChildren();
      const renderer = typeof candidate === 'function' ? candidate(ctx) : candidate;
      renderer.mount(hostEl, ctx);
      inst = { host: hostEl, renderer };
      this.slotInstances[slotKey] = inst;
    } else {
      inst.renderer.update?.(ctx);
    }
    return true;
  }

  private renderTitlebar(panel: Panel, isFloating: boolean): void {
    const ctx = this.createCtx(panel, panel.type);
    const handled = this.renderSlotOr('titlebar', this.titlebarEl, ctx, () => {
      this.titlebarEl.dataset.draggable = isFloating ? 'true' : 'false';
      this.titlebarEl.replaceChildren();

      const left = document.createElement('div');
      left.className = 'awe-panel-title';

      const handleEl = this.createHandleElement(panel);
      left.appendChild(handleEl);

      if (panel.variant === 'core' || panel.variant === 'window') {
        const roleTag = document.createElement('span');
        roleTag.className = 'awe-panel-role-tag';
        roleTag.textContent = panel.variant;
        left.appendChild(roleTag);
      }

      const titleSpan = document.createElement('span');
      titleSpan.textContent = panel.title;
      left.appendChild(titleSpan);

      const controls = this.createControlsElement(panel, isFloating);
      this.titlebarEl.append(left, controls);

      if (isFloating && this.options.onMovePointerDown) {
        this.titlebarEl.onpointerdown = (e: PointerEvent) => {
          const target = e.target as HTMLElement | null;
          if (target?.closest('button, [data-dock-handle="true"]')) return;
          this.options.onMovePointerDown?.(this.currentPanel, e);
        };
      } else {
        this.titlebarEl.onpointerdown = null;
      }
    });

    if (handled && isFloating && this.options.onMovePointerDown) {
      this.titlebarEl.onpointerdown = (e: PointerEvent) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest('button, [data-dock-handle="true"]')) return;
        this.options.onMovePointerDown?.(this.currentPanel, e);
      };
    }
  }

  private renderHeaderTabs(panel: Panel): void {
    const tabs = TabManager.getTabs(panel);
    const activeTabId = TabManager.getActiveTabId(panel);
    const ctx = this.createCtx(panel, panel.type, activeTabId);

    this.renderSlotOr('header', this.headerEl, ctx, () => {
      this.headerEl.replaceChildren();
      const showTabs = tabs.length > 1 || Boolean(panel.state?.isTab);
      this.headerEl.dataset.empty = showTabs ? 'false' : 'true';
      if (!showTabs) return;

      for (const tab of tabs) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'awe-tab';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', tab.id === activeTabId ? 'true' : 'false');

        const label = document.createElement('span');
        label.textContent = tab.title;
        btn.appendChild(label);

        btn.onclick = () => {
          this.controller.selectTab(panel.id, tab.id);
        };

        if (tab.closable !== false && tabs.length > 1) {
          const closeBtn = document.createElement('span');
          closeBtn.className = 'awe-tab-close';
          closeBtn.innerHTML = AWE_DOM_ICONS.close;
          closeBtn.title = 'Close Tab';
          closeBtn.onclick = (ev) => {
            ev.stopPropagation();
            this.controller.closeTab(panel.id, tab.id);
          };
          btn.appendChild(closeBtn);
        }

        this.headerEl.appendChild(btn);
      }
    });
  }

  private renderSubheader(panel: Panel, _isFloating: boolean): void {
    const ctx = this.createCtx(panel, panel.type);
    this.renderSlotOr('subheader', this.subheaderEl, ctx, () => {
      this.subheaderEl.replaceChildren();
      this.subheaderEl.dataset.empty = 'true';
    });
  }

  private createHandleElement(panel: Panel): HTMLElement {
    const el = document.createElement('div');
    el.className = 'awe-panel-handle';
    el.dataset.dockHandle = 'true';
    el.dataset.aweHandle = 'true';
    el.title = 'Drag to dock';
    el.innerHTML = AWE_DOM_ICONS.grip;
    el.onpointerdown = (e: PointerEvent) => {
      e.stopPropagation();
      this.options.onDockPointerDown?.(this.currentPanel, e);
    };
    return el;
  }

  private createControlsElement(panel: Panel, isFloating: boolean): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'awe-panel-controls';
    const filter = panel.state?.controlFilter as readonly string[] | null | undefined;
    const allow = (id: string) => {
      if (filter === null) return false;
      if (Array.isArray(filter)) return filter.includes(id);
      return true;
    };

    if (allow('collapse')) {
      const btn = this.makeControlBtn(
        panel.isCollapsed ? AWE_DOM_ICONS.expand : AWE_DOM_ICONS.collapse,
        panel.isCollapsed ? 'Expand Panel' : 'Collapse Panel',
        false,
        (e) => {
          this.controller.toggleCollapse(panel.id, { deep: e.shiftKey });
        }
      );
      wrap.appendChild(btn);
    }

    if (!isFloating && allow('undock') && !isProtectedAppFramePanel(panel)) {
      wrap.appendChild(
        this.makeControlBtn(AWE_DOM_ICONS.float, 'Float Panel', false, () => {
          this.controller.floatPanel(panel.id);
        })
      );
    }

    const popoutSiblingCount = panel.state?.popoutWindowId
      ? this.controller
          .getState()
          .panels.filter((p) => p.parentId === panel.parentId && !isProtectedAppFramePanel(p)).length
      : 2;

    if (allow('popout') && !isProtectedAppFramePanel(panel) && (!panel.state?.popoutWindowId || popoutSiblingCount > 1)) {
      wrap.appendChild(
        this.makeControlBtn(AWE_DOM_ICONS.popout, 'Pop Out Window', false, () => {
          void this.controller.popoutPanel(panel.id);
        })
      );
    }

    if (allow('maximize') && !isProtectedAppFramePanel(panel)) {
      wrap.appendChild(
        this.makeControlBtn(
          panel.isFullScreen ? AWE_DOM_ICONS.unmaximize : AWE_DOM_ICONS.maximize,
          panel.isFullScreen ? 'Restore Size' : 'Full-Screen',
          false,
          () => {
            this.controller.toggleFullScreen(panel.id);
          }
        )
      );
    }

    if (allow('close') && !isProtectedAppFramePanel(panel) && panel.state?.closable !== false) {
      wrap.appendChild(
        this.makeControlBtn(AWE_DOM_ICONS.close, 'Close Panel', true, () => {
          this.controller.closePanel(panel.id);
        })
      );
    }

    return wrap;
  }

  private makeControlBtn(
    iconSvg: string,
    title: string,
    danger: boolean,
    onClick: (e: MouseEvent) => void
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = danger ? 'awe-control-btn awe-control-btn--danger' : 'awe-control-btn';
    btn.title = title;
    btn.innerHTML = iconSvg;
    btn.onclick = (e) => {
      e.stopPropagation();
      onClick(e);
    };
    return btn;
  }

  private syncBody(panel: Panel): void {
    const tabs = TabManager.getTabs(panel);
    const activeTabId = TabManager.getActiveTabId(panel);
    const activeTab = tabs.find((t) => t.id === activeTabId) ?? null;
    const viewKey = activeTab ? activeTab.id : panel.id;
    const viewType = activeTab?.type || panel.type;
    const ctx = this.createCtx(panel, viewType, activeTab?.id);

    const bodySlotEl = this.bodyPool.attachBody(this.bodyHostEl, viewKey, panel, viewType, ctx);
    // Keep only the active tab's persistent node attached in bodyHostEl (inactive tabs stay in pool cache or hidden)
    for (const child of Array.from(this.bodyHostEl.children)) {
      if (child !== bodySlotEl) {
        (child as HTMLElement).style.display = 'none';
      }
    }
    bodySlotEl.style.display = '';
  }

  public destroy(): void {
    this.abort.abort();
    for (const slot of Object.values(this.slotInstances)) {
      slot?.renderer.unmount?.();
    }
    this.slotInstances = {};
    this.el.remove();
  }
}
