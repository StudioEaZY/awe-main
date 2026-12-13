import { Panel } from '../types';

export type ControlActionId =
  | 'close'
  | 'maximize'
  | 'popout'
  | 'undock'
  | 'collapse'
  | string;

export type ControlOwnerRole = 'titlebar' | 'subheader' | 'header' | 'grip';

export interface ControlActionDef {
  id: ControlActionId;
  name: string;
  icon: string;
  description?: string;
  defaultPlacement: ControlOwnerRole;
  supportedVariants: Array<'core' | 'standard' | 'window' | 'app-frame'>;
}

export interface ResolveOwnerParams {
  panel: Panel;
  isFloating: boolean;
  hasTitlebar?: boolean;
  hasSubheader?: boolean;
  hasHeader?: boolean;
}

/**
 * Default Panel Control Action Descriptors
 */
export const DEFAULT_CONTROL_ACTIONS: ControlActionDef[] = [
  {
    id: 'maximize',
    name: 'Maximize / Fullscreen',
    icon: 'maximize',
    description: 'Toggles full-screen layout mode for the active panel',
    defaultPlacement: 'titlebar',
    supportedVariants: ['core', 'standard', 'window'],
  },
  {
    id: 'popout',
    name: 'Pop Out',
    icon: 'externalLink',
    description: 'Pops panel out into a separate browser window',
    defaultPlacement: 'titlebar',
    supportedVariants: ['core', 'standard', 'window'],
  },
  {
    id: 'undock',
    name: 'Undock / Float',
    icon: 'appWindow',
    description: 'Detaches docked panel into a free-floating window',
    defaultPlacement: 'titlebar',
    supportedVariants: ['core', 'standard', 'window'],
  },
  {
    id: 'collapse',
    name: 'Collapse / Expand',
    icon: 'minimize',
    description: 'Collapses or expands panel body content',
    defaultPlacement: 'titlebar',
    supportedVariants: ['core', 'standard', 'window'],
  },
  {
    id: 'close',
    name: 'Close Panel',
    icon: 'close',
    description: 'Removes panel from workspace layout',
    defaultPlacement: 'titlebar',
    supportedVariants: ['core', 'standard', 'window'],
  },
];

/**
 * Deterministic Control Ownership Waterfall Resolver
 *
 * Hierarchy:
 * 1. Titlebar (Highest Priority) — Hogs ALL control buttons when present & active.
 * 2. Subheader (Secondary Priority) — Takes ownership when Titlebar is inactive/absent (e.g. docked).
 * 3. Header (Tertiary Priority) — Takes ownership when Subheader is absent.
 * 4. Grip (Fallback) — Context menu triggers.
 */
export function resolveControlOwner(params: ResolveOwnerParams): ControlOwnerRole {
  const { panel, isFloating, hasTitlebar, hasSubheader = true, hasHeader = true } = params;

  if (panel.variant === 'app-frame' || panel.type === 'app-frame') {
    return 'titlebar';
  }

  const isTitlebarActive = Boolean(
    hasTitlebar ??
      (isFloating &&
        panel.headerVariant !== 'unified' &&
        panel.headerVariant !== 'custom' &&
        panel.headerVariant !== 'app-shell' &&
        panel.headerVariant !== 'none')
  );

  if (isTitlebarActive) {
    return 'titlebar';
  }

  if (hasSubheader) {
    return 'subheader';
  }

  if (hasHeader) {
    return 'header';
  }

  return 'grip';
}

/**
 * ControlRegistry Service (Baremetal Core)
 * Manages control action definitions and single-instance ownership claims per panel.
 */
export class ControlRegistry {
  private actions = new Map<string, ControlActionDef>();
  private activeClaims = new Map<string, ControlOwnerRole>();

  constructor() {
    this.registerDefaults();
  }

  private registerDefaults() {
    DEFAULT_CONTROL_ACTIONS.forEach((action) => {
      this.actions.set(action.id, action);
    });
  }

  public register(action: ControlActionDef): void {
    this.actions.set(action.id, action);
  }

  public get(id: string): ControlActionDef | undefined {
    return this.actions.get(id);
  }

  public list(): ControlActionDef[] {
    return Array.from(this.actions.values());
  }

  public resolveOwner(params: ResolveOwnerParams): ControlOwnerRole {
    return resolveControlOwner(params);
  }

  /**
   * Enforces single-instance ownership requirement per panel instance.
   */
  public claimOwnership(panelId: string, role: ControlOwnerRole): boolean {
    const existingRole = this.activeClaims.get(panelId);
    if (existingRole && existingRole !== role) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(
          `[ControlRegistry Invariant] Panel "${panelId}" controls attempted to render on "${role}" but were already claimed by "${existingRole}". Duplication suppressed.`
        );
      }
      return false;
    }
    this.activeClaims.set(panelId, role);
    return true;
  }

  public releaseOwnership(panelId: string, role: ControlOwnerRole): void {
    if (this.activeClaims.get(panelId) === role) {
      this.activeClaims.delete(panelId);
    }
  }

  public getClaimedOwner(panelId: string): ControlOwnerRole | undefined {
    return this.activeClaims.get(panelId);
  }
}

export const globalControlRegistry = new ControlRegistry();
