import { Panel, FloatingPosition } from './types';

export type CollapseVariant = 'line' | 'tab-strip' | 'icon-only' | 'radial-hub' | 'header-only' | 'custom';

export interface CollapsedSnapshot {
  originalPos?: FloatingPosition;
  originalSize?: { width: number; height: number };
  orientation?: 'row' | 'col' | 'horizontal' | 'vertical';
  mode?: CollapseVariant;
  timestamp: number;
}

/**
 * CollapseManager (Baremetal Core Engine)
 * Pure layout math and state transition rules for collapsible workspace panels.
 *
 * Invariants:
 * 1. State Fidelity: Captures and stores pre-collapse geometry in `panel.state.collapsedState`.
 * 2. Normalization on Release: Restores exact original coordinates and dimensions without losing layout sync.
 * 3. Orientation Awareness: Evaluates panel orientation (`row` vs `col`) to determine horizontal vs vertical collapse.
 */
export class CollapseManager {
  /**
   * Determine effective panel orientation for collapse calculation
   */
  public static getOrientation(panel: Panel): 'col' | 'row' {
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
   * Collapse panel into target mode while capturing pristine pre-collapse geometry
   */
  public static collapse(
    panel: Panel,
    mode: CollapseVariant = 'tab-strip',
    options?: { customSize?: number }
  ): Panel {
    const orientation = this.getOrientation(panel);
    const existingSnapshot: CollapsedSnapshot | undefined = panel.state?.collapsedState;

    const snapshot: CollapsedSnapshot = existingSnapshot || {
      originalPos: panel.floatingPos ? { ...panel.floatingPos } : undefined,
      originalSize: panel.floatingPos
        ? { width: panel.floatingPos.width, height: panel.floatingPos.height }
        : undefined,
      orientation,
      mode,
      timestamp: Date.now(),
    };

    return {
      ...panel,
      isCollapsed: true,
      collapseMode: mode as any,
      collapsedSize: options?.customSize || panel.collapsedSize || (mode === 'line' ? 6 : 28),
      state: {
        ...panel.state,
        collapsedState: snapshot,
        lastCollapseMode: mode,
      },
    };
  }

  /**
   * Expand/restore panel back to pristine pre-collapse geometry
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
      },
    };
  }

  /**
   * Toggle collapse state
   */
  public static toggle(panel: Panel, preferredMode: CollapseVariant = 'tab-strip'): Panel {
    return panel.isCollapsed ? this.expand(panel) : this.collapse(panel, preferredMode);
  }

  /**
   * Calculate effective display dimensions based on collapse mode and orientation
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

    const orientation = this.getOrientation(panel);
    const mode = (panel.collapseMode || 'tab-strip') as CollapseVariant;
    const isCircle = Boolean(panel.state?.shape === 'circle' || panel.state?.isCircle);

    // Circle / Radial Dial custom collapse
    if (isCircle) {
      const placement = panel.state?.headerPlacement || 'center';
      if (placement === 'center') return { width: 64, height: 64 };
      if (placement === 'top') return { width: 120, height: 32 };
      return { width: 32, height: 32 }; // frameless trigger
    }

    // Variant i: Shimmer Line (4px–6px thick)
    if (mode === 'line') {
      const lineThickness = panel.collapsedSize || 6;
      if (orientation === 'col') {
        // Vertical line
        return { width: lineThickness, height: currentPos?.height ?? '100%' };
      } else {
        // Horizontal line
        return { width: currentPos?.width ?? '100%', height: lineThickness };
      }
    }

    // Variant ii: Tab Strip / Header Only
    if (mode === 'tab-strip' || mode === 'header-only') {
      const headerThickness = panel.collapsedSize || 28;
      if (orientation === 'col' && panel.state?.tabPosition === 'left') {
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
