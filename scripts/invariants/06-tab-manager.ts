import { it, suiteHeader, runIfDirect } from './harness';
import { Panel } from '../../src/toolkit/types';
import { TabManager, reorderTabArray } from '../../src/toolkit/TabManager';

export function runTabManagerSuite() {
  suiteHeader(6, 'TabManager & Stacking Invariants');

  it('Performs pure array reordering without mutation or side effects', () => {
    const original = ['tab-a', 'tab-b', 'tab-c', 'tab-d'];
    const reordered = reorderTabArray(original, 0, 2);

    if (reordered[0] !== 'tab-b' || reordered[1] !== 'tab-c' || reordered[2] !== 'tab-a' || reordered[3] !== 'tab-d') {
      throw new Error(`Array reorder failed: got ${JSON.stringify(reordered)}`);
    }

    // Verify original was not mutated
    if (original[0] !== 'tab-a' || original[1] !== 'tab-b') {
      throw new Error('reorderTabArray mutated original array');
    }

    // Bounds safety
    const outOfBoundsLeft = reorderTabArray(original, -1, 2);
    if (outOfBoundsLeft.length !== 4 || outOfBoundsLeft[0] !== 'tab-a') {
      throw new Error('reorderTabArray failed bounds safety for negative index');
    }
  });

  it('Resolves single tab vs multi-tab collection deterministically', () => {
    const singlePanel: Panel = {
      id: 'p-single',
      title: 'Single Document',
      type: 'doc',
      zone: 'center',
      state: { isTab: true },
    };

    const tabs = TabManager.getTabs(singlePanel);
    if (tabs.length !== 1 || tabs[0].id !== 'p-single' || tabs[0].title !== 'Single Document') {
      throw new Error('TabManager failed to resolve single tab from isTab: true');
    }

    const multiPanel: Panel = {
      id: 'p-multi',
      title: 'Multi Stack',
      type: 'stack',
      zone: 'center',
      state: {
        isTab: true,
        tabs: [
          { id: 't1', title: 'Tab 1' },
          { id: 't2', title: 'Tab 2' },
        ],
      },
    };

    const multiTabs = TabManager.getTabs(multiPanel);
    if (multiTabs.length !== 2 || multiTabs[0].id !== 't1' || multiTabs[1].id !== 't2') {
      throw new Error('TabManager failed to resolve multi-tab collection from state.tabs');
    }
  });

  it('Handles tab drag reordering via TabManager.reorder', () => {
    const panel: Panel = {
      id: 'stack-1',
      title: 'Inspector Stack',
      type: 'layers',
      zone: 'floating',
      state: {
        isTab: true,
        tabs: [
          { id: 't-layers', title: 'Layers' },
          { id: 't-props', title: 'Properties' },
          { id: 't-history', title: 'History' },
        ],
      },
    };

    let updatedState: any = null;
    const result = TabManager.reorder(panel, 0, 2, (_id, updates) => {
      updatedState = updates.state;
    });

    if (result[0].id !== 't-props' || result[1].id !== 't-history' || result[2].id !== 't-layers') {
      throw new Error(`TabManager.reorder produced incorrect array: ${JSON.stringify(result)}`);
    }

    if (!updatedState || updatedState.tabs[2].id !== 't-layers') {
      throw new Error('TabManager.reorder failed to pass updated state to callback');
    }
  });

  it('Peels active tab from multi-tab stack with origin tracking and clean descriptor', () => {
    const stackPanel: Panel = {
      id: 'stack-main',
      title: 'Stack Container',
      type: 'explorer',
      zone: 'floating',
      state: {
        isTab: true,
        activeTabId: 'tab-outline',
        tabs: [
          { id: 'tab-explorer', title: 'File Explorer', type: 'explorer' },
          { id: 'tab-outline', title: 'Document Outline', type: 'outline' },
        ],
      },
      floatingPos: { x: 120, y: 140, width: 300, height: 260, zIndex: 5 },
    };

    const activeTab = stackPanel.state!.tabs[1];
    const peeled = TabManager.createPeeledTabPanel(stackPanel, activeTab);

    if (peeled.id !== 'tab-outline' || peeled.title !== 'Document Outline' || peeled.type !== 'outline') {
      throw new Error(`Peeled panel identity mismatch: ${JSON.stringify(peeled)}`);
    }

    if (peeled.state?.peeledFrom?.containerId !== 'stack-main' || peeled.state?.peeledFrom?.tabId !== 'tab-outline') {
      throw new Error('Peeled panel missing origin tracking metadata in state.peeledFrom');
    }

    if (peeled.state?.isTab !== false || peeled.state?.tabs !== undefined) {
      throw new Error('Peeled panel should not retain parent stack tabs array');
    }
  });

  it('Auto-resolves single remaining tab to regular panel when floating in auto-stack', () => {
    const autoStackFloating: Panel = {
      id: 'auto-float-stack',
      title: 'Combined Stack',
      type: 'editor',
      zone: 'floating',
      floatingPos: { x: 200, y: 200, width: 320, height: 280, zIndex: 12 },
      state: {
        isTab: true,
        isAutoStack: true,
        stackSource: 'auto',
        activeTabId: 'tab-2',
        tabs: [
          { id: 'tab-1', title: 'Terminal', type: 'terminal' },
          { id: 'tab-2', title: 'Output', type: 'output' },
        ],
      },
    };

    // Peeling tab-2 leaves tab-1 in a floating auto-stack container
    const finalized = TabManager.finalizePeeledStack(autoStackFloating, 'tab-2');

    if (finalized.state?.isTab !== false) {
      throw new Error('Floating auto-stack with 1 tab remaining must auto-resolve isTab to false');
    }

    if (finalized.state?.tabs !== undefined) {
      throw new Error('Floating auto-stack with 1 tab remaining must dissolve tabs array');
    }

    if (finalized.title !== 'Terminal' || finalized.type !== 'terminal') {
      throw new Error(`Auto-resolved panel must adopt single remaining tab title and type: got title=${finalized.title}, type=${finalized.type}`);
    }
  });

  it('Preserves tabbed panel structure when docked in auto-stack until undocked', () => {
    const autoStackDocked: Panel = {
      id: 'auto-docked-stack',
      title: 'Docked Stack',
      type: 'editor',
      zone: 'left',
      state: {
        isTab: true,
        isAutoStack: true,
        stackSource: 'auto',
        activeTabId: 'tab-b',
        tabs: [
          { id: 'tab-a', title: 'Explorer', type: 'explorer' },
          { id: 'tab-b', title: 'Search', type: 'search' },
        ],
      },
    };

    // Peeling tab-b leaves tab-a in a DOCKED auto-stack container
    const finalizedDocked = TabManager.finalizePeeledStack(autoStackDocked, 'tab-b');

    if (finalizedDocked.state?.isTab !== true) {
      throw new Error('Docked auto-stack with 1 tab remaining must remain tabbed while docked');
    }

    if (!finalizedDocked.state?.tabs || finalizedDocked.state.tabs.length !== 1) {
      throw new Error('Docked auto-stack must retain 1-tab array while docked');
    }

    if (finalizedDocked.state?.pendingAutoResolveOnFloat !== true) {
      throw new Error('Docked auto-stack must mark pendingAutoResolveOnFloat: true');
    }

    // When undocked to float, resolveSingleTabStackIfFloating dissolves it
    const undockedResolved = TabManager.resolveSingleTabStackIfFloating(finalizedDocked);
    if (undockedResolved.state?.isTab !== false || undockedResolved.state?.tabs !== undefined) {
      throw new Error('Transition from docked to floating must resolve 1-tab auto-stack to regular panel');
    }
    if (undockedResolved.title !== 'Explorer' || undockedResolved.type !== 'explorer') {
      throw new Error('Undocked resolved panel must inherit single tab properties');
    }
  });

  it('Preserves tabbed panel structure when stack was manually created by user', () => {
    const manualStack: Panel = {
      id: 'manual-stack',
      title: 'User Tab Group',
      type: 'custom',
      zone: 'floating',
      floatingPos: { x: 300, y: 300, width: 350, height: 300, zIndex: 15 },
      state: {
        isTab: true,
        stackSource: 'manual', // Explicit user intent via single panel Convert to Tab
        isAutoStack: false,
        activeTabId: 'user-tab-2',
        tabs: [
          { id: 'user-tab-1', title: 'Notes 1', type: 'notes' },
          { id: 'user-tab-2', title: 'Notes 2', type: 'notes' },
        ],
      },
    };

    const finalizedManual = TabManager.finalizePeeledStack(manualStack, 'user-tab-2');

    if (finalizedManual.state?.isTab !== true) {
      throw new Error('Manually created tab stack must NOT auto-resolve even with 1 tab remaining');
    }

    if (!finalizedManual.state?.tabs || finalizedManual.state.tabs.length !== 1) {
      throw new Error('Manually created tab stack must retain its tab strip');
    }
  });

  it('Stack created via Add New Tab action is marked auto-stack and auto-resolves when down to 1 tab floating', () => {
    const addNewTabStack: Panel = {
      id: 'added-tabs-panel',
      title: 'Inspector',
      type: 'inspector',
      zone: 'floating',
      floatingPos: { x: 150, y: 150, width: 300, height: 260, zIndex: 10 },
      state: {
        isTab: true,
        stackSource: 'auto', // Add New Tab resolves to auto-stack!
        isAutoStack: true,
        activeTabId: 'new-tab-2',
        tabs: [
          { id: 'added-tabs-panel', title: 'Inspector', type: 'inspector' },
          { id: 'new-tab-2', title: 'Tab 2', type: 'custom' },
        ],
      },
    };

    const finalized = TabManager.finalizePeeledStack(addNewTabStack, 'new-tab-2');

    if (finalized.state?.isTab !== false) {
      throw new Error('Add New Tab stack must auto-resolve isTab to false when down to 1 tab floating');
    }

    if (finalized.state?.tabs !== undefined) {
      throw new Error('Add New Tab stack must dissolve tabs array when down to 1 tab floating');
    }

    if (finalized.title !== 'Inspector') {
      throw new Error(`Auto-resolved panel title mismatch: got ${finalized.title}, expected Inspector`);
    }
  });

  it('Preserves panel variant role and locks vertical orientation col on stacking and peeling Core panels', () => {
    const core1: Panel = {
      id: 'core-1',
      title: 'File Explorer',
      type: 'explorer',
      zone: 'left',
      variant: 'core',
      state: { orientation: 'col' },
    };

    const core2: Panel = {
      id: 'core-2',
      title: 'Layer Stack',
      type: 'layers',
      zone: 'left',
      variant: 'core',
      state: { orientation: 'col' },
    };

    // 1. Stack core2 onto core1
    TabManager.stackPanels(core1, core2);
    const tabs = TabManager.getTabs(core1);

    if (tabs.length !== 2) {
      throw new Error(`Expected 2 tabs after stacking, got ${tabs.length}`);
    }
    if (tabs[0].variant !== 'core' || tabs[1].variant !== 'core') {
      throw new Error(`Tabs failed to preserve core variant: ${JSON.stringify(tabs)}`);
    }

    // 2. Peel core2 out of the stack
    const peeledCore = TabManager.createPeeledTabPanel(core1, tabs[1]);

    if (peeledCore.variant !== 'core') {
      throw new Error(`Peeled panel lost core variant: got ${peeledCore.variant}`);
    }
    if (peeledCore.state?.orientation !== 'col') {
      throw new Error(`Peeled core panel must have orientation locked to 'col', got ${peeledCore.state?.orientation}`);
    }

    // 3. Finalize source stack (core1)
    const finalized = TabManager.finalizePeeledStack(core1, 'core-2');
    if (finalized.variant !== 'core') {
      throw new Error(`Finalized stack lost core variant: got ${finalized.variant}`);
    }
  });
}

runIfDirect(import.meta.url, runTabManagerSuite);
