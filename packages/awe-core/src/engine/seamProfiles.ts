/**
 * @file engine/seamProfiles.ts
 * @description Pure, zero-side-effect registry shipping 5 spatial SeamBehaviorProfiles
 * built strictly from composable `SeamZoneRule[]` over SeamGrid's 2D Track-Grid:
 *   1. `seam-mosaic`        — Non-guillotine 1P/2P/3P+/FULL + Floating SeamClusters (Default)
 *   2. `guillotine-compass` — Guillotine 1P + outer FULL + Docking Compass HUD
 *   3. `strict-guillotine`  — FlexLayout-style strict docked guillotine + center-body tab stack
 *   4. `alternating-bsp`    — Longest-edge Alternating H/V Split Tree
 *   5. `static-grid`        — Bounded 2x2 Static Grid (ignoring fixed subheader rows)
 * ZERO React, Zustand, or DOM dependencies.
 */

import type { SeamBehaviorProfile } from './types';
import {
  createAlternatingAxisRule,
  createGuillotineOnlyRule,
  createLowHeightRule,
  createMaxNestingDepthRule,
  createMaxSpanRule,
  createPanelCustomRulesEvaluator,
  createProtectPanelSubheaderRule,
  createStaticGridCapRule,
} from './seamRules';

export const SEAM_PROFILE_IDS = {
  SEAM_MOSAIC: 'seam-mosaic',
  GUILLOTINE_COMPASS: 'guillotine-compass',
  STRICT_GUILLOTINE: 'strict-guillotine',
  ALTERNATING_BSP: 'alternating-bsp',
  STATIC_GRID: 'static-grid',
} as const;

/**
 * Factory returning the 5 shipped SeamGrid spatial profiles (zero module-level side effects).
 */
export function createDefaultSeamProfiles(): SeamBehaviorProfile[] {
  const lowHeightRule = createLowHeightRule();
  const protectSubheaderRule = createProtectPanelSubheaderRule();
  const guillotineRule = createGuillotineOnlyRule();
  const panelCustomRules = createPanelCustomRulesEvaluator();

  return [
    {
      id: SEAM_PROFILE_IDS.SEAM_MOSAIC,
      name: 'SeamGrid Mosaic',
      description: 'Non-guillotine concentric 1P / 2P / 3P+ / FULL spans with Floating SeamClusters.',
      tags: ['default', 'non-guillotine', 'mosaic'],
      rules: [protectSubheaderRule, lowHeightRule, panelCustomRules],
      dropPolicyOverrides: {
        emptySpaceBehavior: 'auto-float',
        tabStackTrigger: 'header-strip',
        allowFloatingClusters: true,
      },
      allowFloatingClusters: true,
      preferredVisualizerId: 'awe.viz.seam-bands',
    },
    {
      id: SEAM_PROFILE_IDS.GUILLOTINE_COMPASS,
      name: 'Split Tree + Compass',
      description: 'Guillotine 1P splits + outer FULL boundaries paired with 5-way Docking Compass.',
      tags: ['guillotine', 'compass', 'ide'],
      rules: [protectSubheaderRule, lowHeightRule, guillotineRule, createMaxNestingDepthRule(0), panelCustomRules],
      dropPolicyOverrides: {
        emptySpaceBehavior: 'auto-float',
        tabStackTrigger: 'both',
        allowFloatingClusters: false,
      },
      allowFloatingClusters: false,
      preferredVisualizerId: 'awe.viz.compass-dock',
    },
    {
      id: SEAM_PROFILE_IDS.STRICT_GUILLOTINE,
      name: 'Strict Guillotine (FlexLayout)',
      description: 'Guillotine 1P splits + outer FULL edges + center-body tab stack (open-space drops cancel to origin; float via tab/controls).',
      tags: ['guillotine', 'no-float', 'flexlayout'],
      rules: [protectSubheaderRule, lowHeightRule, guillotineRule, createMaxNestingDepthRule(0), panelCustomRules],
      dropPolicyOverrides: {
        emptySpaceBehavior: 'cancel-to-origin',
        tabStackTrigger: 'both',
        allowFloatingClusters: false,
      },
      allowFloatingClusters: false,
      preferredVisualizerId: 'awe.viz.flex-split',
    },
    {
      id: SEAM_PROFILE_IDS.ALTERNATING_BSP,
      name: 'Alternating H/V BSP',
      description: 'Longest-edge BSP splits (wide cells split L/R, tall cells split T/B).',
      tags: ['bsp', 'alternating', 'binary'],
      rules: [
        protectSubheaderRule,
        lowHeightRule,
        createMaxSpanRule(1, false),
        createAlternatingAxisRule('longest-edge'),
        createMaxNestingDepthRule(0),
        panelCustomRules,
      ],
      dropPolicyOverrides: {
        emptySpaceBehavior: 'auto-float',
        tabStackTrigger: 'header-strip',
        allowFloatingClusters: true,
      },
      allowFloatingClusters: true,
      preferredVisualizerId: 'awe.viz.flex-split',
    },
    {
      id: SEAM_PROFILE_IDS.STATIC_GRID,
      name: 'Static 2x2 Grid',
      description: 'Caps splits at 2 columns x 2 body rows (ignores 32px subheaders; stacks tabs when full).',
      tags: ['grid', '2x2', 'bounded'],
      rules: [
        protectSubheaderRule,
        lowHeightRule,
        createMaxSpanRule(1, false),
        createStaticGridCapRule({ maxCols: 2, maxRows: 2 }),
        createMaxNestingDepthRule(0),
        panelCustomRules,
      ],
      dropPolicyOverrides: {
        emptySpaceBehavior: 'cancel-to-origin',
        tabStackTrigger: 'both',
        allowFloatingClusters: false,
      },
      allowFloatingClusters: false,
      preferredVisualizerId: 'awe.viz.flex-split',
    },
  ];
}

export type SeamProfileRegistryListener = (profiles: readonly SeamBehaviorProfile[]) => void;

export class SeamProfileRegistry {
  private readonly profiles = new Map<string, SeamBehaviorProfile>();
  private readonly listeners = new Set<SeamProfileRegistryListener>();

  constructor(initialProfiles: readonly SeamBehaviorProfile[] = []) {
    for (let i = 0; i < initialProfiles.length; i++) {
      this.profiles.set(initialProfiles[i].id, initialProfiles[i]);
    }
  }

  public register(profile: SeamBehaviorProfile): void {
    this.profiles.set(profile.id, profile);
    this.notify();
  }

  public unregister(id: string): boolean {
    const deleted = this.profiles.delete(id);
    if (deleted) this.notify();
    return deleted;
  }

  public get(id: string): SeamBehaviorProfile | undefined {
    return this.profiles.get(id);
  }

  public getAll(): SeamBehaviorProfile[] {
    return Array.from(this.profiles.values());
  }

  public subscribe(listener: SeamProfileRegistryListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = this.getAll();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}

let lazyGlobalRegistry: SeamProfileRegistry | null = null;

/**
 * Lazy singleton returning the built-in SeamProfileRegistry populated with the 5 defaults.
 */
export function getGlobalSeamProfileRegistry(): SeamProfileRegistry {
  if (!lazyGlobalRegistry) {
    lazyGlobalRegistry = new SeamProfileRegistry(createDefaultSeamProfiles());
  }
  return lazyGlobalRegistry;
}
