import { it, suiteHeader, runIfDirect } from './harness';
import {
  SettledSize,
  ViewLifetimeManager,
  VisualizerRegistry,
} from '../../src/toolkit/engine';

export function runLifetimeAndDeferredResizeSuite() {
  suiteHeader('19c', 'Zero-Remount ViewLifetimeManager & Deferred Resize Notifications');

  it('Suppresses settled resize notifications mid-interaction while firing 60fps geometry updates, then settles ONCE on endInteraction', () => {
    const mgr = new ViewLifetimeManager('geometry-overlay', 0);

    let mockRect = { left: 10, top: 20, width: 300, height: 200 };
    const mockEl = {
      getBoundingClientRect: () => ({ ...mockRect }),
    } as unknown as HTMLElement;

    let geometryTicks = 0;
    const settledEvents: SettledSize[] = [];

    mgr.subscribe(() => {
      geometryTicks++;
    });
    mgr.subscribeSettledResize('view-canvas', (size) => {
      settledEvents.push(size);
    });

    mgr.registerSlot('view-canvas', mockEl, {
      panelId: 'p-canvas',
      visible: true,
      zIndex: 15,
      isFloating: false,
      depth: 1,
      suggestedOrientation: 'col',
    });

    const getSettledCount = (): number => settledEvents.length;

    if (getSettledCount() !== 1 || settledEvents[0].width !== 300) {
      throw new Error(`Expected initial settled size 300x200, got ${JSON.stringify(settledEvents)}`);
    }

    // Begin seam drag interaction: resize 5 times mid-drag
    mgr.beginInteraction('seam-resize');
    for (let step = 1; step <= 5; step++) {
      mockRect = { left: 10, top: 20, width: 300 + step * 40, height: 200 + step * 10 };
      mgr.syncAllRects();
    }

    // CSS geometry channel MUST have updated live during drag, while settled resize stayed suppressed!
    if (geometryTicks < 5) {
      throw new Error(`Expected >= 5 live geometry updates during drag, got ${geometryTicks}`);
    }
    if (getSettledCount() !== 1) {
      throw new Error(`Expected settled resize to remain suppressed mid-drag (count=1), got ${getSettledCount()}`);
    }

    // End seam drag interaction -> fires EXACTLY ONCE with final 500x250 dimensions!
    mgr.endInteraction('seam-resize');
    if (getSettledCount() !== 2 || settledEvents[1].width !== 500 || settledEvents[1].height !== 250) {
      throw new Error(`Expected single settled resize 500x250 on endInteraction, got ${JSON.stringify(settledEvents)}`);
    }

    // Ending another interaction with unchanged dimensions must NOT fire a duplicate resize
    mgr.beginInteraction('floating-move');
    mockRect = { left: 120, top: 80, width: 500, height: 250 }; // moved X/Y only, size unchanged!
    mgr.syncAllRects();
    mgr.endInteraction('floating-move');
    if (getSettledCount() !== 2) {
      throw new Error('Moving a floating panel without changing width/height must not trigger settled resize');
    }

    mgr.dispose();
  });

  it('Switches cleanly between geometry-overlay and portal-pool and supports concurrent VisualizerRegistry sorting', () => {
    const mgr = new ViewLifetimeManager('geometry-overlay');
    if (mgr.getMode() !== 'geometry-overlay') throw new Error('Expected geometry-overlay default');
    mgr.setMode('portal-pool');
    if (mgr.getMode() !== 'portal-pool') throw new Error('Expected portal-pool switch');
    mgr.dispose();

    const vizReg = new VisualizerRegistry();
    vizReg.register({ id: 'exp-line', name: 'Edge Line', experimental: true, priority: 30, renderer: () => null }, false);
    vizReg.register({ id: 'bands', name: 'Seam Bands', priority: 10, renderer: () => null }, true);
    if (vizReg.getActiveIds().length !== 1 || vizReg.getActiveIds()[0] !== 'bands') {
      throw new Error('Expected only default visualizer active initially');
    }
    vizReg.setActiveIds(['exp-line']);
    if (vizReg.getActive()[0]?.id !== 'exp-line') {
      throw new Error('Expected 1-click experimental flag swap to activate exp-line');
    }
  });
}

runIfDirect(import.meta.url, runLifetimeAndDeferredResizeSuite);
