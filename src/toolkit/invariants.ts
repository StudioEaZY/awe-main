import { Panel, PanelVariant } from './types';

export class AweInvariantError extends Error {
  constructor(message: string, public readonly panelId?: string, public readonly rule?: string) {
    super(`[AWE INVARIANT ERROR] ${message}${rule ? ` (Rule: ${rule})` : ''}`);
    this.name = 'AweInvariantError';
  }
}

const VALID_PANEL_VARIANTS: Set<string> = new Set(['core', 'standard', 'window', 'app-frame']);

/**
 * Validates a panel descriptor against the core AWE layout contracts.
 * Throws AweInvariantError if the panel violates fundamental architectural rules.
 */
export function assertPanelInvariant(panel: Panel, context?: string): void {
  if (!panel) {
    throw new AweInvariantError('Panel descriptor is null or undefined.');
  }

  if (!panel.id || typeof panel.id !== 'string' || panel.id.trim().length === 0) {
    throw new AweInvariantError('Panel must provide a non-empty string ID.');
  }

  if (panel.variant && !VALID_PANEL_VARIANTS.has(panel.variant)) {
    throw new AweInvariantError(
      `Invalid panel variant "${panel.variant}". Must be one of: 'core', 'standard', 'window', 'app-frame'`,
      panel.id,
      'PANEL_SPECIFICATION.md: The 4 Panel Roles'
    );
  }

  // App Frame invariants
  const isAppFrame = panel.variant === 'app-frame' || panel.type === 'app-frame';
  if (isAppFrame) {
    if (panel.zone === 'floating') {
      throw new AweInvariantError(
        'AppFrame cannot have zone="floating". App shell is the rigid root container.',
        panel.id,
        'STRUCTURAL_CONSTRAINTS.md: App Shell'
      );
    }
  }

  // Core & Group Window orientation invariants:
  // Strictly locked to vertical column flexbox layout pointing up; never allow row/horizontal orientation.
  const isCoreOrWindow = panel.variant === 'core' || panel.variant === 'window';
  if (isCoreOrWindow && (panel.state?.orientation === 'row' || panel.state?.orientation === 'horizontal')) {
    throw new AweInvariantError(
      `Panel variant "${panel.variant}" cannot have orientation="${panel.state.orientation}". Core and Group Window panels are strictly locked to vertical column flexbox layout pointing up.`,
      panel.id,
      'PANEL_SPECIFICATION.md: Core and Window Orientation Invariant'
    );
  }
}

/**
 * Validates action requests against panel role capabilities.
 */
export function assertActionAllowed(action: 'undock' | 'close' | 'inward-dock', panel: Panel): void {
  const isAppFrame = panel.variant === 'app-frame' || panel.type === 'app-frame';

  if (isAppFrame) {
    if (action === 'undock') {
      throw new AweInvariantError(
        'AppFrame cannot be undocked. It is the rigid host OS/Tauri root shell.',
        panel.id,
        'PANEL_SPECIFICATION.md: App Shell'
      );
    }
  }

  if (action === 'inward-dock') {
    const isCore = panel.variant === 'core';
    const isWindow = panel.variant === 'window';
    if (!isCore && !isWindow) {
      throw new AweInvariantError(
        `Inward docking is only supported on 'core' panels or 'window' groups. Received variant: "${panel.variant || 'standard'}".`,
        panel.id,
        'PANEL_SPECIFICATION.md: Inward Docking'
      );
    }
  }
}
