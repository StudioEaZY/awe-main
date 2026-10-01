import { it, suiteHeader, runIfDirect } from './harness';
import EaZYZoning from '../../src/toolkit/zoning/EaZYZoning';
import { globalZoningRegistry, ZoningRegistry } from '../../src/toolkit-extended/zoning';
import '../../src/toolkit-extended/lab_learn';

export function runZoningSuite() {
  suiteHeader(7, '1-in-Core + 5-in-Extended Zoning Architecture');

  it('Baremetal Core ships strictly with 1 Main Engine Primitive (EaZYZoning)', () => {
    if (typeof EaZYZoning !== 'function') {
      throw new Error('EaZYZoning primitive is not exported as a valid React component from /src/toolkit/zoning');
    }
  });

  it('Toolkit Extended Zoning Registry initializes registered zoning architectures', () => {
    const allZones = globalZoningRegistry.getAll();
    if (allZones.length < 6) {
      throw new Error(`Expected at least 6 registered zoning architectures, got ${allZones.length}`);
    }

    const coreZones = globalZoningRegistry.getByCategory('core');
    const operationalZones = globalZoningRegistry.getByCategory('operational');
    const templateZones = globalZoningRegistry.getByCategory('template');

    if (coreZones.length !== 1) {
      throw new Error(`Expected 1 core zoning model, got ${coreZones.length}`);
    }
    if (operationalZones.length !== 2) {
      throw new Error(`Expected 2 operational zoning models, got ${operationalZones.length}`);
    }
    if (templateZones.length < 3) {
      throw new Error(`Expected at least 3 recipe template zoning models, got ${templateZones.length}`);
    }

    const lab = globalZoningRegistry.get('experimental-lab');
    if (!lab || lab.id !== 'experimental-lab') {
      throw new Error('Expected experimental-lab to be registered in ZoningRegistry');
    }
  });

  it('Default engine zoning is always EaZY Zoning', () => {
    const defaultZone = globalZoningRegistry.getDefault();
    if (defaultZone.id !== 'eazy' || defaultZone.category !== 'core') {
      throw new Error(`Expected default zone to be 'eazy' (core), got '${defaultZone.id}'`);
    }
  });

  it('Preserves registry isolation across custom registrations and resets', () => {
    const customRegistry = new ZoningRegistry();
    const initialCount = customRegistry.getAll().length;
    const dummyComponent: any = () => null;

    customRegistry.register({
      id: 'experimental-hex',
      name: 'Hexagonal Zoning',
      category: 'template',
      description: 'Hexagonal honeycomb spatial grid',
      component: dummyComponent,
    });

    if (!customRegistry.get('experimental-hex')) {
      throw new Error('Failed to register custom experimental zone');
    }
    if (customRegistry.getAll().length !== initialCount + 1) {
      throw new Error('Registry failed to reflect updated count after registration');
    }

    customRegistry.resetDefaults();
    if (customRegistry.get('experimental-hex') !== undefined) {
      throw new Error('resetDefaults failed to remove temporary registrations');
    }
    if (customRegistry.getAll().length !== initialCount) {
      throw new Error('resetDefaults failed to restore base zoning architectures');
    }
  });
}

runIfDirect(import.meta.url, runZoningSuite);
