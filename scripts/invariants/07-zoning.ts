import { it, suiteHeader, runIfDirect } from './harness';
import { createSeamLayoutEngine } from '../../src/toolkit/seamEngineAdapter';
import { createClassicIdeLayoutEngine, createTabbedStackEngine } from '../../src/toolkit-extended/engines';
import { globalVisualizerRegistry } from '../../src/toolkit/engine/visualizerRegistry';
import {
  SEAM_EDGE_LINE_VISUALIZER_ID,
  registerCoreEdgeLineVisualizer,
} from '../../src/toolkit/visualizers/SeamEdgeLineVisualizer';

export function runZoningSuite() {
  suiteHeader(7, 'Unified LayoutEngineAdapter Suite (SeamGrid, Classic IDE, TabbedStack)');

  it('Core ships createSeamLayoutEngine as default engine with Edge Line visualizer support', () => {
    const engine = createSeamLayoutEngine();
    if (engine.id !== 'awe.engine.seam-grid') {
      throw new Error(`Expected engine id 'awe.engine.seam-grid', got '${engine.id}'`);
    }
    registerCoreEdgeLineVisualizer(false);
    if (!globalVisualizerRegistry.get(SEAM_EDGE_LINE_VISUALIZER_ID)) {
      throw new Error('Core Edge Line visualizer failed to register');
    }
  });

  it('Extended ships standalone Classic IDE engine with zero SeamGrid coupling', () => {
    const classic = createClassicIdeLayoutEngine({ leftWidth: 240, rightWidth: 280, bottomHeight: 160 });
    if (classic.id !== 'awe.engine.classic-ide') {
      throw new Error(`Expected engine id 'awe.engine.classic-ide', got '${classic.id}'`);
    }
    if (typeof classic.renderRoot !== 'function') {
      throw new Error('Expected createClassicIdeLayoutEngine to expose renderRoot');
    }
  });

  it('Extended ships TabbedStack engine built on SeamGrid primitives', () => {
    const tabbed = createTabbedStackEngine();
    if (tabbed.id !== 'awe.engine.tabbed-stack') {
      throw new Error(`Expected engine id 'awe.engine.tabbed-stack', got '${tabbed.id}'`);
    }
    if (tabbed.getActiveProfileId?.() !== 'tabbed-stack') {
      throw new Error(`Expected activeProfileId 'tabbed-stack', got '${tabbed.getActiveProfileId?.()}'`);
    }
  });
}

runIfDirect(import.meta.url, runZoningSuite);
