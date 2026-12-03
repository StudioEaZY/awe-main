import { it, suiteHeader, runIfDirect } from './harness';
import { shouldHostRenderButtons } from '../../src/toolkit/PanelControls';
import {
  globalHeaderRegistry,
  resolveDesktopStandardHost,
  resolveCompactUnifiedHost,
} from '../../src/toolkit-extended/headers';
import { Panel } from '../../src/toolkit/types';

export function runControlOwnershipSuite() {
  suiteHeader(17, 'Control Button Ownership & Extended Presets Invariants');

  it('Core: Direct placement (no host) always renders buttons by default', () => {
    const testPanel: Panel = {
      id: 'panel-direct',
      title: 'Direct Placement Panel',
      type: 'custom',
      zone: 'center',
      variant: 'standard',
    };

    // No host specified = direct placement
    if (!shouldHostRenderButtons(testPanel, undefined, false)) {
      throw new Error('Expected direct placement to return true');
    }
  });

  it('Core: Blind structural check delegates floating to titlebar and docked to subheader', () => {
    const testPanel: Panel = {
      id: 'panel-std',
      title: 'Standard Panel',
      type: 'properties',
      zone: 'floating',
      variant: 'standard',
    };

    // When floating: titlebar renders, subheader yields
    if (!shouldHostRenderButtons(testPanel, 'titlebar', true)) {
      throw new Error('Expected titlebar to render when floating');
    }
    if (shouldHostRenderButtons(testPanel, 'subheader', true)) {
      throw new Error('Expected subheader to yield when floating with active titlebar');
    }

    // When docked: subheader renders, titlebar yields
    if (shouldHostRenderButtons(testPanel, 'titlebar', false)) {
      throw new Error('Expected titlebar not to render when docked');
    }
    if (!shouldHostRenderButtons(testPanel, 'subheader', false)) {
      throw new Error('Expected subheader to render when docked');
    }
  });

  it('Core: App-frame and headless panels suppress control buttons blindly', () => {
    const appFrame: Panel = {
      id: 'app-shell',
      title: 'App Frame',
      type: 'app-frame',
      zone: 'center',
      variant: 'core',
    };

    if (shouldHostRenderButtons(appFrame, 'titlebar', true)) {
      throw new Error('Expected app-frame to suppress controls');
    }
    if (shouldHostRenderButtons(appFrame, 'subheader', false)) {
      throw new Error('Expected app-frame to suppress controls');
    }
  });

  it('Extended Preset 1 (Desktop Standard): Floating delegates to titlebar, docked to subheader', () => {
    const floatingPanel: Panel = {
      id: 'panel-std',
      title: 'Standard Panel',
      type: 'properties',
      zone: 'floating',
      variant: 'standard',
      headerVariant: 'default',
    };

    const dockedPanel: Panel = {
      id: 'panel-std',
      title: 'Standard Panel',
      type: 'properties',
      zone: 'left',
      variant: 'standard',
      headerVariant: 'default',
    };

    if (resolveDesktopStandardHost(floatingPanel, true) !== 'titlebar') {
      throw new Error('Expected desktop standard preset to resolve to titlebar when floating');
    }
    if (resolveDesktopStandardHost(dockedPanel, false) !== 'subheader') {
      throw new Error('Expected desktop standard preset to resolve to subheader when docked');
    }
  });

  it('Extended Preset 2 (Compact Unified): Subheader owns controls, titlebar suppressed', () => {
    const unifiedFloating: Panel = {
      id: 'tools-floating',
      title: 'Tools',
      type: 'toolbar',
      zone: 'floating',
      variant: 'standard',
      headerVariant: 'unified',
    };

    if (resolveCompactUnifiedHost(unifiedFloating, true) !== 'subheader') {
      throw new Error('Expected compact unified preset to resolve to subheader');
    }
  });

  it('Extended HeaderRegistry: Supports custom variant registration and listener notifications', () => {
    const events: any[] = [];
    const unsubscribe = globalHeaderRegistry.subscribe((e) => events.push(e));

    globalHeaderRegistry.register({
      id: 'test-custom-ext',
      name: 'Custom Extended Variant',
      controlHost: 'header',
    });

    if (events.length === 0 || events[events.length - 1].type !== 'register') {
      throw new Error('Expected register event to be received by listener');
    }

    unsubscribe();
    globalHeaderRegistry.unregister('test-custom-ext');
  });

  it('Core: Floating panel with controlHost "subheader" renders controls on subheader', () => {
    const subheaderFloating: Panel = {
      id: 'custom-sub-floating',
      title: 'Subheader Floating Panel',
      type: 'custom',
      zone: 'floating',
      variant: 'standard',
      state: {
        controlHost: 'subheader',
      },
    };

    if (!shouldHostRenderButtons(subheaderFloating, 'subheader', true)) {
      throw new Error('Expected subheader to render controls when controlHost is subheader even if floating');
    }
  });

  it('Extended HeaderRegistry: Unified variant pre-registers controlFilter with close button only', () => {
    const unifiedDef = globalHeaderRegistry.get('unified');
    if (!unifiedDef) {
      throw new Error('Expected unified header variant to be registered');
    }
    if (!unifiedDef.controlFilter || unifiedDef.controlFilter.length !== 1 || unifiedDef.controlFilter[0] !== 'close') {
      throw new Error(`Expected unified controlFilter to be ['close'], got: ${JSON.stringify(unifiedDef.controlFilter)}`);
    }
  });
}

runIfDirect('17-control-ownership', runControlOwnershipSuite);
