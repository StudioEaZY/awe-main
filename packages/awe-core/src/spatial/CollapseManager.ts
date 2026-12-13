import { Panel, FloatingPosition } from '../types';
import type { SeamGrid } from '../engine/types';
import { globalShapeRegistry } from '../shapes/ShapeRegistry';

export type CollapseVariant = 'line' | 'tab-strip' | 'icon-only' | 'radial-hub' | 'header-only' | 'custom';
export type TabStackCollapseMode = 'keep-strip' | 'collapse-all';

export interface CollapsedSnapshot {
  originalPos?: FloatingPosition;
  originalSize?: { width: number; height: number };
  orientation?: 'row' | 'col' | 'horizontal' | 'vertical';
  mode?: CollapseVariant;
  isDeepCollapsed?: boolean;
  deepAxis?: 'horizontal' | 'vertical';
  timestamp: number;
}

/**
 * CollapseManager (Baremetal Core Engine)
 * Pure layout math and state transition rules for collapsible workspace panels (floating & docked).
 *
 * Invariants:
 * 1. State Fidelity: Captures and stores pre-collapse geometry in `panel.state.collapsedState`.
 * 2. Normalization on Release: Restores exact original coordinates and dimensions without losing layout sync.
 * 3. Tab-Strip & Orientation Awareness: Considers active `tabPosition` (`left`/`right` vs `top`/`bottom`),
 *    `window` `handleLocation`, and panel orientation (`row` vs `col`).
 */
export class CollapseManager {
  /**
   * Determine effective panel orientation for collapse calculation.
   * Respects tab-strip placement on any variant (`left`/`right` tab strips collapse along column width).
   */
  public static getOrientation(panel: Panel): 'col' | 'row' {
    const hasTabs = Boolean(panel.state?.isTab || (panel.state?.tabs && panel.state.tabs.length > 1));
    const tabPos = panel.state?.tabPosition as string | undefined;
    if (hasTabs && (tabPos === 'left' || tabPos === 'right')) return 'col';
    if (hasTabs && (tabPos === 'top' || tabPos === 'bottom')) return 'row';

    if (panel.variant === 'window') {
      const handleLoc = panel.state?.handleLocation as string | undefined;
      if (handleLoc === 'left' || handleLoc === 'right') return 'col';
    }

    if (panel.variant === 'core' || panel.variant === 'window') return 'col';
    const stateOrientation = panel.state?.orientation;
    if (stateOrientation === 'row' || stateOrientation === 'horizontal') return 'row';
    if (stateOrientation === 'col' || stateOrientation === 'vertical') return 'col';
    if (panel.zone === 'bottom' || panel.zone === 'center') return 'row';
    if (panel.floatingPos) {
      return (panel.floatingPos.width || 0) >= (panel.floatingPos.height || 0) ? 'row' : 'col';
    }
    return 'col';
  }

  /**
   * Resolves the physical SeamGrid rail / collapse fold axis:
   * - `'vertical'` -> tall vertical rail (collapses panel WIDTH: e.g. left/right sidebar, left/right tab strip)
   * - `'horizontal'` -> wide horizontal rail (collapses panel HEIGHT: e.g. top/bottom tray, center canvas, split sidebar rows)
   */
  public static resolveCollapseAxis(panel: Panel, hostGrid?: SeamGrid): 'horizontal' | 'vertical' {
    let preferred: 'horizontal' | 'vertical' | null = null;

    const hasTabs = Boolean(panel.state?.isTab || (panel.state?.tabs && panel.state.tabs.length > 1));
    const tabPos = panel.state?.tabPosition as string | undefined;
    if (hasTabs) {
      if (tabPos === 'left' || tabPos === 'right') preferred = 'vertical';
      else if (tabPos === 'top' || tabPos === 'bottom') preferred = 'horizontal';
    }

    if (!preferred && panel.variant === 'window') {
      const handleLoc = panel.state?.handleLocation as string | undefined;
      if (handleLoc === 'left' || handleLoc === 'right') preferred = 'vertical';
      else if (handleLoc === 'bottom') preferred = 'horizontal';
    }

    const stateOrient = panel.state?.orientation;
    if (!preferred) {
      if (stateOrient === 'row' || stateOrient === 'horizontal') preferred = 'horizontal';
      else if (stateOrient === 'col' || stateOrient === 'vertical') preferred = 'vertical';
    }

    if (
      !preferred &&
      panel.variant === 'standard' &&
      (Array.isArray(panel.state?.sizing?.discreteWidths) ||
        (typeof panel.state?.sizing?.minWidth === 'number' && !panel.state?.sizing?.minHeight))
    ) {
      preferred = 'vertical';
    }

    if (!preferred) {
      if (panel.zone === 'top' || panel.zone === 'bottom' || panel.zone === 'center') preferred = 'horizontal';
      else if (panel.zone === 'left' || panel.zone === 'right') preferred = 'vertical';
      else preferred = this.getOrientation(panel) === 'row' ? 'horizontal' : 'vertical';
    }

    if (hostGrid) {
      const cell = hostGrid.cells.find((c) => c.kind === 'panel' && c.panelId === panel.id);
      if (cell) {
        const canFoldCol =
          cell.c1 - cell.c0 === 1 &&
          hostGrid.colTracks.length > 1 &&
          !hostGrid.cells.some(
            (other) =>
              other.id !== cell.id &&
              other.kind !== 'subheader' &&
              other.c0 === cell.c0 &&
              other.c1 === cell.c1
          );
        const canFoldRow =
          cell.r1 - cell.r0 === 1 &&
          hostGrid.rowTracks.length > 1 &&
          !hostGrid.cells.some(
            (other) =>
              other.id !== cell.id &&
              other.kind !== 'subheader' &&
              other.r0 === cell.r0 &&
              other.r1 === cell.r1
          );

        if (preferred === 'vertical' && !canFoldCol && canFoldRow) return 'horizontal';
        if (preferred === 'horizontal' && !canFoldRow && canFoldCol) return 'vertical';
      }
    }

    return preferred;
  }

  /**
   * Collapse panel into target mode while capturing pristine pre-collapse geometry.
   */
  public static collapse(
    panel: Panel,
    mode: CollapseVariant = 'tab-strip',
    options?: { customSize?: number; deep?: boolean; railPx?: number; axis?: 'horizontal' | 'vertical' }
  ): Panel {
    const orientation = this.getOrientation(panel);
    const axis = options?.axis ?? this.resolveCollapseAxis(panel);
    const existingSnapshot: CollapsedSnapshot | undefined = panel.state?.collapsedState;
    const isDeep = Boolean(options?.deep);

    const snapshot: CollapsedSnapshot = existingSnapshot
      ? {
          ...existingSnapshot,
          mode,
          isDeepCollapsed: isDeep,
          deepAxis: axis,
        }
      : {
          originalPos: panel.floatingPos ? { ...panel.floatingPos } : undefined,
          originalSize: panel.floatingPos
            ? { width: panel.floatingPos.width, height: panel.floatingPos.height }
            : undefined,
          orientation,
          mode,
          isDeepCollapsed: isDeep,
          deepAxis: axis,
          timestamp: Date.now(),
        };

    const resolvedMode = isDeep ? 'line' : mode;
    const defaultSize = isDeep
      ? (options?.railPx ?? 16)
      : resolvedMode === 'line'
        ? 6
        : 28;

    return {
      ...panel,
      isCollapsed: true,
      collapseMode: resolvedMode as any,
      collapsedSize: options?.customSize || panel.collapsedSize || defaultSize,
      state: {
        ...panel.state,
        collapsedState: snapshot,
        lastCollapseMode: resolvedMode,
        isDeepCollapsed: isDeep,
        deepCollapseAxis: axis,
      },
    };
  }

  /**
   * Deep Collapse helper: collapses docked or floating panel down to a slim rail (`2x∞` visual).
   */
  public static deepCollapse(
    panel: Panel,
    options?: { railPx?: number; axis?: 'horizontal' | 'vertical' }
  ): Panel {
    return this.collapse(panel, 'line', {
      deep: true,
      railPx: options?.railPx ?? 16,
      customSize: options?.railPx ?? 16,
      axis: options?.axis,
    });
  }

  /**
   * Expand/restore panel back to pristine pre-collapse geometry.
   */
  public static expand(panel: Panel): Panel {
    const snapshot: CollapsedSnapshot | undefined = panel.state?.collapsedState;

    let restoredFloatingPos: FloatingPosition | undefined = panel.floatingPos;
    if (snapshot?.originalPos && panel.floatingPos) {
      restoredFloatingPos = {
        ...panel.floatingPos,
        width: snapshot.originalPos.width,
        height: snapshot.originalPos.height,
      };
    }

    return {
      ...panel,
      isCollapsed: false,
      floatingPos: restoredFloatingPos,
      state: {
        ...panel.state,
        collapsedState: undefined,
        isDeepCollapsed: false,
        deepCollapseAxis: undefined,
      },
    };
  }

  /**
   * Toggle collapse state.
   */
  public static toggle(
    panel: Panel,
    preferredMode: CollapseVariant = 'tab-strip',
    options?: { deep?: boolean; railPx?: number; axis?: 'horizontal' | 'vertical' }
  ): Panel {
    if (panel.isCollapsed) {
      if (options?.deep && !panel.state?.isDeepCollapsed) {
        return this.deepCollapse(panel, { railPx: options.railPx, axis: options.axis });
      }
      return this.expand(panel);
    }
    if (options?.deep) return this.deepCollapse(panel, { railPx: options.railPx, axis: options.axis });
    return this.collapse(panel, preferredMode, { axis: options?.axis });
  }

  /**
   * Calculate effective display dimensions based on collapse mode, tab strip position, and orientation.
   */
  public static getDimensions(
    panel: Panel,
    currentPos?: { width: number; height: number }
  ): { width: number | string; height: number | string } {
    if (!panel.isCollapsed) {
      return {
        width: currentPos?.width ?? '100%',
        height: currentPos?.height ?? '100%',
      };
    }

    const shapeAdapter = globalShapeRegistry.resolve(panel);
    if (shapeAdapter.collapsedSize) {
      return shapeAdapter.collapsedSize;
    }

    const orientation = this.getOrientation(panel);
    const axis =
      (panel.state?.deepCollapseAxis as 'horizontal' | 'vertical' | undefined) ??
      this.resolveCollapseAxis(panel);
    const mode = (panel.collapseMode || 'tab-strip') as CollapseVariant;

    // Radial Hub custom collapse dimensions (shape-agnostic variant)
    if (mode === 'radial-hub') {
      const placement = panel.state?.headerPlacement || 'center';
      if (placement === 'center') return { width: 64, height: 64 };
      if (placement === 'top') return { width: 120, height: 32 };
      return { width: 32, height: 32 };
    }

    // Variant i / Deep Rail: slim 6px-16px rail along fold axis
    if (mode === 'line' || panel.state?.isDeepCollapsed) {
      const railThickness = panel.state?.isDeepCollapsed ? 16 : (panel.collapsedSize || 6);
      if (axis === 'vertical' || orientation === 'col') {
        return { width: railThickness, height: currentPos?.height ?? '100%' };
      }
      return { width: currentPos?.width ?? '100%', height: railThickness };
    }

    // Variant ii: Tab Strip / Header Only
    if (mode === 'tab-strip' || mode === 'header-only') {
      const headerThickness = panel.collapsedSize || 28;
      const tabPos = panel.state?.tabPosition as string | undefined;
      if (tabPos === 'left' || tabPos === 'right' || orientation === 'col' && tabPos === 'left') {
        return { width: headerThickness, height: currentPos?.height ?? '100%' };
      }
      return { width: currentPos?.width ?? '100%', height: headerThickness };
    }

    // Icon only mode
    if (mode === 'icon-only') {
      return {
        width: panel.collapsedSize || 46,
        height: currentPos?.height ?? '100%',
      };
    }

    return {
      width: currentPos?.width ?? '100%',
      height: currentPos?.height ?? '100%',
    };
  }
}
