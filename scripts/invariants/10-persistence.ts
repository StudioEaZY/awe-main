import { it, suiteHeader, runIfDirect } from './harness';
import { Panel } from '../../src/toolkit/types';
import {
  createLocalStoragePersistenceAdapter,
  sanitizePanelsForStorage,
  isValidSnapshot,
} from '../../src/toolkit-extended/persistence/LocalStoragePersistenceAdapter';
import { WorkspaceLayoutSnapshot } from '../../src/toolkit/persistence';

export function runPersistenceSuite() {
  suiteHeader(10, 'Workspace Persistence Layer Invariants');

  it('sanitizePanelsForStorage strips non-serializable properties while preserving spatial coordinates and states', () => {
    const dirtyPanels: Panel[] = [
      {
        id: 'p1',
        title: 'Panel 1',
        type: 'viewport',
        zone: 'floating',
        floatingPos: { x: 100, y: 120, width: 400, height: 300, zIndex: 610 },
        component: (() => null) as any, // Non-serializable React component
        state: { isTab: true, activeTabId: 'tab-1', tabs: [{ id: 'tab-1', title: 'Sub Tab 1', type: 'custom' }] },
      },
    ];

    const sanitized = sanitizePanelsForStorage(dirtyPanels);
    if (sanitized[0].component !== undefined) {
      throw new Error('sanitizePanelsForStorage failed to strip non-serializable component');
    }
    if (!sanitized[0].floatingPos || sanitized[0].floatingPos.x !== 100 || sanitized[0].floatingPos.y !== 120) {
      throw new Error('sanitizePanelsForStorage lost floatingPos spatial coordinates');
    }
    if (!sanitized[0].state?.tabs || sanitized[0].state.tabs.length !== 1) {
      throw new Error('sanitizePanelsForStorage lost nested tab state');
    }
  });

  it('isValidSnapshot validates schema and rejects malformed objects', () => {
    const validSnapshot: WorkspaceLayoutSnapshot = {
      activeLayoutId: 'layout-1',
      panels: [],
      leftWidth: 250,
      rightWidth: 290,
      bottomHeight: 180,
      version: 1,
    };

    if (!isValidSnapshot(validSnapshot)) {
      throw new Error('isValidSnapshot falsely rejected valid snapshot');
    }

    const invalidSnapshot1: any = { activeLayoutId: 123, panels: [] };
    const invalidSnapshot2: any = { activeLayoutId: 'l1', panels: 'not-an-array' };
    const invalidSnapshot3: any = null;

    if (isValidSnapshot(invalidSnapshot1) || isValidSnapshot(invalidSnapshot2) || isValidSnapshot(invalidSnapshot3)) {
      throw new Error('isValidSnapshot failed to reject malformed snapshot objects');
    }
  });

  it('LocalStoragePersistenceAdapter saves, flushes, and restores workspace layout snapshot', () => {
    // Mock localStorage for Node test runner
    const storageMock: Record<string, string> = {};
    (global as any).window = {
      localStorage: {
        getItem: (key: string) => storageMock[key] || null,
        setItem: (key: string, value: string) => { storageMock[key] = value; },
        removeItem: (key: string) => { delete storageMock[key]; },
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    let savedCount = 0;
    let restoredCount = 0;

    const adapter = createLocalStoragePersistenceAdapter({
      storagePrefix: 'test_awe',
      debounceMs: 50,
      onSaved: () => { savedCount++; },
      onRestored: () => { restoredCount++; },
    });

    const sampleSnapshot: WorkspaceLayoutSnapshot = {
      activeLayoutId: 'preset-custom',
      panels: [
        {
          id: 'scene-graph',
          title: 'Scene Graph',
          type: 'scene-graph',
          zone: 'left',
        },
        {
          id: 'floating-notes',
          title: 'Notes',
          type: 'notes',
          zone: 'floating',
          floatingPos: { x: 250, y: 180, width: 350, height: 280, zIndex: 650 },
        },
      ],
      leftWidth: 320,
      rightWidth: 310,
      bottomHeight: 220,
      version: 1,
    };

    adapter.saveSnapshot(sampleSnapshot);
    adapter.flushImmediate();

    if (savedCount !== 1) {
      throw new Error(`Expected save callback to be called once, got ${savedCount}`);
    }

    const restored = adapter.loadSnapshot([]);
    if (!restored) {
      throw new Error('Adapter failed to restore saved snapshot');
    }

    if (restored.activeLayoutId !== 'preset-custom') {
      throw new Error(`Restored activeLayoutId mismatch: got ${restored.activeLayoutId}`);
    }
    if (restored.leftWidth !== 320 || restored.rightWidth !== 310 || restored.bottomHeight !== 220) {
      throw new Error('Restored split dimensions mismatch');
    }
    if (restored.panels.length !== 2) {
      throw new Error(`Restored panels count mismatch: got ${restored.panels.length}`);
    }

    // Test clear
    adapter.clearSnapshot();
    const restoredAfterClear = adapter.loadSnapshot([]);
    if (restoredAfterClear !== null) {
      throw new Error('clearSnapshot failed to wipe persisted storage');
    }

    // Clean up global mock
    delete (global as any).window;
  });
}

runIfDirect(import.meta.url, runPersistenceSuite);
