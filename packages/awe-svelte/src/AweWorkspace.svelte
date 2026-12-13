<script lang="ts">
  import { mount, unmount, untrack } from 'svelte';
  import type {
    AweContentRenderer,
    Panel,
    PanelMountContext,
    WorkspaceController,
    WorkspaceControllerOptions,
    WorkspaceControllerState,
  } from '@awe/core';
  import {
    mountAweWorkspace,
    type AppFrameSlots,
    type MountedAweWorkspace,
    type PanelContainerSlots,
    type WindowChromeMode,
  } from '@awe/dom';
  import type { SvelteComponentLike } from '@awe/svelte';

  interface Props extends Omit<WorkspaceControllerOptions, 'eventBus'> {
    panels: Record<string, SvelteComponentLike>;
    appTitle?: string;
    windowChrome?: WindowChromeMode;
    appFrameSlots?: AppFrameSlots;
    panelSlots?: PanelContainerSlots;
    autoHandlePopout?: boolean;
    controller?: WorkspaceController;
    onControllerReady?: (controller: WorkspaceController) => void;
    onStateChange?: (state: WorkspaceControllerState) => void;
    onPanelContextMenu?: (panel: Panel, event: MouseEvent) => void;
  }

  let {
    panels,
    initialPanels,
    initialLayoutId,
    theme = 'dark',
    touchMode = false,
    dropPolicy,
    profileId,
    lifetimeMode,
    persistence,
    systemLayouts,
    appFrameHasSubheader,
    popoutCloseBehavior,
    floatingMode,
    popoutFloatingBehavior,
    history,
    appTitle,
    windowChrome,
    appFrameSlots,
    panelSlots,
    autoHandlePopout,
    controller: externalController,
    onControllerReady,
    onStateChange,
    onPanelContextMenu,
  }: Props = $props();

  let hostEl: HTMLDivElement | null = $state(null);
  let mounted = $state<MountedAweWorkspace | null>(null);

  $effect(() => {
    const targetEl = hostEl;
    const ctrl = externalController;
    if (!targetEl) return;

    const instance = untrack(() =>
      mountAweWorkspace(targetEl, {
        controller: ctrl,
        initialPanels,
        initialLayoutId,
        theme,
        touchMode,
        dropPolicy,
        profileId,
        lifetimeMode,
        persistence,
        systemLayouts,
        appFrameHasSubheader,
        popoutCloseBehavior,
        floatingMode,
        popoutFloatingBehavior,
        history,
        appTitle,
        windowChrome,
        appFrameSlots,
        panelSlots,
        autoHandlePopout,
        resolveRenderer: (panel, viewType) => {
          const comp = (panel.component as SvelteComponentLike | undefined) ?? panels[viewType];
          if (!comp) return undefined;
          return (initialCtx: PanelMountContext): AweContentRenderer => {
            let svelteInstance: Record<string, any> | null = null;
            const reactiveProps = $state({
              aweContext: initialCtx,
              panel: initialCtx.panel,
              controller: initialCtx.controller,
            });
            return {
              mount(container) {
                svelteInstance = mount(comp, {
                  target: container,
                  props: reactiveProps,
                });
              },
              update(nextCtx) {
                reactiveProps.aweContext = nextCtx;
                reactiveProps.panel = nextCtx.panel;
                reactiveProps.controller = nextCtx.controller;
              },
              unmount() {
                if (svelteInstance) {
                  void unmount(svelteInstance);
                  svelteInstance = null;
                }
              },
            };
          };
        },
        onPanelContextMenu,
      })
    );

    mounted = instance;
    onControllerReady?.(instance.controller);
    const unsub = instance.controller.subscribe((st) => onStateChange?.(st));

    return () => {
      unsub();
      instance.destroy();
      mounted = null;
    };
  });

  $effect(() => {
    if (mounted && theme) mounted.setTheme(theme);
  });

  $effect(() => {
    if (mounted && appTitle !== undefined) mounted.setAppTitle(appTitle);
  });

  $effect(() => {
    if (mounted && windowChrome) mounted.setWindowChrome(windowChrome);
  });

  $effect(() => {
    if (mounted) mounted.setTouchMode(Boolean(touchMode));
  });
</script>

<div bind:this={hostEl} style="width: 100%; height: 100%; position: relative;"></div>
