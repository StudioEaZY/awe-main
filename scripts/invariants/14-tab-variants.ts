import { it, suiteHeader, runIfDirect } from './harness';
import { Panel } from '../../src/toolkit/types';
import { TabManager } from '../../src/toolkit/TabManager';

export function runTabVariantsSuite() {
  suiteHeader(14, 'Tab Undock Variant Preservation & Grip Isolation');

  it('Preserves standard panel variant when stacked on core container and peeled', () => {
    const coreContainer: Panel = {
      id: 'core-main',
      title: 'Main Canvas',
      type: 'canvas',
      variant: 'core',
      zone: 'center',
      state: {
        isTab: true,
        tabs: [
          { id: 'core-main', title: 'Main Canvas', type: 'canvas', variant: 'core' },
          { id: 'tool-panel', title: 'Inspector Tools', type: 'inspector', variant: 'standard' },
        ],
        activeTabId: 'tool-panel',
      },
    };

    const peeled = TabManager.createPeeledTabPanel(coreContainer, {
      id: 'tool-panel',
      title: 'Inspector Tools',
      type: 'inspector',
      variant: 'standard',
    });

    if (peeled.variant !== 'standard') {
      throw new Error(`Peeled standard panel was erroneously converted to "${peeled.variant}" instead of "standard"`);
    }
  });

  it('Resolves single tab stack preserving standard panel variant when floating', () => {
    const autoStackPanel: Panel = {
      id: 'stack-1',
      title: 'Container',
      type: 'container',
      variant: 'core',
      zone: 'floating',
      floatingPos: { x: 100, y: 100, width: 300, height: 200, zIndex: 10 },
      state: {
        isAutoStack: true,
        pendingAutoResolveOnFloat: true,
        tabs: [
          { id: 'standard-tab', title: 'Quick Actions', type: 'quick-actions', variant: 'standard' },
        ],
      },
    };

    const resolved = TabManager.resolveSingleTabStackIfFloating(autoStackPanel);
    if (resolved.variant !== 'standard') {
      throw new Error(`Auto-resolved single-tab stack should have variant "standard", got "${resolved.variant}"`);
    }
    if (resolved.state?.isTab !== false) {
      throw new Error('Auto-resolved single-tab stack should have isTab === false');
    }
  });
}

runIfDirect(import.meta.url, runTabVariantsSuite);
