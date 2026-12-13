import { globalVisualizerRegistry } from '../../../toolkit/engine/visualizerRegistry';
import {
  SEAM_EDGE_LINE_VISUALIZER_ID,
  registerCoreEdgeLineVisualizer,
} from '../../../toolkit/visualizers/SeamEdgeLineVisualizer';
import { SeamBandsVisualizer } from './SeamBandsVisualizer';
import {
  CompassDockVisualizer,
  resolveCompassPointerTarget,
} from './CompassDockVisualizer';
import {
  FlexSplitVisualizer,
  resolveFlexSplitPointerTarget,
} from './FlexSplitVisualizer';

export { SeamBandsVisualizer } from './SeamBandsVisualizer';
export {
  CompassDockVisualizer,
  resolveCompassPointerTarget,
  findCompassPanelSideZone,
} from './CompassDockVisualizer';
export {
  FlexSplitVisualizer,
  resolveFlexSplitPointerTarget,
} from './FlexSplitVisualizer';
export {
  ContextualTabOverlay,
  ClampedFloatingBadge,
} from './ContextualTabOverlay';

export const DEFAULT_VISUALIZER_IDS = {
  SEAM_BANDS: 'awe.viz.seam-bands',
  EDGE_LINE: SEAM_EDGE_LINE_VISUALIZER_ID,
  COMPASS_DOCK: 'awe.viz.compass-dock',
  FLEX_SPLIT: 'awe.viz.flex-split',
} as const;

/**
 * Registers the built-in production visualizers idempotently.
 */
export function registerDefaultVisualizers(): void {
  registerCoreEdgeLineVisualizer(false);
  if (!globalVisualizerRegistry.get(DEFAULT_VISUALIZER_IDS.SEAM_BANDS)) {
    globalVisualizerRegistry.register(
      {
        id: DEFAULT_VISUALIZER_IDS.SEAM_BANDS,
        name: 'SeamGrid Concentric Bands',
        description: 'Concentric 1P / 2P / 3P+ / FULL seam bands with Ghost Drop Preview',
        priority: 10,
        renderer: SeamBandsVisualizer,
      },
      true
    );
  }
  if (!globalVisualizerRegistry.get(DEFAULT_VISUALIZER_IDS.COMPASS_DOCK)) {
    globalVisualizerRegistry.register(
      {
        id: DEFAULT_VISUALIZER_IDS.COMPASS_DOCK,
        name: 'Docking Compass',
        description: 'Interactive 5-way Docking Compass rose + outer root edge paddles',
        priority: 15,
        renderer: CompassDockVisualizer,
        resolvePointerTarget: resolveCompassPointerTarget,
      },
      false
    );
  }
  if (!globalVisualizerRegistry.get(DEFAULT_VISUALIZER_IDS.FLEX_SPLIT)) {
    globalVisualizerRegistry.register(
      {
        id: DEFAULT_VISUALIZER_IDS.FLEX_SPLIT,
        name: 'Flex Split Preview',
        description: 'Interactive directional split & center tab-stack preview box',
        priority: 15,
        renderer: FlexSplitVisualizer,
        resolvePointerTarget: resolveFlexSplitPointerTarget,
      },
      false
    );
  }
}
