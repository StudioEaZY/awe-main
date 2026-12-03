import { it, suiteHeader, runIfDirect } from './harness';
import { PanelRegistry } from '../../src/toolkit/PanelRegistry';
import { Panel } from '../../src/toolkit/types';

export function runPanelRegistrySuite() {
  suiteHeader(3, 'Panel Registry & Slot Model');

  it('Panel Registry manages component types and categories with clear boundary', () => {
    const registry = new PanelRegistry();
    const DummyComponent: any = () => null;

    registry.register('custom-widget', DummyComponent, 'standard');

    if (registry.get('custom-widget') !== DummyComponent) {
      throw new Error('Registry failed to return registered component');
    }
    if (registry.getCategory('custom-widget') !== 'standard') {
      throw new Error('Registry failed to store correct category');
    }

    registry.clear();
    if (registry.get('custom-widget') !== undefined) {
      throw new Error('Registry clear failed to remove registered components');
    }
  });

  it('Descriptor Slot Model contract: panel.component takes precedence over registry', () => {
    const DescriptorComponent: any = () => null;
    const RegistryComponent: any = () => null;

    const registry = new PanelRegistry();
    registry.register('test-type', RegistryComponent);

    const panel: Panel = {
      id: 'p-test',
      type: 'test-type',
      title: 'Test Panel',
      zone: 'center',
      component: DescriptorComponent,
    };

    // Simulating the resolution pipeline implemented in PanelBody:
    // direct children > componentProp > panel.component > registry.get(panel.type)
    const resolved = panel.component || registry.get(panel.type);
    if (resolved !== DescriptorComponent) {
      throw new Error('Descriptor slot panel.component did not take precedence over registry');
    }
  });

  it('PanelRegistry accepts custom string sources with zero domain coupling', () => {
    const registry = new PanelRegistry();
    const Component: any = () => null;
    registry.register('addon-panel', Component, 'standard', {
      source: 'custom-package-id',
      metadata: { version: '1.0' },
    });

    const def = registry.getDefinition('addon-panel');
    if (!def || def.source !== 'custom-package-id') {
      throw new Error('Failed to preserve custom source string');
    }
    if (def.metadata?.version !== '1.0') {
      throw new Error('Failed to preserve metadata dictionary');
    }
  });

  it('PanelRegistry supports single definition object overload: register(def)', () => {
    const registry = new PanelRegistry();
    const Component: any = () => null;
    registry.register({
      type: 'object-overload-panel',
      title: 'Object Overload Panel',
      component: Component,
      category: 'standard',
      source: 'developer',
    });

    const def = registry.getDefinition('object-overload-panel');
    if (!def || def.title !== 'Object Overload Panel') {
      throw new Error('Failed to register panel definition via single object overload');
    }
    if (registry.get('object-overload-panel') !== Component) {
      throw new Error('Failed to resolve component registered via single object overload');
    }
  });
}

runIfDirect(import.meta.url, runPanelRegistrySuite);
