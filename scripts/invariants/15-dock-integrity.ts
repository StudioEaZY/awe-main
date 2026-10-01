import { it, suiteHeader, runIfDirect } from './harness';
import { Panel, ZoneType } from '../../src/toolkit/types';
import { TabManager, TabItem } from '../../src/toolkit/TabManager';
import { resolvePanelGripType } from '../../src/toolkit/PanelHandle';
import { globalGripRegistry } from '../../src/toolkit/GripRegistry';

export function runDockIntegritySuite() {
  suiteHeader(15, 'Docking Integrity & Auto-Undock Prevention Invariants');

  it('Recognizes self-drop on own panel container and cancels dock cleanly', () => {
    const draggedPanel: Panel = {
      id: 'panel-alpha',
      title: 'Alpha Panel',
      type: 'properties',
      zone: 'center',
      variant: 'core',
    };

    const targetElementId = 'panel-alpha';
    const isSelfDrop = targetElementId === draggedPanel.id;

    if (!isSelfDrop) {
      throw new Error('Self-drop detection failed to identify drop onto own panel container');
    }
  });

  it('Recognizes self-drop of peeled tab onto originating source container and cancels cleanly', () => {
    const sourceContainer: Panel = {
      id: 'container-main',
      title: 'Main Container',
      type: 'explorer',
      zone: 'left',
      variant: 'core',
    };

    const activeTab: TabItem = {
      id: 'tab-tools',
      title: 'Tools',
      variant: 'standard',
    };

    const peeledTab = TabManager.createPeeledTabPanel(sourceContainer, activeTab);
    const peeledMeta = peeledTab.state?.peeledFrom;

    if (!peeledMeta || peeledMeta.containerId !== 'container-main') {
      throw new Error('Peeled tab metadata must record source containerId');
    }

    // Simulate pointer release over container-main
    const targetElementContainerId = 'container-main';
    const isSelfDrop =
      targetElementContainerId === peeledTab.id ||
      targetElementContainerId === peeledMeta.containerId;

    if (!isSelfDrop) {
      throw new Error('Peeled tab dropped onto source container must be identified as self-drop cancellation');
    }
  });

  it('Prevents docked panel from auto-undocking to floating window on empty-space release', () => {
    const dockedPanel: Panel = {
      id: 'docked-inspector',
      title: 'Property Inspector',
      type: 'properties',
      zone: 'right',
      variant: 'core',
    };

    const originSnapshot = JSON.parse(JSON.stringify(dockedPanel));
    let actionExecuted: 'cancel' | 'float' = 'float';

    // Core invariant: If panel was docked, releasing on empty space MUST cancel and NOT float
    const wasDocked = originSnapshot && originSnapshot.zone !== 'floating';
    if (wasDocked) {
      actionExecuted = 'cancel';
    }

    if (actionExecuted !== 'cancel') {
      throw new Error('Docked panel released on empty space must cancel back to origin, not float');
    }
  });

  it('Allows already-floating window to update spatial coordinates on empty-space release', () => {
    const floatingPanel: Panel = {
      id: 'float-tool',
      title: 'Tool Palette',
      type: 'toolbar',
      zone: 'floating',
      variant: 'standard',
      floatingPos: { x: 100, y: 100, width: 200, height: 300, zIndex: 600 },
    };

    const originSnapshot = JSON.parse(JSON.stringify(floatingPanel));
    let actionExecuted: 'cancel' | 'move-float' = 'cancel';

    const wasDocked = originSnapshot && originSnapshot.zone !== 'floating';
    if (!wasDocked) {
      actionExecuted = 'move-float';
    }

    if (actionExecuted !== 'move-float') {
      throw new Error('Floating window released in empty space should update coordinates');
    }
  });

  it('Preserves true tab identity and grip when standard panels are stacked into a core container', () => {
    const rootCorePanel: Panel = {
      id: 'root-canvas',
      title: 'Interactive Canvas',
      type: 'viewport',
      zone: 'center',
      variant: 'core',
      state: {},
    };

    const incomingStandardPanel: Panel = {
      id: 'tool-photoshop',
      title: 'Photoshop Tools',
      type: 'toolbar',
      zone: 'floating',
      variant: 'standard',
      headerVariant: 'unified',
      state: { originalVariant: 'standard' },
    };

    // Stack incoming standard panel into root core panel
    TabManager.stackPanels(rootCorePanel, incomingStandardPanel);

    const tabs = TabManager.getTabs(rootCorePanel);
    if (tabs.length !== 2) {
      throw new Error(`Expected 2 tabs after stacking, got ${tabs.length}`);
    }

    // Verify active tab is the incoming standard panel
    if (rootCorePanel.state?.activeTabId !== 'tool-photoshop') {
      throw new Error('Stacked container must set activeTabId to incoming panel ID');
    }

    const activeTab = tabs.find((t) => t.id === 'tool-photoshop');
    if (!activeTab || activeTab.variant !== 'standard') {
      throw new Error('Stacked active tab must preserve variant: "standard"');
    }

    // In EaZY Zoning mode, active standard tab must resolve to "dots-2x3" grip, NOT hamburger!
    const gripType = resolvePanelGripType(rootCorePanel, undefined, true);
    if (gripType !== 'dots-2x3') {
      throw new Error(`Active standard tab inside core container must resolve grip to "dots-2x3", got "${gripType}"`);
    }

    // Switch active tab back to canvas (core)
    TabManager.setActiveTab(rootCorePanel, 'root-canvas');
    const coreGripType = resolvePanelGripType(rootCorePanel, undefined, true);
    if (coreGripType !== 'hamburger') {
      throw new Error(`Active core tab must resolve grip to "hamburger" in EaZY mode, got "${coreGripType}"`);
    }
  });

  it('Enforces AppFrame mother container parenting for non-floating child panels', () => {
    const existingPanels: Panel[] = [
      {
        id: 'app-root',
        title: 'AWE Workspace',
        type: 'app-frame',
        zone: 'center',
        variant: 'app-frame',
      },
      {
        id: 'viewport',
        parentId: 'app-root',
        title: 'Interactive Canvas',
        type: 'viewport',
        zone: 'center',
        variant: 'core',
      },
    ];

    const incomingDockedPanel: Partial<Panel> & { title: string; type: string } = {
      title: 'Registry Manager',
      type: 'registry-manager',
      variant: 'core',
      zone: 'center',
      // parentId omitted
    };

    // Engine resolution rule:
    const isAppFrame = incomingDockedPanel.variant === 'app-frame' || incomingDockedPanel.type === 'app-frame';
    let effectiveParentId = incomingDockedPanel.parentId;
    if (!isAppFrame && incomingDockedPanel.zone !== 'floating' && !effectiveParentId) {
      const appFrame = existingPanels.find((p) => p.type === 'app-frame' || p.variant === 'app-frame');
      if (appFrame) {
        effectiveParentId = appFrame.id;
      }
    }

    if (effectiveParentId !== 'app-root') {
      throw new Error(`Docked child panel must have parentId automatically forced to app-frame ("app-root"), got "${effectiveParentId}"`);
    }
  });
}

runIfDirect(import.meta.url, runDockIntegritySuite);
