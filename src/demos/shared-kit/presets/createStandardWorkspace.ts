import { ControlButtonId } from '../../../toolkit/PanelControls';
import { globalCommandRegistry } from '../../../toolkit/CommandRegistry';
import { CorePanelDescriptor, ViewLifetimeMode } from '../../../toolkit/engine/types';
import { LayoutEngineAdapter } from '../../../toolkit/engine/layoutEngineAdapter';
import { createSeamLayoutEngine } from '../../../toolkit/seamEngineAdapter';
import { createClassicIdeLayoutEngine } from '../engines/classicIdeEngine';
import { createTabbedStackEngine } from '../engines/tabbedStackEngine';
import { registerProductionCommands } from '../defaultCommands';
import { registerDefaultIconPack } from '../iconRegistry';
import { loadAweModules } from '../modules/moduleLoader';

// Optional compile-time feature strip flags (injectable via Vite `define` or bundler constants)
declare const __AWE_HISTORY__: boolean | undefined;
declare const __AWE_DEV_CONTEXT_MENU__: boolean | undefined;
declare const __AWE_POPOUT__: boolean | undefined;

const COMPILE_HISTORY = typeof __AWE_HISTORY__ !== 'undefined' ? __AWE_HISTORY__ : true;
const COMPILE_DEV_CONTEXT_MENU =
  typeof __AWE_DEV_CONTEXT_MENU__ !== 'undefined' ? __AWE_DEV_CONTEXT_MENU__ : true;
const COMPILE_POPOUT = typeof __AWE_POPOUT__ !== 'undefined' ? __AWE_POPOUT__ : true;

export type StandardWorkspaceEngineId = 'seam-grid' | 'classic-ide' | 'tabbed-stack';

export interface StandardWorkspacePresetOptions {
  /** Backing engine adapter to instantiate (default: `'seam-grid'`). */
  engine?: StandardWorkspaceEngineId;
  /** Initial spatial rule profile for SeamGrid (default: `'seam-mosaic'`). */
  profileId?: string;
  /** View persistence mode (default: `'geometry-overlay'`). */
  lifetimeMode?: ViewLifetimeMode;
  /** Initial panels passed to engine hydration. */
  initialPanels?: readonly CorePanelDescriptor[];
  /** Default control button filter, or `null` for Zero-Cost Opt-Out of default window controls. */
  controls?: ControlButtonId[] | null;
  /** Opt-out (`false`) or configure bounded Undo/Redo history depth (`{ maxDepth }`). */
  history?: boolean | { readonly maxDepth?: number };
  /** Rebindable shortcut for workspace undo (default: `'Ctrl+Z'`). Pass `''` to unbind. */
  undoShortcut?: string;
  /** Rebindable shortcut for workspace redo (default: `'Ctrl+Shift+Z'`). Pass `''` to unbind. */
  redoShortcut?: string;
  /** Enable tab-stack creation on drop (default: `true`). */
  tabs?: boolean;
  /** Enable floating viewports (default: `true`). */
  floating?: boolean;
  /** Enable multi-window popouts (default: `true`). */
  popout?: boolean;
  /** Enable tab-strip-aware & SeamGrid rail deep collapse (default: `true`). */
  deepCollapse?: boolean;
  /** Enable dev-only right-click context menu & diagnostics (default: `false`). */
  devMode?: boolean;
  /** Populate Extended's Lucide icon pack into `globalIconRegistry` (default: `true`). */
  registerDefaultIcons?: boolean;
  /** Populate `DEFAULT_PRODUCTION_COMMANDS` into `globalCommandRegistry` (default: `true`). */
  registerDefaultCommands?: boolean;
  /** Optional `import.meta.glob('./awe-modules/...')` module map registered via IoC. */
  modules?: Record<string, unknown>;
}

export interface StandardWorkspaceCapabilities {
  readonly controls: boolean;
  readonly history: boolean;
  readonly tabs: boolean;
  readonly floating: boolean;
  readonly popout: boolean;
  readonly deepCollapse: boolean;
  readonly devContextMenu: boolean;
}

export interface StandardWorkspacePreset {
  readonly layoutEngine: LayoutEngineAdapter;
  readonly capabilities: StandardWorkspaceCapabilities;
  readonly historyEnabled: boolean;
  readonly historyMaxDepth: number;
  readonly undoShortcut: string;
  readonly redoShortcut: string;
  readonly devMode: boolean;
  readonly defaultControlFilter: ControlButtonId[] | null;
  readonly cleanup: () => void;
}

function buildLayoutEngine(
  engine: StandardWorkspaceEngineId,
  options: StandardWorkspacePresetOptions,
): LayoutEngineAdapter {
  switch (engine) {
    case 'classic-ide':
      return createClassicIdeLayoutEngine();
    case 'tabbed-stack':
      return createTabbedStackEngine({
        initialPanels: options.initialPanels,
        lifetimeMode: options.lifetimeMode,
      });
    case 'seam-grid':
    default:
      return createSeamLayoutEngine({
        initialPanels: options.initialPanels,
        lifetimeMode: options.lifetimeMode,
        profileId: options.profileId ?? 'seam-mosaic',
      });
  }
}

/**
 * Layer 2 Standard Preset (`createStandardWorkspace`)
 *
 * Batteries-included desktop preset built cleanly on Toolkit Core and Extended
 * without polluting Core. Every optional subsystem honors Zero-Cost Opt-Out.
 */
export function createStandardWorkspace(
  options: StandardWorkspacePresetOptions = {},
): StandardWorkspacePreset {
  const engineId = options.engine ?? 'seam-grid';
  const registerIcons = options.registerDefaultIcons !== false;
  const registerCommands = options.registerDefaultCommands !== false;

  if (registerIcons) {
    registerDefaultIconPack();
  }
  if (registerCommands) {
    registerProductionCommands();
  }

  let cleanupModules = () => {};
  if (options.modules) {
    cleanupModules = loadAweModules(options.modules);
  }

  const historyEnabled =
    COMPILE_HISTORY && options.history !== false;
  const historyMaxDepth =
    typeof options.history === 'object' && options.history !== null
      ? (options.history.maxDepth ?? 100)
      : 100;
  const undoShortcut = options.undoShortcut ?? 'Ctrl+Z';
  const redoShortcut = options.redoShortcut ?? 'Ctrl+Shift+Z';

  if (historyEnabled && registerCommands) {
    if (options.undoShortcut !== undefined) {
      globalCommandRegistry.assignShortcut('awe.history.undo', undoShortcut);
    }
    if (options.redoShortcut !== undefined) {
      globalCommandRegistry.assignShortcut('awe.history.redo', redoShortcut);
    }
  }

  const devMode = Boolean(options.devMode);
  const devContextMenu = COMPILE_DEV_CONTEXT_MENU && devMode;
  const popoutEnabled = COMPILE_POPOUT && options.popout !== false;

  const defaultControlFilter: ControlButtonId[] | null =
    options.controls === null
      ? null
      : options.controls ?? ['collapse', 'fullscreen', 'popout', 'close'];

  const layoutEngine = buildLayoutEngine(engineId, options);

  const capabilities: StandardWorkspaceCapabilities = {
    controls: options.controls !== null,
    history: historyEnabled,
    tabs: options.tabs !== false,
    floating: options.floating !== false,
    popout: popoutEnabled,
    deepCollapse: options.deepCollapse !== false,
    devContextMenu,
  };

  return {
    layoutEngine,
    capabilities,
    historyEnabled,
    historyMaxDepth,
    undoShortcut,
    redoShortcut,
    devMode,
    defaultControlFilter,
    cleanup: cleanupModules,
  };
}
