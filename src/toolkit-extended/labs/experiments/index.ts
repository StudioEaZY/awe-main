import ExperimentalZoningLab from './ExperimentalZoningLab';
import { globalZoningRegistry } from '../../zoning/ZoningRegistry';

export { default as ExperimentalZoningLab } from './ExperimentalZoningLab';
export {
  SeamEdgeLineVisualizer,
  SEAM_EDGE_LINE_VISUALIZER_ID,
  registerSeamEdgeLineExperiment,
} from './SeamEdgeLineVisualizer';

/**
 * Registers ExperimentalZoningLab in the globalZoningRegistry.
 * 
 * @internal
 * @experimental
 */
export function registerExperimentalZoningLab(): void {
  if (!globalZoningRegistry.get('experimental-lab')) {
    globalZoningRegistry.register({
      id: 'experimental-lab',
      name: 'Experimental Zoning Lab (Sandbox)',
      category: 'template',
      description: 'Isolated testbed duplicated from EaZY Zoning with debug HUDs and node inspection for prototyping absurdly new features.',
      component: ExperimentalZoningLab,
      metadata: {
        author: 'Developer Experiments',
        version: '0.1.0-alpha',
        tags: ['experiment', 'sandbox', 'testbed', 'prototyping', 'eazy-derivative'],
      },
    });
  }
}

// Auto-register when lab_learn experiments module is imported
registerExperimentalZoningLab();
