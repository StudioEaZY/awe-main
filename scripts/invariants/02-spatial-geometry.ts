import { it, suiteHeader, runIfDirect } from './harness';
import { EventBus } from '../../src/toolkit/EventBus';
import { SpatialTracker } from '../../src/toolkit/SpatialTracker';

export function runSpatialGeometrySuite() {
  suiteHeader(2, 'EventBus & Spatial Tracker');

  it('EventBus publishes and dispatches correctly with clean unsubscribe', () => {
    const bus = new EventBus();
    let received = 0;

    const unsubscribe = bus.subscribe('TEST_EVENT', (event) => {
      if (event.payload?.count) received += event.payload.count;
    });

    bus.publish({ type: 'TEST_EVENT', payload: { count: 5 } });
    if (received !== 5) throw new Error(`Expected received=5, got ${received}`);

    unsubscribe();
    bus.publish({ type: 'TEST_EVENT', payload: { count: 10 } });
    if (received !== 5) throw new Error(`Received event after unsubscribe! Expected 5, got ${received}`);
  });

  it('SpatialTracker computes bounds and triggers geometry updates', () => {
    const bus = new EventBus();
    const tracker = new SpatialTracker(bus);
    let geometryFired = false;

    bus.subscribe('SPATIAL_GEOMETRY_UPDATED', () => {
      geometryFired = true;
    });

    const mockDiv = {
      dataset: {},
      getBoundingClientRect: () => ({ top: 10, right: 110, bottom: 210, left: 10, width: 100, height: 200 }),
    } as unknown as HTMLElement;

    tracker.registerPanel('panel-alpha', mockDiv, false, 'center');
    const bounds = tracker.getBounds('panel-alpha');

    if (!bounds || bounds.width !== 100 || bounds.height !== 200) {
      throw new Error(`Bounds incorrect: ${JSON.stringify(bounds)}`);
    }

    tracker.unregisterPanel('panel-alpha');
    if (tracker.getBounds('panel-alpha') !== undefined) {
      throw new Error('Panel bounds not removed after unregister');
    }
    if (!geometryFired) {
      throw new Error('SPATIAL_GEOMETRY_UPDATED was not emitted');
    }
  });
}

runIfDirect(import.meta.url, runSpatialGeometrySuite);
