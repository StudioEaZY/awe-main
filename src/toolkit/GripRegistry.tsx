import React from 'react';
import { Panel, PanelVariant } from './types';

export type PanelGripType =
  | 'dots-2x3'
  | 'dots-3x3'
  | 'dots-2x20'
  | 'dots-2x-inf'
  | 'pill-line'
  | 'full-width'
  | 'hamburger'
  | (string & {});

export interface GripRenderProps {
  panel: Panel;
  orientation?: 'horizontal' | 'vertical' | (string & {});
  containerWidth?: number;
  containerHeight?: number;
  dotSize?: number;
  dotGap?: number;
  fullWidthPadding?: number;
  isEazy?: boolean;
}

export interface GripDefinition {
  id: PanelGripType;
  name: string;
  description?: string;
  render: (props: GripRenderProps) => React.ReactNode;
}

/**
 * GripRegistry (Baremetal Core Registry 4)
 * Central catalog of panel grip/handle visual configurations.
 * Ships with pristine factory defaults, but allows developers to customize or register
 * arbitrary custom SVG/React handles globally or per-panel without touching engine core code.
 */
export class GripRegistry {
  private definitions = new Map<string, GripDefinition>();
  private variantMap = new Map<PanelVariant, PanelGripType>();

  constructor() {
    this.registerBuiltinGrips();
    this.resetDefaults();
  }

  /**
   * Register default factory grips:
   * 1. 'dots-2x3': Classic compact 6-dot matrix (2x3 or 3x2 when vertical)
   * 2. 'dots-3x3': 9-dot tactile matrix for core viewports
   * 3. 'hamburger': 3 stacked lines (tactile core handle)
   * 4. 'full-width': 2-row dynamic dot strip across full width or height
   */
  private registerBuiltinGrips() {
    this.register({
      id: 'dots-2x3',
      name: 'Compact Dot Matrix (2x3)',
      description: 'Standard 6-dot tactile grip matrix',
      render: ({ orientation }) => {
        const isVertical = orientation === 'vertical';
        return (
          <svg
            width={isVertical ? '10' : '14'}
            height={isVertical ? '14' : '10'}
            viewBox={isVertical ? '0 0 10 14' : '0 0 14 10'}
            fill="currentColor"
            className="shrink-0 opacity-75 group-hover:opacity-100"
          >
            {isVertical ? (
              <>
                <circle cx="3" cy="2.5" r="1.1" />
                <circle cx="7" cy="2.5" r="1.1" />
                <circle cx="3" cy="7" r="1.1" />
                <circle cx="7" cy="7" r="1.1" />
                <circle cx="3" cy="11.5" r="1.1" />
                <circle cx="7" cy="11.5" r="1.1" />
              </>
            ) : (
              <>
                <circle cx="2.5" cy="3" r="1.1" />
                <circle cx="7" cy="3" r="1.1" />
                <circle cx="11.5" cy="3" r="1.1" />
                <circle cx="2.5" cy="7" r="1.1" />
                <circle cx="7" cy="7" r="1.1" />
                <circle cx="11.5" cy="7" r="1.1" />
              </>
            )}
          </svg>
        );
      },
    });

    this.register({
      id: 'dots-3x3',
      name: 'Dot Matrix (3x3)',
      description: '9-dot tactile grip matrix (3x3 grid) for core panels',
      render: () => {
        return (
          <svg
            width="12"
            height="10"
            viewBox="0 0 12 10"
            fill="currentColor"
            className="shrink-0 opacity-75 group-hover:opacity-100"
          >
            <circle cx="2" cy="1.8" r="1" />
            <circle cx="6" cy="1.8" r="1" />
            <circle cx="10" cy="1.8" r="1" />
            <circle cx="2" cy="5" r="1" />
            <circle cx="6" cy="5" r="1" />
            <circle cx="10" cy="5" r="1" />
            <circle cx="2" cy="8.2" r="1" />
            <circle cx="6" cy="8.2" r="1" />
            <circle cx="10" cy="8.2" r="1" />
          </svg>
        );
      },
    });

    this.register({
      id: 'hamburger',
      name: 'Hamburger (3-Bar Stack)',
      description: '3 stacked horizontal/vertical bars',
      render: ({ orientation }) => {
        const isVertical = orientation === 'vertical';
        return (
          <svg
            width={isVertical ? '8' : '12'}
            height={isVertical ? '12' : '10'}
            viewBox={isVertical ? '0 0 8 12' : '0 0 12 10'}
            fill="currentColor"
            className="shrink-0 opacity-80 group-hover:opacity-100"
          >
            {isVertical ? (
              <>
                <rect x="1" y="2" width="6" height="1.5" rx="0.75" />
                <rect x="1" y="5.25" width="6" height="1.5" rx="0.75" />
                <rect x="1" y="8.5" width="6" height="1.5" rx="0.75" />
              </>
            ) : (
              <>
                <rect x="1" y="1.5" width="10" height="1.5" rx="0.75" />
                <rect x="1" y="4.25" width="10" height="1.5" rx="0.75" />
                <rect x="1" y="7" width="10" height="1.5" rx="0.75" />
              </>
            )}
          </svg>
        );
      },
    });

    this.register({
      id: 'full-width',
      name: 'Dynamic Full-Width Dot Matrix',
      description: '2-row dynamic dot strip spanning 100% of container width or height with zero-overhead SVG pattern tiling',
      render: ({ orientation = 'horizontal', dotSize = 2, dotGap = 4, fullWidthPadding = 8 }) => {
        const isVertical = orientation === 'vertical';
        const unit = dotSize + dotGap; // 6px default tile unit

        if (isVertical) {
          return (
            <svg
              width="11"
              height="100%"
              className="overflow-hidden opacity-75 group-hover:opacity-100 shrink-0 select-none"
              style={{ padding: `${fullWidthPadding}px 0` }}
            >
              <defs>
                <pattern
                  id="awe-grip-dot-pattern-v"
                  width="11"
                  height={unit}
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="3.5" cy={unit / 2} r={dotSize / 2} fill="currentColor" />
                  <circle cx="7.5" cy={unit / 2} r={dotSize / 2} fill="currentColor" />
                </pattern>
              </defs>
              <rect width="11" height="100%" fill="url(#awe-grip-dot-pattern-v)" />
            </svg>
          );
        }

        return (
          <svg
            width="100%"
            height="11"
            className="overflow-hidden opacity-75 group-hover:opacity-100 shrink-0 select-none"
            style={{ padding: `0 ${fullWidthPadding}px` }}
          >
            <defs>
              <pattern
                id="awe-grip-dot-pattern-h"
                width={unit}
                height="11"
                patternUnits="userSpaceOnUse"
              >
                <circle cx={unit / 2} cy="3.5" r={dotSize / 2} fill="currentColor" />
                <circle cx={unit / 2} cy="7.5" r={dotSize / 2} fill="currentColor" />
              </pattern>
            </defs>
            <rect width="100%" height="11" fill="url(#awe-grip-dot-pattern-h)" />
          </svg>
        );
      },
    });

    this.register({
      id: 'dots-2x20',
      name: 'SeamCluster 2x20 Matrix',
      description: 'Tactile 2-row by 20-column dot grid handle for SeamClusters and slim grips',
      render: ({ orientation }) => {
        const isVertical = orientation === 'vertical';
        const dots = Array.from({ length: 20 });
        return (
          <svg
            width={isVertical ? 8 : 78}
            height={isVertical ? 78 : 8}
            viewBox={isVertical ? '0 0 8 80' : '0 0 80 8'}
            fill="currentColor"
            className="shrink-0 opacity-75 group-hover:opacity-100 select-none"
          >
            {dots.map((_, idx) => {
              const p = 2 + idx * 4;
              return isVertical ? (
                <React.Fragment key={idx}>
                  <circle cx="2.5" cy={p} r="0.95" />
                  <circle cx="5.5" cy={p} r="0.95" />
                </React.Fragment>
              ) : (
                <React.Fragment key={idx}>
                  <circle cx={p} cy="2.5" r="0.95" />
                  <circle cx={p} cy="5.5" r="0.95" />
                </React.Fragment>
              );
            })}
          </svg>
        );
      },
    });

    this.register({
      id: 'dots-2x-inf',
      name: 'Infinite 2x∞ Rail Matrix',
      description: 'Repeating full-width / full-height 2-row dot grid for Deep Collapse rails',
      render: ({ orientation, dotSize = 2, dotGap = 4 }) => {
        const isVertical = orientation === 'vertical';
        const unit = dotSize + dotGap;
        if (isVertical) {
          return (
            <svg width="10" height="100%" className="w-2.5 h-full opacity-75 group-hover:opacity-100 select-none">
              <defs>
                <pattern id="awe-dots-2xinf-v" width="10" height={unit} patternUnits="userSpaceOnUse">
                  <circle cx="3" cy={unit / 2} r={dotSize / 2} fill="currentColor" />
                  <circle cx="7" cy={unit / 2} r={dotSize / 2} fill="currentColor" />
                </pattern>
              </defs>
              <rect width="10" height="100%" fill="url(#awe-dots-2xinf-v)" />
            </svg>
          );
        }
        return (
          <svg width="100%" height="10" className="w-full h-2.5 opacity-75 group-hover:opacity-100 select-none">
            <defs>
              <pattern id="awe-dots-2xinf-h" width={unit} height="10" patternUnits="userSpaceOnUse">
                <circle cx={unit / 2} cy="3" r={dotSize / 2} fill="currentColor" />
                <circle cx={unit / 2} cy="7" r={dotSize / 2} fill="currentColor" />
              </pattern>
            </defs>
            <rect width="100%" height="10" fill="url(#awe-dots-2xinf-h)" />
          </svg>
        );
      },
    });

    this.register({
      id: 'pill-line',
      name: 'Minimal Pill Line',
      description: 'Minimalist centered bar grip',
      render: ({ orientation }) => (
        <span
          className={`rounded-full bg-current opacity-60 group-hover:opacity-95 ${
            orientation === 'vertical' ? 'w-1 h-8' : 'w-8 h-1'
          }`}
        />
      ),
    });
  }

  /**
   * Reset variant mapping to Toolkit factory defaults:
   * - standard: dots-2x3
   * - window: full-width
   * - core: dots-3x3 (9-dot 3x3 matrix)
   * - app-frame: dots-2x3
   * - seam-cluster: dots-2x20
   */
  resetDefaults() {
    this.variantMap.set('standard', 'dots-2x3');
    this.variantMap.set('window', 'full-width');
    this.variantMap.set('core', 'dots-3x3');
    this.variantMap.set('app-frame', 'dots-2x3');
    this.variantMap.set('seam-cluster' as PanelVariant, 'dots-2x20');
  }

  /**
   * Register a custom grip style into the registry
   */
  register(definition: GripDefinition) {
    this.definitions.set(definition.id, definition);
  }

  /**
   * Map a panel variant to a specific grip ID
   */
  mapVariant(variant: PanelVariant, gripId: PanelGripType) {
    this.variantMap.set(variant, gripId);
  }

  /**
   * Retrieve a grip definition by its identifier
   */
  get(id: PanelGripType): GripDefinition | undefined {
    return this.definitions.get(id);
  }

  /**
   * Get all registered grip definitions
   */
  getAll(): GripDefinition[] {
    return Array.from(this.definitions.values());
  }

  /**
   * Resolve the effective grip identifier for a given panel.
   * Priority cascade:
   * 1. Explicit parameter passed to call
   * 2. panel.state.gripType override
   * 3. EaZY Mode mapping (core -> dots-3x3)
   * 4. Variant mapping from registry (standard -> dots-2x3, window -> full-width, core -> dots-3x3)
   * 5. Default fallback ('dots-3x3' for core, 'dots-2x3' for others)
   */
  resolveGripId(panel: Panel, explicitType?: PanelGripType, isEazy = false): PanelGripType {
    if (explicitType) return explicitType;
    if (panel.state?.gripType) return panel.state.gripType as PanelGripType;
    if (panel.state?.isSeamCluster) {
      return this.variantMap.get('seam-cluster' as PanelVariant) || 'dots-2x20';
    }

    // Check if panel is a stacked container and inspect active tab
    let variant: PanelVariant = panel.variant || 'core';
    if (panel.state?.tabs && Array.isArray(panel.state.tabs) && panel.state.tabs.length > 0) {
      const activeTabId = panel.state.activeTabId || panel.state.tabs[0]?.id;
      const activeTab = panel.state.tabs.find((t: any) => t.id === activeTabId) || panel.state.tabs[0];
      if (activeTab?.state?.gripType) {
        return activeTab.state.gripType as PanelGripType;
      }
      if (activeTab?.variant) {
        variant = activeTab.variant;
      }
    }

    // Demo 3 / EaZY Mode override
    if (isEazy) {
      if (variant === 'core') return 'dots-3x3';
      if (variant === 'window') return 'full-width';
      return 'dots-2x3';
    }

    const mapped = this.variantMap.get(variant);
    if (mapped && this.definitions.has(mapped)) {
      return mapped;
    }

    return variant === 'core' ? 'dots-3x3' : 'dots-2x3';
  }

  /**
   * Render the grip DOM structure directly for a panel
   */
  renderGrip(panel: Panel, props: GripRenderProps & { explicitType?: PanelGripType }): React.ReactNode {
    const isEazy = Boolean(props.isEazy || panel.state?.minimalControls || panel.state?.isEazy);
    const gripId = this.resolveGripId(panel, props.explicitType, isEazy);
    const def = this.definitions.get(gripId) || this.definitions.get('dots-2x3');

    if (!def) {
      return null;
    }

    return def.render({
      ...props,
      panel,
      isEazy,
    });
  }
}

/**
 * Global GripRegistry singleton instance
 */
export const globalGripRegistry = new GripRegistry();
