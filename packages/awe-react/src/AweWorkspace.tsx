import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type {
  AweContentRenderer,
  AweRendererFactory,
  BoundaryPromptState,
  Panel,
  PanelMountContext,
  WorkspaceController,
  WorkspaceControllerOptions,
  WorkspaceControllerState,
} from '@awe/core';
import {
  MountedAweWorkspace,
  WindowChromeMode,
  mountAweWorkspace,
} from '@awe/dom';
import { AwePanelContext, AwePanelContextValue } from './useAwePanel';

export type ReactPanelComponent = React.ComponentType<any>;

interface PortalEntry {
  readonly key: string;
  readonly container: HTMLElement;
  readonly Component: ReactPanelComponent;
  ctx: PanelMountContext;
}

export interface AweReactSlots {
  readonly appTitlebar?: React.ComponentType<AwePanelContextValue>;
  readonly appWindowControls?: React.ComponentType<AwePanelContextValue>;
  readonly appMenuBar?: React.ComponentType<AwePanelContextValue>;
  readonly panelTitlebar?: React.ComponentType<AwePanelContextValue>;
  readonly panelHeader?: React.ComponentType<AwePanelContextValue>;
  readonly panelSubheader?: React.ComponentType<AwePanelContextValue>;
}

export interface AweWorkspaceProps extends Omit<WorkspaceControllerOptions, 'eventBus'> {
  readonly controller?: WorkspaceController;
  readonly panels: Record<string, ReactPanelComponent>;
  readonly appTitle?: string;
  readonly windowChrome?: WindowChromeMode;
  readonly autoHandlePopout?: boolean;
  readonly slots?: AweReactSlots;
  readonly className?: string;
  readonly style?: React.CSSProperties;
  readonly onControllerReady?: (controller: WorkspaceController) => void;
  readonly onStateChange?: (state: WorkspaceControllerState) => void;
  readonly onPanelContextMenu?: (panel: Panel, event: MouseEvent) => void;
  readonly renderBoundaryPrompt?: (
    prompt: BoundaryPromptState,
    actions: {
      readonly enterLayoutUndo: () => void;
      readonly continueUndo: () => void;
      readonly dismiss: () => void;
    }
  ) => React.ReactNode;
}

/**
 * Thin React 18/19 Portal Adapter over `@awe/dom` (`mountAweWorkspace`) + `@awe/core`.
 * Preserves React Context (e.g. PraxisProvider, Zustand, ThemeProvider) across all docked,
 * tabbed, floating, and popout windows with true zero-unmount DOM reparenting.
 */
export function AweWorkspace(props: AweWorkspaceProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef<MountedAweWorkspace | null>(null);
  const [portals, setPortals] = useState<Map<string, PortalEntry>>(() => new Map());
  const [boundaryPrompt, setBoundaryPrompt] = useState<BoundaryPromptState | null>(null);

  const panelsMapRef = useRef(props.panels);
  panelsMapRef.current = props.panels;

  const callbacksRef = useRef({
    onControllerReady: props.onControllerReady,
    onStateChange: props.onStateChange,
    onPanelContextMenu: props.onPanelContextMenu,
  });
  callbacksRef.current = {
    onControllerReady: props.onControllerReady,
    onStateChange: props.onStateChange,
    onPanelContextMenu: props.onPanelContextMenu,
  };

  const makePortalRendererFactory = (
    keyPrefix: string,
    getComp: (viewType: string, panel: Panel) => ReactPanelComponent | undefined
  ): AweRendererFactory => {
    return (initialCtx) => {
      const portalKey = `${keyPrefix}:${initialCtx.panelId}:${initialCtx.activeTabId ?? 'main'}`;
      let activeComp: ReactPanelComponent | undefined;

      return {
        mount(container, ctx) {
          activeComp = getComp(ctx.panelType, ctx.panel);
          if (!activeComp) return;
          const comp = activeComp;
          setPortals((prev) => {
            const next = new Map(prev);
            next.set(portalKey, { key: portalKey, container, Component: comp, ctx });
            return next;
          });
        },
        update(ctx) {
          const comp = activeComp ?? getComp(ctx.panelType, ctx.panel);
          if (!comp) return;
          setPortals((prev) => {
            const existing = prev.get(portalKey);
            if (!existing) return prev;
            const next = new Map(prev);
            next.set(portalKey, { ...existing, ctx });
            return next;
          });
        },
        unmount() {
          setPortals((prev) => {
            if (!prev.has(portalKey)) return prev;
            const next = new Map(prev);
            next.delete(portalKey);
            return next;
          });
        },
      } satisfies AweContentRenderer;
    };
  };

  const slotFactories = useMemo(() => {
    const s = props.slots;
    const wrapSlot = (name: string, Comp?: React.ComponentType<AwePanelContextValue>) =>
      Comp ? makePortalRendererFactory(`slot-${name}`, () => Comp) : undefined;
    return {
      appFrameSlots: {
        titlebar: wrapSlot('app-titlebar', s?.appTitlebar),
        windowControls: wrapSlot('app-controls', s?.appWindowControls),
        menuBar: wrapSlot('app-menubar', s?.appMenuBar),
      },
      panelSlots: {
        titlebar: wrapSlot('panel-titlebar', s?.panelTitlebar),
        header: wrapSlot('panel-header', s?.panelHeader),
        subheader: wrapSlot('panel-subheader', s?.panelSubheader),
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    props.slots?.appTitlebar,
    props.slots?.appWindowControls,
    props.slots?.appMenuBar,
    props.slots?.panelTitlebar,
    props.slots?.panelHeader,
    props.slots?.panelSubheader,
  ]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const resolveBody = makePortalRendererFactory('body', (viewType, panel) => {
      if (panel.component && typeof panel.component === 'function') {
        return panel.component as ReactPanelComponent;
      }
      return panelsMapRef.current[viewType];
    });

    const mounted = mountAweWorkspace(el, {
      controller: props.controller,
      initialPanels: props.initialPanels,
      initialLayoutId: props.initialLayoutId,
      theme: props.theme,
      touchMode: props.touchMode,
      dropPolicy: props.dropPolicy,
      profileId: props.profileId,
      lifetimeMode: props.lifetimeMode,
      persistence: props.persistence,
      systemLayouts: props.systemLayouts,
      appFrameHasSubheader: props.appFrameHasSubheader,
      popoutCloseBehavior: props.popoutCloseBehavior,
      floatingMode: props.floatingMode,
      popoutFloatingBehavior: props.popoutFloatingBehavior,
      history: props.history,
      appTitle: props.appTitle,
      windowChrome: props.windowChrome,
      autoHandlePopout: props.autoHandlePopout,
      appFrameSlots: slotFactories.appFrameSlots,
      panelSlots: slotFactories.panelSlots,
      resolveRenderer: (_panel, _viewType, ctx) => resolveBody(ctx),
      onPanelContextMenu: (panel, ev) => callbacksRef.current.onPanelContextMenu?.(panel, ev),
    });

    mountedRef.current = mounted;
    callbacksRef.current.onControllerReady?.(mounted.controller);

    const unsub = mounted.controller.subscribe((st) => {
      setBoundaryPrompt(st.boundaryPrompt);
      callbacksRef.current.onStateChange?.(st);
    });

    return () => {
      unsub();
      mounted.destroy();
      mountedRef.current = null;
      setPortals(new Map());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.controller, slotFactories]);

  useEffect(() => {
    if (props.theme) mountedRef.current?.setTheme(props.theme);
  }, [props.theme]);

  useEffect(() => {
    if (props.windowChrome) mountedRef.current?.setWindowChrome(props.windowChrome);
  }, [props.windowChrome]);

  useEffect(() => {
    if (props.touchMode !== undefined) mountedRef.current?.setTouchMode(props.touchMode);
  }, [props.touchMode]);

  const controller = mountedRef.current?.controller;

  return (
    <div
      ref={hostRef}
      className={props.className}
      style={{ width: '100%', height: '100%', position: 'relative', ...props.style }}
    >
      {Array.from(portals.values()).map(({ key, container, Component, ctx }) => {
        const value: AwePanelContextValue = {
          ...ctx,
          controller: (ctx.controller as WorkspaceController) ?? controller!,
        };
        return createPortal(
          <AwePanelContext.Provider key={key} value={value}>
            <Component {...value} />
          </AwePanelContext.Provider>,
          container,
          key
        );
      })}
      {boundaryPrompt &&
        props.renderBoundaryPrompt &&
        controller &&
        props.renderBoundaryPrompt(boundaryPrompt, {
          enterLayoutUndo: () => controller.enterLayoutUndo(),
          continueUndo: () => controller.undo(),
          dismiss: () => controller.dismissBoundaryPrompt(),
        })}
    </div>
  );
}

export default AweWorkspace;
