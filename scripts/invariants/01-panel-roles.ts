import { it, expectThrow, suiteHeader, runIfDirect } from './harness';
import { assertPanelInvariant, assertActionAllowed, AweInvariantError } from '../../src/toolkit/invariants';
import { Panel } from '../../src/toolkit/types';
import { resolveControlHost } from '../../src/toolkit/PanelControls';

export function runPanelRolesSuite() {
  suiteHeader(1, 'Panel Invariants & Roles');

  it('Rejects panels without a valid string ID', () => {
    expectThrow(() => assertPanelInvariant({ id: '', type: 'test', title: 'Test', zone: 'center' } as Panel), AweInvariantError);
    expectThrow(() => assertPanelInvariant({ id: '   ', type: 'test', title: 'Test', zone: 'center' } as Panel), AweInvariantError);
  });

  it('Rejects panels with unauthorized variant types', () => {
    expectThrow(() => {
      assertPanelInvariant({
        id: 'p1',
        type: 'test',
        title: 'Test',
        zone: 'center',
        variant: 'unsupported-role' as any,
      });
    }, AweInvariantError);
  });

  it('Accepts valid panel roles (core, standard, window, app-frame)', () => {
    ['core', 'standard', 'window', 'app-frame'].forEach((variant) => {
      assertPanelInvariant({
        id: `p-${variant}`,
        type: 'test',
        title: 'Valid Panel',
        zone: 'center',
        variant: variant as any,
      });
    });
  });

  it('Forbids App Shell (app-frame) from being undocked', () => {
    const appFrame: Panel = {
      id: 'root-shell',
      type: 'app-frame',
      title: 'App Frame',
      zone: 'center',
      variant: 'app-frame',
    };

    expectThrow(() => assertActionAllowed('undock', appFrame), AweInvariantError);
  });

  it('Allows Standard and Core panels to be undocked', () => {
    const standardPanel: Panel = {
      id: 'p-std',
      type: 'test',
      title: 'Standard',
      zone: 'center',
      variant: 'standard',
    };
    assertActionAllowed('undock', standardPanel);

    const corePanel: Panel = {
      id: 'p-core',
      type: 'test',
      title: 'Core Panel',
      zone: 'center',
      variant: 'core',
    };
    assertActionAllowed('undock', corePanel);
  });

  it('Restricts Inward Docking exclusively to Core and Window roles', () => {
    const corePanel: Panel = { id: 'c1', type: 'c', title: 'Core', zone: 'center', variant: 'core' };
    const windowPanel: Panel = { id: 'w1', type: 'w', title: 'Window', zone: 'floating', variant: 'window' };
    const standardPanel: Panel = { id: 's1', type: 's', title: 'Standard', zone: 'left', variant: 'standard' };

    assertActionAllowed('inward-dock', corePanel);
    assertActionAllowed('inward-dock', windowPanel);
    expectThrow(() => assertActionAllowed('inward-dock', standardPanel), AweInvariantError);
  });

  it('Strictly rejects row or horizontal orientation on Core and Window panel variants', () => {
    const invalidCore: Panel = {
      id: 'core-invalid-orient',
      type: 'editor',
      title: 'Core Panel',
      zone: 'center',
      variant: 'core',
      state: { orientation: 'row' },
    };
    expectThrow(() => assertPanelInvariant(invalidCore), AweInvariantError);

    const invalidWindow: Panel = {
      id: 'window-invalid-orient',
      type: 'group',
      title: 'Window Panel',
      zone: 'floating',
      variant: 'window',
      state: { orientation: 'horizontal' },
    };
    expectThrow(() => assertPanelInvariant(invalidWindow), AweInvariantError);

    const validCore: Panel = {
      id: 'core-valid-orient',
      type: 'editor',
      title: 'Core Panel',
      zone: 'center',
      variant: 'core',
      state: { orientation: 'col' },
    };
    assertPanelInvariant(validCore);

    const validWindow: Panel = {
      id: 'window-valid-orient',
      type: 'group',
      title: 'Window Panel',
      zone: 'floating',
      variant: 'window',
      state: { orientation: 'col' },
    };
    assertPanelInvariant(validWindow);

    // Standard panels are free to use row or col
    const standardRow: Panel = {
      id: 'std-row',
      type: 'tools',
      title: 'Tools',
      zone: 'left',
      variant: 'standard',
      state: { orientation: 'row' },
    };
    assertPanelInvariant(standardRow);
  });

  it('Supports lockOrientation on Standard panels to preserve orientation across docking', () => {
    const lockedPanel: Panel = {
      id: 'std-locked-row',
      type: 'engine-status',
      title: 'Engine Status',
      zone: 'bottom',
      variant: 'standard',
      state: { orientation: 'row', lockOrientation: true },
    };
    assertPanelInvariant(lockedPanel);
  });

  it('Enforces Control Button Ownership Cascading (Titlebar -> Subheader -> Header -> Grip)', () => {
    const stdPanel: Panel = { id: 'p-std', type: 't', title: 'Standard', zone: 'floating', variant: 'standard' };
    const corePanel: Panel = { id: 'p-core', type: 'c', title: 'Core', zone: 'floating', variant: 'core' };
    const unifiedPanel: Panel = { id: 'p-uni', type: 'u', title: 'Unified', zone: 'floating', variant: 'standard', state: { suppressTitlebar: true } };
    const appShellPanel: Panel = { id: 'root', type: 'app-frame', title: 'App Shell', zone: 'center', variant: 'app-frame' };

    // Floating panels with standard titlebar -> titlebar hogs all controls
    if (resolveControlHost(stdPanel, true) !== 'titlebar') throw new Error('Expected titlebar ownership for floating standard panel');
    if (resolveControlHost(corePanel, true) !== 'titlebar') throw new Error('Expected titlebar ownership for floating core panel');

    // Docked panels -> controls cascade to subheader
    if (resolveControlHost(stdPanel, false) !== 'subheader') throw new Error('Expected subheader ownership for docked standard panel');
    if (resolveControlHost(corePanel, false) !== 'subheader') throw new Error('Expected subheader ownership for docked core panel');

    // Suppressed titlebar -> subheader owns controls
    if (resolveControlHost(unifiedPanel, true) !== 'subheader') throw new Error('Expected subheader ownership for panel with suppressed titlebar');
    if (resolveControlHost(unifiedPanel, false) !== 'subheader') throw new Error('Expected subheader ownership for docked unified panel');

    // App Frame -> none
    if (resolveControlHost(appShellPanel, false) !== 'none') throw new Error('Expected none for app shell');
  });
}

runIfDirect(import.meta.url, runPanelRolesSuite);
