import { mount, unmount } from 'svelte';
import type { AweContentRenderer, AweRendererFactory, PanelMountContext } from '@awe/core';

export type SvelteComponentLike = Parameters<typeof mount>[0];

export interface SvelteRendererOptions {
  readonly getProps?: (ctx: PanelMountContext) => Record<string, any>;
}

/**
 * Wraps any Svelte 5 component into AWE's framework-agnostic `AweContentRenderer`.
 * Mounts once into the persistent `bodyEl` and never unmounts when docking, tabbing, or floating.
 */
export function createSvelteRenderer(
  Component: SvelteComponentLike,
  options: SvelteRendererOptions = {}
): AweRendererFactory {
  return () => {
    let instance: Record<string, any> | null = null;

    return {
      mount(container: HTMLElement, ctx: PanelMountContext) {
        const extra = options.getProps?.(ctx) ?? {};
        instance = mount(Component, {
          target: container,
          props: {
            aweContext: ctx,
            panel: ctx.panel,
            controller: ctx.controller,
            ...extra,
          },
        });
      },
      update(_ctx: PanelMountContext) {
        // Persistent Light-DOM reparenting preserves live Svelte $state automatically.
      },
      unmount() {
        if (instance) {
          void unmount(instance);
          instance = null;
        }
      },
    } satisfies AweContentRenderer;
  };
}
