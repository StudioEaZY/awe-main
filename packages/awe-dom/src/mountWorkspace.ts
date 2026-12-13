import {
  AweContentRenderer,
  AweRendererFactory,
  Panel,
  PanelMountContext,
  SeamGrid,
  TabManager,
  WorkspaceController,
  WorkspaceControllerOptions,
  WorkspaceControllerState,
  isPopoutWindow,
  isProtectedAppFramePanel,
} from '@awe/core';
import { AppFrameSlots, AppFrameView, WindowChromeMode } from './AppFrameView';
import { DropZoneOverlayView } from './DropZoneOverlayView';
import { FloatingWindowView } from './FloatingWindowView';
import { KeyboardDispatcher } from './KeyboardDispatcher';
import { PanelBodyPool } from './PanelBodyPool';
import { PanelContainerSlots, PanelContainerView } from './PanelContainerView';
import { PopoutHostController } from './PopoutHostController';
import { SeamGridView } from './SeamGridView';
import { TouchHoldController } from './TouchHoldController';

export interface MountAweWorkspaceOptions extends WorkspaceControllerOptions {
  readonly controller?: WorkspaceController;
  readonly appTitle?: string;
  readonly windowChrome?: WindowChromeMode;
  readonly appFrameSlots?: AppFrameSlots;
  readonly panelSlots?: PanelContainerSlots;
  readonly autoHandlePopout?: boolean;
  readonly onPopoutRestore?: () => void;
  readonly resolveRenderer?: (
    panel: Panel,
    viewType: string,
    ctx: PanelMountContext
  ) => AweContentRenderer | AweRendererFactory | undefined;
  readonly onPanelContextMenu?: (panel: Panel, event: MouseEvent) => void;
}

export interface MountedAweWorkspace {
  readonly controller: WorkspaceController;
  readonly isPopout: boolean;
  readonly setTheme: (theme: 'light' | 'dark') => void;
  readonly setAppTitle: (title: string) => void;
  readonly setWindowChrome: (mode: WindowChromeMode) => void;
  readonly setTouchMode: (enabled: boolean) => void;
  readonly destroy: () => void;
}

function collectActiveViewKeys(panels: readonly Panel[]): Set<string> {
  const keys = new Set<string>();
  for (const p of panels) {
    if (isProtectedAppFramePanel(p)) continue;
    const tabs = TabManager.getTabs(p);
    if (tabs.length > 0) {
      for (const t of tabs) keys.add(t.id);
    } else {
      keys.add(p.id);
    }
  }
  return keys;
}

export function mountAweWorkspace(
  rootEl: HTMLElement,
  options: MountAweWorkspaceOptions
): MountedAweWorkspace {
  const autoPopout = options.autoHandlePopout !== false && isPopoutWindow();
  if (autoPopout) {
    const popoutHost = new PopoutHostController({
      controller: options.controller,
      theme: options.theme,
      mountWorkspace: mountAweWorkspace,
      workspaceOptions: options,
    });
    rootEl.replaceChildren(popoutHost.el);

    return {
      controller: popoutHost.getController(),
      isPopout: true,
      setTheme: (theme) => popoutHost.setTheme(theme),
      setAppTitle: () => {},
      setWindowChrome: () => {},
      setTouchMode: (enabled) => popoutHost.getController().setTouchMode(enabled),
      destroy: () => {
        popoutHost.destroy();
      },
    };
  }
  const ownController = !options.controller;
  const controller =
    options.controller ??
    new WorkspaceController({
      ...options,
      appFrameHasSubheader:
        options.appFrameHasSubheader ?? Boolean(options.appFrameSlots?.menuBar),
    });

  const wrapperEl = document.createElement('div');
  wrapperEl.className = 'awe-root';
  wrapperEl.dataset.aweTheme = controller.getState().theme;
  if (controller.getState().touchMode) {
    wrapperEl.dataset.aweTouchMode = 'true';
  }
  rootEl.replaceChildren(wrapperEl);

  const bodyPool = new PanelBodyPool(controller, options.resolveRenderer);
  const panelViews = new Map<string, PanelContainerView>();
  const floatingViews = new Map<string, FloatingWindowView>();
  const gridViews = new Map<string, SeamGridView>();

  let touchHold: TouchHoldController;
  const onMoveFallback = (panel: Panel, downEv: PointerEvent) => {
    floatingViews.get(panel.id)?.startMove(downEv);
  };
  touchHold = new TouchHoldController({ controller, onMoveFallback });

  const getPanelView = (panel: Panel): PanelContainerView => {
    let view = panelViews.get(panel.id);
    if (!view) {
      view = new PanelContainerView(panel, {
        controller,
        bodyPool,
        slots: options.panelSlots,
        onDockPointerDown: (p, ev) => touchHold.startGripDrag(p, ev),
        onMovePointerDown: (p, ev) => floatingViews.get(p.id)?.startMove(ev),
        onContextMenu: options.onPanelContextMenu,
      });
      panelViews.set(panel.id, view);
    }
    return view;
  };

  const getGridView = (containerId: string): SeamGridView => {
    let gv = gridViews.get(containerId);
    if (!gv) {
      gv = new SeamGridView({
        containerId,
        controller,
        getPanelView,
      });
      gridViews.set(containerId, gv);
    }
    return gv;
  };

  const appPanel = controller.getState().panels.find((p) => isProtectedAppFramePanel(p));
  const appFrame = new AppFrameView({
    controller,
    appPanelId: appPanel?.id ?? 'app-root',
    title: options.appTitle ?? appPanel?.title ?? 'AWE Workspace',
    windowChrome: options.windowChrome,
    slots: options.appFrameSlots,
    onPopoutRestore: options.onPopoutRestore,
  });

  const floatingLayerEl = document.createElement('div');
  floatingLayerEl.className = 'awe-floating-layer';

  const dropOverlay = new DropZoneOverlayView();
  const keyboardDispatcher = new KeyboardDispatcher(controller);

  wrapperEl.appendChild(appFrame.el);
  appFrame.workspaceHostEl.appendChild(floatingLayerEl);
  wrapperEl.appendChild(dropOverlay.el);

  const reconcile = (state: WorkspaceControllerState) => {
    wrapperEl.dataset.aweTheme = state.theme;
    if (state.touchMode) {
      wrapperEl.dataset.aweTouchMode = 'true';
    } else {
      delete wrapperEl.dataset.aweTouchMode;
    }

    const panelsById = new Map<string, Panel>();
    for (const p of state.panels) panelsById.set(p.id, p);

    // Prepare SeamGridViews for any non-app-frame container panels with docked children
    const dockedChildrenByParent = new Map<string, Panel[]>();
    for (const p of state.panels) {
      if (p.parentId && p.zone !== 'floating') {
        const list = dockedChildrenByParent.get(p.parentId);
        if (list) list.push(p);
        else dockedChildrenByParent.set(p.parentId, [p]);
      }
    }

    const activeNestedGrids = new Map<string, SeamGridView>();
    for (const [parentId, children] of dockedChildrenByParent.entries()) {
      const parentPanel = panelsById.get(parentId);
      if (!parentPanel || isProtectedAppFramePanel(parentPanel)) continue;
      if (children.length === 0) continue;
      const grid: SeamGrid | undefined = state.seamGrids[parentId];
      if (!grid) continue;
      const gv = getGridView(parentId);
      activeNestedGrids.set(parentId, gv);
    }

    // Render nested grids bottom-up (before parent grids attach them)
    for (const [parentId, gv] of activeNestedGrids.entries()) {
      const grid = state.seamGrids[parentId];
      if (grid) {
        gv.render(grid, panelsById, state.focusedPanelId, activeNestedGrids);
      }
    }

    // Render root app-frame SeamGrid
    const rootId = appPanel?.id ?? 'app-root';
    const rootGrid = state.seamGrids[rootId];
    if (rootGrid) {
      const rootGridView = getGridView(rootId);
      if (rootGridView.el.parentElement !== appFrame.workspaceHostEl) {
        appFrame.workspaceHostEl.insertBefore(rootGridView.el, floatingLayerEl);
      }
      rootGridView.render(rootGrid, panelsById, state.focusedPanelId, activeNestedGrids);
    }

    // Render Floating Windows
    const floatingPanels = state.panels.filter((p) => p.zone === 'floating' && !isProtectedAppFramePanel(p));
    const activeFloatingIds = new Set<string>();
    for (const fp of floatingPanels) {
      activeFloatingIds.add(fp.id);
      let fw = floatingViews.get(fp.id);
      const pv = getPanelView(fp);
      if (!fw) {
        fw = new FloatingWindowView(fp, {
          controller,
          containerView: pv,
          onDockPointerDown: (p, ev) => touchHold.startGripDrag(p, ev),
        });
        floatingViews.set(fp.id, fw);
      }
      if (fw.el.parentElement !== floatingLayerEl) {
        floatingLayerEl.appendChild(fw.el);
      }
      fw.update(fp, state.focusedPanelId === fp.id);

      const nested = activeNestedGrids.get(fp.id);
      if (nested && nested.el.parentElement !== pv.getBodyHostEl()) {
        pv.getBodyHostEl().appendChild(nested.el);
      }
    }

    // Clean up closed floating windows (without destroying PanelContainerView if it merely docked!)
    for (const [id, fw] of floatingViews.entries()) {
      if (!activeFloatingIds.has(id)) {
        // Detach containerView first if panel is still alive & docked
        if (panelsById.has(id)) {
          const pv = panelViews.get(id);
          if (pv && pv.el.parentElement === fw.el) {
            fw.el.removeChild(pv.el);
          }
        }
        fw.destroy();
        floatingViews.delete(id);
      }
    }

    // Destroy PanelContainerViews & SeamGridViews for removed panels
    for (const [id, pv] of panelViews.entries()) {
      if (!panelsById.has(id)) {
        pv.destroy();
        panelViews.delete(id);
      }
    }
    for (const [id, gv] of gridViews.entries()) {
      if (id !== rootId && !activeNestedGrids.has(id)) {
        gv.destroy();
        gridViews.delete(id);
      }
    }

    // Prune unmounted bodies for permanently closed panels/tabs
    bodyPool.pruneUnused(collectActiveViewKeys(state.panels));

    dropOverlay.render(state);
  };

  const unsub = controller.subscribe(reconcile);
  reconcile(controller.getState());

  return {
    controller,
    isPopout: false,
    setTheme: (theme) => controller.setTheme(theme),
    setAppTitle: (title) => appFrame.setTitle(title),
    setWindowChrome: (mode) => appFrame.setWindowChrome(mode),
    setTouchMode: (enabled) => controller.setTouchMode(enabled),
    destroy: () => {
      unsub();
      keyboardDispatcher.destroy();
      touchHold.destroy();
      dropOverlay.destroy();
      for (const fw of floatingViews.values()) fw.destroy();
      floatingViews.clear();
      for (const gv of gridViews.values()) gv.destroy();
      gridViews.clear();
      for (const pv of panelViews.values()) pv.destroy();
      panelViews.clear();
      bodyPool.destroy();
      appFrame.destroy();
      wrapperEl.remove();
      if (ownController) controller.destroy();
    },
  };
}
