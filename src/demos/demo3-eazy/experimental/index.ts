import React from 'react';
import { globalHeaderRegistry } from '../../../toolkit-extended/headers';
import { globalPanelRegistry } from '../../../toolkit/PanelRegistry';
import { CyberHudHeader } from './CyberHudHeader';
import { CyberHudPanel } from './CyberHudPanel';

export { CyberHudHeader } from './CyberHudHeader';
export { CyberHudPanel } from './CyberHudPanel';

/**
 * Registers the experimental CyberHud header variant and panel type
 * into the workspace registries from within the application layer.
 * 
 * PROOF: Demonstrates that an application developer can register a custom
 * header variant and custom panel with zero modifications to Toolkit Core or Extended.
 */
export function registerCyberHudExperiment(): void {
  // 1. Register experimental header variant in HeaderRegistry
  globalHeaderRegistry.register({
    id: 'cyber-hud',
    name: 'Cyberpunk HUD Header (Experimental)',
    description: 'Third-party futuristic glassmorphic HUD header with glowing neon accents and selective control filters.',
    hasTitlebar: false,
    hasSubheader: true,
    hasHeader: false,
    controlHost: 'subheader',
    controlFilter: ['close', 'fullscreen'],
    render: (props) => React.createElement(CyberHudHeader, props),
  });

  // 2. Register experimental panel component in PanelRegistry
  globalPanelRegistry.register(
    'cyber-hud-diagnostics',
    CyberHudPanel,
    'standard',
    {
      title: 'Quantum Neural HUD',
      description: 'Experimental Cyberpunk HUD telemetry diagnostics panel',
    }
  );
}
