import React from 'react';
import type { Panel } from './types';
import { globalGripRegistry } from './GripRegistry';

export interface CollapseVisualRenderProps {
  readonly panel: Panel;
  readonly axis: 'horizontal' | 'vertical';
  readonly isDeep: boolean;
  readonly onRestore: () => void;
}

export interface CollapseVisualAdapter {
  readonly id: string;
  readonly name: string;
  render(props: CollapseVisualRenderProps): React.ReactNode;
}

/**
 * Default Deep Collapse rail visual:
 * Slim horizontal or vertical rail centered with a full-span 2x∞ dotted grip (`dots-2x-inf`).
 * Zero-Cost Opt-Out: any app can replace or fork this via `globalCollapseVisualRegistry.register(...)`.
 */
export const DEFAULT_DEEP_RAIL_VISUAL: CollapseVisualAdapter = {
  id: 'deep-rail',
  name: '2x∞ Dotted Slim Rail',
  render: ({ panel, axis, onRestore }) => {
    const isHoriz = axis === 'horizontal';
    return (
      <div
        role="button"
        tabIndex={0}
        data-awe-collapse-rail="true"
        data-panel-id={panel.id}
        onClick={(e) => {
          e.stopPropagation();
          onRestore();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onRestore();
          }
        }}
        title={`Click to restore ${panel.title || 'Panel'}`}
        className={`group w-full h-full flex items-center justify-center cursor-pointer select-none transition-colors bg-neutral-200/80 dark:bg-[#1a1a1a] hover:bg-sky-500/20 dark:hover:bg-sky-500/20 text-neutral-400 hover:text-sky-400 border-neutral-300 dark:border-neutral-800 ${
          isHoriz ? 'min-h-[16px] flex-row px-2' : 'min-w-[16px] flex-col py-2'
        }`}
      >
        <div className={`flex items-center justify-center pointer-events-none ${isHoriz ? 'w-full' : 'h-full'}`}>
          {globalGripRegistry.renderGrip(panel, {
            panel,
            explicitType: (panel.state?.deepCollapseGripType as string | undefined) || 'dots-2x-inf',
            orientation: isHoriz ? 'horizontal' : 'vertical',
          })}
        </div>
      </div>
    );
  },
};

export class CollapseVisualRegistry {
  private readonly adapters = new Map<string, CollapseVisualAdapter>();
  private defaultId = 'deep-rail';

  constructor() {
    this.adapters.set(DEFAULT_DEEP_RAIL_VISUAL.id, DEFAULT_DEEP_RAIL_VISUAL);
  }

  register(adapter: CollapseVisualAdapter, setDefault = false): void {
    this.adapters.set(adapter.id, adapter);
    if (setDefault) this.defaultId = adapter.id;
  }

  setDefault(id: string): void {
    if (this.adapters.has(id)) {
      this.defaultId = id;
    }
  }

  get(id: string): CollapseVisualAdapter | undefined {
    return this.adapters.get(id);
  }

  render(props: CollapseVisualRenderProps): React.ReactNode {
    const requestedId = (props.panel.state?.collapseVisualId as string | undefined) || this.defaultId;
    const adapter = this.adapters.get(requestedId) ?? DEFAULT_DEEP_RAIL_VISUAL;
    return adapter.render(props);
  }
}

export const globalCollapseVisualRegistry = new CollapseVisualRegistry();
