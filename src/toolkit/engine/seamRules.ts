/**
 * @file engine/seamRules.ts
 * @description Composable, zero-overhead pure predicate rules evaluated during
 * SeamGrid candidate emission (`Pass 0`). Developers can mix, override, disable,
 * or attach per-panel rules via `panel.state.seamRules`.
 * ZERO React, Zustand, or DOM dependencies.
 */

import type {
  SeamRuleContext,
  SeamRuleVerdict,
  SeamZoneRule,
} from './types';

export const SEAM_RULE_IDS = {
  LOW_HEIGHT: 'awe.rule.low-height',
  PROTECT_PANEL_SUBHEADER: 'awe.rule.protect-panel-subheader',
  IGNORE_FULL_2P_SIDE_BY_SIDE: 'awe.rule.ignore-full-2p-side-by-side',
  GUILLOTINE_ONLY: 'awe.rule.guillotine-only',
  MAX_SPAN: 'awe.rule.max-span',
  ALTERNATING_AXIS: 'awe.rule.alternating-axis',
  STATIC_GRID_CAP: 'awe.rule.static-grid-cap',
  MAX_NESTING_DEPTH: 'awe.rule.max-nesting-depth',
  PANEL_CUSTOM_RULES: 'awe.rule.panel-custom-rules',
} as const;

/**
 * Protects non-`app-frame` panel subheader chrome (e.g. Core panel Row-0 subheader strips)
 * from being docked above or sliced across vertically. Guarantees symmetric 4-side inward
 * docking strictly inside each panel's Body while keeping AppFrame's 5-zone shell intact.
 * Developers can opt out by adding `SEAM_RULE_IDS.PROTECT_PANEL_SUBHEADER` to `disabledRuleIds`.
 */
export function createProtectPanelSubheaderRule(): SeamZoneRule {
  return {
    id: SEAM_RULE_IDS.PROTECT_PANEL_SUBHEADER,
    name: 'Protect Panel Subheader Chrome',
    description:
      'Omits drop zones touching a non-app-frame panel subheader so inward docking targets Body uniformly on all 4 sides.',
    evaluate(ctx) {
      if (ctx.hostPanel.variant === 'app-frame') return null;
      if (ctx.subCells.some((c) => c.kind === 'subheader')) {
        return {
          action: 'omit',
          reason: 'Panel subheader chrome is protected; dock into Body or parent seam instead',
        };
      }
      return null;
    },
  };
}

/**
 * Flags narrow vertical seams whose height is below `minPxOverride ?? policy.minHeightThreshold`.
 */
export function createLowHeightRule(minPxOverride?: number): SeamZoneRule {
  return {
    id: SEAM_RULE_IDS.LOW_HEIGHT,
    name: 'Low-H Seam Safety Guard',
    description: 'Flags vertical edges shorter than minHeightThreshold.',
    evaluate(ctx) {
      if (ctx.isHorizEdge) return null;
      const threshold = minPxOverride ?? ctx.policy.minHeightThreshold;
      if (ctx.spanLen < threshold) {
        return {
          action: 'flag',
          reason: `Low height (${Math.round(ctx.spanLen)}px < ${threshold}px min)`,
        };
      }
      return null;
    },
  };
}

/**
 * Omits `FULL · 2P` boundary seams whenever 2 panels sit side-by-side along that seam.
 * Useful when users prefer 1P splits or floating instead of full-span 2P bars.
 */
export function createIgnoreFull2PWhenSideBySideRule(): SeamZoneRule {
  return {
    id: SEAM_RULE_IDS.IGNORE_FULL_2P_SIDE_BY_SIDE,
    name: 'Ignore FULL·2P When Side-by-Side',
    description: 'Omits FULL boundary spans across 2 side-by-side panels.',
    evaluate(ctx) {
      if (!ctx.isFullEdge || ctx.spanCount !== 2) return null;
      const panelCells = ctx.subCells.filter((c) => c.kind === 'panel').length;
      if (panelCells >= 2) {
        return {
          action: 'omit',
          reason: 'Omitted FULL·2P across side-by-side panels',
        };
      }
      return null;
    },
  };
}

/**
 * Enforces standard Guillotine Split Tree constraints:
 * allows 1P cell splits and outer FULL root boundaries, omitting interior cross-wall 2P/3P+ spans.
 */
export function createGuillotineOnlyRule(): SeamZoneRule {
  return {
    id: SEAM_RULE_IDS.GUILLOTINE_ONLY,
    name: 'Guillotine Split Tree Only',
    description: 'Omits interior cross-wall multi-cell spans; allows 1P splits and FULL outer edges.',
    evaluate(ctx) {
      if (ctx.spanCount > 1 && !ctx.isFullEdge) {
        return {
          action: 'omit',
          reason: 'Guillotine mode allows 1P splits or FULL outer edges only',
        };
      }
      return null;
    },
  };
}

/**
 * Caps maximum cell span along any seam edge.
 */
export function createMaxSpanRule(maxSpan: number, allowFullBoundary = true): SeamZoneRule {
  return {
    id: SEAM_RULE_IDS.MAX_SPAN,
    name: `Max Span (${maxSpan}P)`,
    description: `Omits seams spanning more than ${maxSpan} cells.`,
    evaluate(ctx) {
      if (allowFullBoundary && ctx.isFullEdge) return null;
      if (ctx.spanCount > maxSpan) {
        return {
          action: 'omit',
          reason: `Span ${ctx.spanCount}P exceeds maxSpan=${maxSpan}P`,
        };
      }
      return null;
    },
  };
}

/**
 * Enforces Alternating H/V Binary Space Partitioning (BSP):
 * - `longest-edge`: splits wide cells vertically (Left/Right) and tall cells horizontally (Top/Bottom).
 * - `depth-parity`: strictly alternates vertical vs. horizontal axis based on track depth parity.
 */
export function createAlternatingAxisRule(
  mode: 'longest-edge' | 'depth-parity' = 'longest-edge'
): SeamZoneRule {
  return {
    id: SEAM_RULE_IDS.ALTERNATING_AXIS,
    name: `Alternating H/V BSP (${mode})`,
    description: 'Allows splitting along one deterministic axis per cell.',
    evaluate(ctx) {
      if (ctx.subCells.length !== 1) {
        return { action: 'omit', reason: 'Alternating BSP operates on 1P cells only' };
      }
      const cell = ctx.subCells[0];
      if (mode === 'depth-parity') {
        const flexRows = ctx.hostGrid.rowTracks.filter((t) => t.fixedPx === null).length;
        const expectHoriz = (ctx.hostGrid.colTracks.length + flexRows) % 2 === 1;
        if (ctx.isHorizEdge !== expectHoriz) {
          return { action: 'omit', reason: 'Alternating parity requires perpendicular axis' };
        }
        return null;
      }

      const cellW = Math.max(1, (ctx.colPos[cell.c1] ?? 0) - (ctx.colPos[cell.c0] ?? 0));
      const cellH = Math.max(1, (ctx.rowPos[cell.r1] ?? 0) - (ctx.rowPos[cell.r0] ?? 0));
      const preferHoriz = cellH > cellW;
      if (ctx.isHorizEdge !== preferHoriz) {
        return {
          action: 'omit',
          reason: `Longest-edge axis is ${preferHoriz ? 'horizontal (Top/Bottom)' : 'vertical (Left/Right)'}`,
        };
      }
      return null;
    },
  };
}

/**
 * Caps total column & flexible body row counts (for Static 2x2 / NxM grid profiles).
 * Fixed-height subheader rows (e.g. AppFrame menu bar) do NOT consume a body row slot.
 */
export function createStaticGridCapRule(caps: {
  readonly maxCols: number;
  readonly maxRows: number;
}): SeamZoneRule {
  return {
    id: SEAM_RULE_IDS.STATIC_GRID_CAP,
    name: `Static Grid Cap (${caps.maxCols}x${caps.maxRows})`,
    description: `Caps grid at ${caps.maxCols} columns and ${caps.maxRows} body rows.`,
    evaluate(ctx) {
      const hasAnyPanel = ctx.hostGrid.cells.some((c) => c.kind === 'panel');
      // Always allow populating an empty AppFrame's single flexible self-body slot
      if (
        ctx.hostPanel.variant === 'app-frame' &&
        !hasAnyPanel &&
        ctx.subCells.length === 1 &&
        ctx.subCells[0].kind === 'self-body'
      ) {
        return null;
      }

      const colCount = ctx.hostGrid.colTracks.length;
      const flexRowCount = ctx.hostGrid.rowTracks.filter((t) => t.fixedPx === null).length;

      if (!ctx.isHorizEdge && colCount >= caps.maxCols) {
        return {
          action: 'omit',
          reason: `Static grid column cap (${caps.maxCols}) reached`,
        };
      }
      if (ctx.isHorizEdge && flexRowCount >= caps.maxRows) {
        return {
          action: 'omit',
          reason: `Static grid row cap (${caps.maxRows}) reached`,
        };
      }
      return null;
    },
  };
}

/**
 * Caps nested sub-panel splitting depth (0 = root containers/top-level panels only).
 */
export function createMaxNestingDepthRule(maxDepth: number): SeamZoneRule {
  return {
    id: SEAM_RULE_IDS.MAX_NESTING_DEPTH,
    name: `Max Nesting Depth (${maxDepth})`,
    description: `Omits inward drop zones beyond nesting depth ${maxDepth}.`,
    evaluate(ctx) {
      if (ctx.treeDepth > maxDepth) {
        return {
          action: 'omit',
          reason: `Nesting depth ${ctx.treeDepth} exceeds maxDepth=${maxDepth}`,
        };
      }
      return null;
    },
  };
}

/**
 * Executes any custom `SeamZoneRule[]` attached directly on `hostPanel.state.seamRules`
 * or `draggedPanel.state.seamRules` so panels can customize docking interaction per-panel.
 */
export function createPanelCustomRulesEvaluator(): SeamZoneRule {
  return {
    id: SEAM_RULE_IDS.PANEL_CUSTOM_RULES,
    name: 'Per-Panel Custom Rules',
    description: 'Evaluates optional seamRules attached on hostPanel or draggedPanel.',
    evaluate(ctx) {
      const hostRules = Array.isArray(ctx.hostPanel.state?.seamRules)
        ? (ctx.hostPanel.state!.seamRules as SeamZoneRule[])
        : [];
      const dragRules = Array.isArray(ctx.draggedPanel?.state?.seamRules)
        ? (ctx.draggedPanel!.state!.seamRules as SeamZoneRule[])
        : [];

      if (hostRules.length === 0 && dragRules.length === 0) return null;
      return evaluateSeamRules([...hostRules, ...dragRules], ctx);
    },
  };
}

/**
 * Deterministic rule chain evaluator:
 * - `'omit'` short-circuits immediately.
 * - First `'flag'` records warning metadata while continuing to check subsequent `'omit'` rules.
 */
export function evaluateSeamRules(
  rules: readonly SeamZoneRule[],
  ctx: SeamRuleContext
): SeamRuleVerdict {
  let flagVerdict: SeamRuleVerdict | null = null;
  let badgeOverride: string | undefined;

  for (let i = 0; i < rules.length; i++) {
    const verdict = rules[i].evaluate(ctx);
    if (!verdict) continue;
    if (verdict.badgeOverride) {
      badgeOverride = verdict.badgeOverride;
    }
    if (verdict.action === 'omit') {
      return verdict;
    }
    if (verdict.action === 'flag' && !flagVerdict) {
      flagVerdict = verdict;
    }
  }

  if (flagVerdict) {
    return badgeOverride && !flagVerdict.badgeOverride
      ? { ...flagVerdict, badgeOverride }
      : flagVerdict;
  }

  return badgeOverride ? { action: 'allow', badgeOverride } : { action: 'allow' };
}
