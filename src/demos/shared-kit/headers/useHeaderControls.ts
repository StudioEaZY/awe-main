import { useMemo } from 'react';
import { Panel } from '../../../toolkit/types';
import { ControlButtonId } from '../../../toolkit/PanelControls';
import { globalHeaderRegistry, ExtendedControlHost } from './HeaderRegistry';

export type HeaderPreset = 'standard' | 'compact';

export interface UseHeaderControlsOptions {
  /** Selected preset: 'standard' (Desktop Titlebar-first) or 'compact' (Toolbar-first) */
  preset?: HeaderPreset;
  /** Explicit override for the control host */
  overrideHost?: ExtendedControlHost;
}

export interface HeaderControlsResult {
  /** The primitive that should render control buttons ('titlebar' | 'subheader' | 'header' | 'none') */
  activeHost: ExtendedControlHost;
  /** Helper check for Titlebar primitive */
  shouldRenderTitlebarControls: boolean;
  /** Helper check for Subheader primitive */
  shouldRenderSubheaderControls: boolean;
  /** Helper check for Header/Tab primitive */
  shouldRenderHeaderControls: boolean;
  /** Whether the OS titlebar (UpperHeader) should be shown at all */
  hasTitlebar: boolean;
  /** Allowed control buttons list resolved from panel.state or header variant */
  controlFilter?: ControlButtonId[];
}

/**
 * Preset 1: Standard Desktop (Titlebar-first when floating, Subheader when docked)
 */
export function resolveDesktopStandardHost(panel: Panel, isFloating: boolean): ExtendedControlHost {
  if (panel.type === 'app-frame' || panel.variant === 'app-frame') return 'none';
  if (panel.state?.controlHost) return panel.state.controlHost;

  const variantDef = globalHeaderRegistry.get(panel.headerVariant || 'default');
  if (variantDef?.controlHost) return variantDef.controlHost;

  // Floating: Titlebar hogs controls unless variant or state suppresses titlebar
  const hasTitlebar = isFloating && (variantDef ? variantDef.hasTitlebar !== false : true);
  if (hasTitlebar && !panel.state?.suppressTitlebar) {
    return 'titlebar';
  }

  // Docked or Titlebar-suppressed: Subheader owns controls
  if (variantDef ? variantDef.hasSubheader !== false : true) {
    return 'subheader';
  }

  // Fallback: Header / Tab strip
  return 'header';
}

/**
 * Preset 2: Compact / Unified (Toolbar-first, Titlebar suppressed)
 */
export function resolveCompactUnifiedHost(panel: Panel, isFloating: boolean): ExtendedControlHost {
  if (panel.type === 'app-frame' || panel.variant === 'app-frame') return 'none';
  if (panel.state?.controlHost) return panel.state.controlHost;

  // In compact preset, subheader/toolbar row always takes controls
  return 'subheader';
}

/**
 * Opt-in Hook for Toolkit Extended:
 * Computes control ownership without any boilerplate or adapters.
 */
export function useHeaderControls(
  panel: Panel,
  isFloating: boolean,
  options: UseHeaderControlsOptions = {}
): HeaderControlsResult {
  const { preset = 'standard', overrideHost } = options;

  return useMemo(() => {
    let activeHost: ExtendedControlHost;

    if (overrideHost) {
      activeHost = overrideHost;
    } else if (preset === 'compact' || panel.headerVariant === 'unified') {
      activeHost = resolveCompactUnifiedHost(panel, isFloating);
    } else {
      activeHost = resolveDesktopStandardHost(panel, isFloating);
    }

    const variantDef = globalHeaderRegistry.get(panel.headerVariant || 'default');
    const hasTitlebar = isFloating &&
      (variantDef ? variantDef.hasTitlebar !== false : true) &&
      !panel.state?.suppressTitlebar &&
      preset !== 'compact' &&
      panel.headerVariant !== 'unified';

    const controlFilter = panel.state?.controlFilter || variantDef?.controlFilter;

    return {
      activeHost,
      shouldRenderTitlebarControls: activeHost === 'titlebar',
      shouldRenderSubheaderControls: activeHost === 'subheader',
      shouldRenderHeaderControls: activeHost === 'header',
      hasTitlebar,
      controlFilter,
    };
  }, [panel, isFloating, preset, overrideHost]);
}
