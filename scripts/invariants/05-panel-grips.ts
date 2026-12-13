import { it, suiteHeader, runIfDirect } from './harness';
import { Panel } from '../../src/toolkit/types';
import { resolvePanelGripType } from '../../src/toolkit/PanelHandle';
import { globalGripRegistry } from '../../src/toolkit/GripRegistry';

export function runPanelGripsSuite() {
  suiteHeader(5, 'Panel Handle Grip Invariants');

  it('Resolves default 3 grip types for standard, core, and window panel roles in Toolkit Core', () => {
    const stdPanel = { id: 'p-std', type: 'test', title: 'Standard', zone: 'center', variant: 'standard' } as Panel;
    const corePanel = { id: 'p-core', type: 'test', title: 'Core', zone: 'center', variant: 'core' } as Panel;
    const winPanel = { id: 'p-win', type: 'test', title: 'Window', zone: 'floating', variant: 'window' } as Panel;

    // In default Toolkit Core:
    // Standard gets compact "dots-2x3"
    // Core gets 9-dot matrix "dots-3x3"
    // Window gets dynamic "full-width"
    if (resolvePanelGripType(stdPanel, undefined, false) !== 'dots-2x3') {
      throw new Error('Default standard panel grip must be dots-2x3');
    }
    if (resolvePanelGripType(corePanel, undefined, false) !== 'dots-3x3') {
      throw new Error('Default core panel grip in base core must be dots-3x3');
    }
    if (resolvePanelGripType(winPanel, undefined, false) !== 'full-width') {
      throw new Error('Default window panel grip must be full-width');
    }
  });

  it('Resolves 3 distinct grip types per panel role in Demo 3 (EaZY Zoning)', () => {
    const stdPanel = { id: 'p-std', type: 'test', title: 'Standard', zone: 'center', variant: 'standard' } as Panel;
    const corePanel = { id: 'p-core', type: 'test', title: 'Core', zone: 'center', variant: 'core' } as Panel;
    const winPanel = { id: 'p-win', type: 'test', title: 'Window', zone: 'floating', variant: 'window' } as Panel;

    // In Demo 3 / EaZY Zoning:
    // standard: dots-2x3
    // core: dots-3x3 (3x3 dotted grid)
    // window: full-width (2-row dynamic dot strip across full width)
    if (resolvePanelGripType(stdPanel, undefined, true) !== 'dots-2x3') {
      throw new Error('EaZY Zoning standard panel grip must be dots-2x3');
    }
    if (resolvePanelGripType(corePanel, undefined, true) !== 'dots-3x3') {
      throw new Error('EaZY Zoning core panel grip must be dots-3x3');
    }
    if (resolvePanelGripType(winPanel, undefined, true) !== 'full-width') {
      throw new Error('EaZY Zoning window panel grip must be full-width');
    }
  });

  it('Respects explicit gripType and panel.state.gripType override', () => {
    const panelWithState = {
      id: 'p-custom',
      type: 'test',
      title: 'Custom',
      zone: 'center',
      variant: 'standard',
      state: { gripType: 'hamburger' },
    } as Panel;

    if (resolvePanelGripType(panelWithState, undefined, false) !== 'hamburger') {
      throw new Error('panel.state.gripType override must take precedence');
    }

    if (resolvePanelGripType(panelWithState, 'full-width', false) !== 'full-width') {
      throw new Error('explicit gripType argument must take highest precedence');
    }
  });

  it('Supports registering custom grips and mapping variants in globalGripRegistry', () => {
    // Register a custom grip style
    globalGripRegistry.register({
      id: 'metal-ridges',
      name: 'Metal Ridges Grip',
      description: 'Custom industrial metal ridge handle',
      render: () => 'custom-metal-ridges-markup',
    });

    if (!globalGripRegistry.get('metal-ridges')) {
      throw new Error('Custom grip registration failed');
    }

    // Map 'standard' variant to use 'metal-ridges'
    globalGripRegistry.mapVariant('standard', 'metal-ridges');

    const stdPanel = { id: 'p-std-custom', type: 'test', title: 'Standard', zone: 'center', variant: 'standard' } as Panel;
    if (globalGripRegistry.resolveGripId(stdPanel, undefined, false) !== 'metal-ridges') {
      throw new Error('Variant remapping in GripRegistry must resolve custom grip');
    }

    // Restore defaults
    globalGripRegistry.resetDefaults();
    if (globalGripRegistry.resolveGripId(stdPanel, undefined, false) !== 'dots-2x3') {
      throw new Error('resetDefaults failed to restore standard grip to dots-2x3');
    }
  });

  it('Resolves active tab variant grip when stacked inside a container of another variant', () => {
    // A container panel of variant "core" hosting a "core" tab and a "standard" tab
    const stackedContainer: Panel = {
      id: 'container-core',
      title: 'Container',
      type: 'explorer',
      zone: 'center',
      variant: 'core',
      state: {
        isTab: true,
        tabs: [
          { id: 'tab-explorer', title: 'File Explorer', variant: 'core' },
          { id: 'tab-tools', title: 'Photoshop Tools', variant: 'standard' },
        ],
        activeTabId: 'tab-explorer',
      },
    };

    // When tab-explorer is active (core), grip must resolve to dots-3x3 in EaZY mode
    if (resolvePanelGripType(stackedContainer, undefined, true) !== 'dots-3x3') {
      throw new Error('Active core tab must resolve to dots-3x3 in EaZY mode');
    }

    // Switch active tab to tab-tools (standard)
    const stackedWithStandardActive: Panel = {
      ...stackedContainer,
      state: {
        ...stackedContainer.state,
        activeTabId: 'tab-tools',
      },
    };

    // When tab-tools is active (standard), grip must resolve to dots-2x3 in EaZY mode, NOT dots-3x3!
    if (resolvePanelGripType(stackedWithStandardActive, undefined, true) !== 'dots-2x3') {
      throw new Error('Active standard tab inside core container must resolve to dots-2x3, not container dots-3x3');
    }

    // Switch active tab to a window panel tab (window)
    const stackedWithWindowActive: Panel = {
      ...stackedContainer,
      state: {
        ...stackedContainer.state,
        tabs: [
          ...(stackedContainer.state?.tabs ?? []),
          { id: 'tab-group', title: 'Inspector Group', variant: 'window' },
        ],
        activeTabId: 'tab-group',
      },
    };

    // When window tab is active, grip must resolve to full-width
    if (resolvePanelGripType(stackedWithWindowActive, undefined, true) !== 'full-width') {
      throw new Error('Active window tab inside core container must resolve to full-width');
    }
  });
}

runIfDirect(import.meta.url, runPanelGripsSuite);
