import { it, suiteHeader, runIfDirect } from './harness';
import { CollapseManager } from '../../src/toolkit/CollapseManager';
import { Panel } from '../../src/toolkit/types';

export function runCollapseEngineSuite() {
  suiteHeader(16, 'Panel Collapse Engine & State Fidelity Invariants');

  it('Captures pre-collapse geometry in state.collapsedState and collapses cleanly', () => {
    const floatingPanel: Panel = {
      id: 'quick-actions',
      title: 'Quick Actions',
      type: 'quick-actions',
      zone: 'floating',
      variant: 'standard',
      floatingPos: { x: 380, y: 150, width: 46, height: 260, zIndex: 605 },
    };

    const collapsed = CollapseManager.collapse(floatingPanel, 'tab-strip');
    if (!collapsed.isCollapsed) throw new Error('Expected isCollapsed to be true');
    if (collapsed.collapseMode !== 'tab-strip') throw new Error('Expected collapseMode to be tab-strip');
    if (!collapsed.state?.collapsedState) throw new Error('Expected pre-collapse snapshot in state.collapsedState');
    if (collapsed.state.collapsedState.originalPos?.width !== 46) throw new Error('Expected original width 46');
    if (collapsed.state.collapsedState.originalPos?.height !== 260) throw new Error('Expected original height 260');
  });

  it('Restores exact original coordinates and dimensions on expand', () => {
    const floatingPanel: Panel = {
      id: 'quick-actions',
      title: 'Quick Actions',
      type: 'quick-actions',
      zone: 'floating',
      variant: 'standard',
      floatingPos: { x: 380, y: 150, width: 46, height: 260, zIndex: 605 },
    };

    const collapsed = CollapseManager.collapse(floatingPanel, 'tab-strip');
    const expanded = CollapseManager.expand(collapsed);

    if (expanded.isCollapsed) throw new Error('Expected isCollapsed to be false');
    if (expanded.floatingPos?.width !== 46) throw new Error('Expected restored width 46');
    if (expanded.floatingPos?.height !== 260) throw new Error('Expected restored height 260');
    if (expanded.state?.collapsedState !== undefined) throw new Error('Expected collapsed snapshot to be cleared on restore');
  });

  it('Evaluates panel orientation correctly for Line Collapse (Variant i)', () => {
    const verticalPanel: Panel = {
      id: 'tools-col',
      title: 'Tools Column',
      type: 'toolbar',
      zone: 'floating',
      variant: 'standard',
      state: { orientation: 'col' },
      floatingPos: { x: 100, y: 100, width: 48, height: 400, zIndex: 600 },
    };

    const horizontalPanel: Panel = {
      id: 'tools-row',
      title: 'Tools Row',
      type: 'toolbar',
      zone: 'floating',
      variant: 'standard',
      state: { orientation: 'row' },
      floatingPos: { x: 100, y: 100, width: 400, height: 48, zIndex: 600 },
    };

    if (CollapseManager.getOrientation(verticalPanel) !== 'col') throw new Error('Expected column orientation');
    if (CollapseManager.getOrientation(horizontalPanel) !== 'row') throw new Error('Expected row orientation');

    const vertLineDims = CollapseManager.getDimensions(
      CollapseManager.collapse(verticalPanel, 'line'),
      verticalPanel.floatingPos
    );
    if (vertLineDims.width !== 6) throw new Error('Vertical line collapse width must be 6px');
    if (vertLineDims.height !== 400) throw new Error('Vertical line collapse height must preserve column height');

    const horizLineDims = CollapseManager.getDimensions(
      CollapseManager.collapse(horizontalPanel, 'line'),
      horizontalPanel.floatingPos
    );
    if (horizLineDims.width !== 400) throw new Error('Horizontal line collapse width must preserve row width');
    if (horizLineDims.height !== 6) throw new Error('Horizontal line collapse height must be 6px');
  });

  it('Computes radial dial and circle panel collapse dimensions (Variant iii)', () => {
    const radialDialCenter: Panel = {
      id: 'dial-1',
      title: 'Radial Dial Center',
      type: 'radial-palette',
      zone: 'floating',
      variant: 'standard',
      state: { shape: 'circle', isCircle: true, headerPlacement: 'center' },
      floatingPos: { x: 500, y: 200, width: 220, height: 220, zIndex: 650 },
    };

    const radialDialTop: Panel = {
      id: 'dial-2',
      title: 'Radial Dial Top',
      type: 'radial-palette',
      zone: 'floating',
      variant: 'standard',
      state: { shape: 'circle', isCircle: true, headerPlacement: 'top' },
      floatingPos: { x: 500, y: 200, width: 220, height: 220, zIndex: 650 },
    };

    const centerDims = CollapseManager.getDimensions(
      CollapseManager.collapse(radialDialCenter, 'radial-hub'),
      radialDialCenter.floatingPos
    );
    if (centerDims.width !== 64 || centerDims.height !== 64) {
      throw new Error(`Center radial dial collapse expected 64x64, got ${centerDims.width}x${centerDims.height}`);
    }

    const topDims = CollapseManager.getDimensions(
      CollapseManager.collapse(radialDialTop, 'radial-hub'),
      radialDialTop.floatingPos
    );
    if (topDims.width !== 120 || topDims.height !== 32) {
      throw new Error(`Top radial dial collapse expected 120x32, got ${topDims.width}x${topDims.height}`);
    }
  });
}

runIfDirect(import.meta.url, runCollapseEngineSuite);
