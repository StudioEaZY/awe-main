import { CommandDef, globalCommandRegistry, isProtectedAppFramePanel } from '../toolkit/CommandRegistry';

/**
 * Core System & Workspace Commands (AWE Native)
 * Controls workspace resets, palettes, full-screen viewport, system switches, and dev diagnostics.
 */
export const WORKSPACE_COMMANDS: CommandDef[] = [
  {
    id: 'awe.layout.reset',
    aliases: ['cmd:layout-reset'],
    name: 'Reset Layout',
    information: 'Instantly resets the workspace layout to factory defaults without reloading the browser',
    shortcut: 'Ctrl+Alt+R',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'reset',
  },
  {
    id: 'awe.palette.new',
    aliases: ['cmd:new-palette'],
    name: 'New Palette',
    information: 'Creates an independent floating palette to organize tools, actions, and custom commands',
    shortcut: 'Ctrl+N',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'plus',
  },
  {
    id: 'awe.palette.edit',
    aliases: ['cmd:edit-palettes'],
    name: 'Edit Palettes',
    information: 'Toggles live palette editing mode to reorder or remove icons',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'slidersHorizontal',
  },
  {
    id: 'awe.fullscreen.toggle',
    aliases: ['cmd:fullscreen'],
    name: 'Toggle Full-Screen Mode',
    information: 'Toggles full-screen layout mode for the active workspace viewport',
    shortcut: 'Ctrl+Tab',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'fullscreen',
  },
  {
    id: 'awe.history.undo',
    aliases: ['cmd:workspace-undo'],
    name: 'Undo Workspace Action',
    information: 'Undoes the most recent panel layout, docking, resize, or body customization change',
    shortcut: 'Ctrl+Z',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'undo',
  },
  {
    id: 'awe.history.redo',
    aliases: ['cmd:workspace-redo'],
    name: 'Redo Workspace Action',
    information: 'Redoes the previously undone panel layout or body customization change',
    shortcut: 'Ctrl+Shift+Z',
    plugin: 'Workspace',
    section: 'Workspace',
    type: 'Command',
    icon: 'redo',
  },
];

/**
 * Core Panel & Window Lifecycle Commands (AWE Native)
 * Controls minimize, maximize, float, dock, duplicate, popout, inward docking, and tab management.
 */
export const PANEL_CONTROL_COMMANDS: CommandDef[] = [
  {
    id: 'awe.panel.minimize',
    aliases: ['cmd:panel-minimize'],
    name: 'Minimize Panel',
    information: 'Collapses the active panel into a compact header strip or icon dock',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'minimize',
  },
  {
    id: 'awe.panel.collapse',
    aliases: ['cmd:panel-collapse'],
    name: 'Toggle Collapse Panel',
    information: 'Collapses or expands the active panel while respecting tab-strip position and orientation',
    shortcut: 'Alt+Z',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'minimize',
    canExecute: (ctx) => !isProtectedAppFramePanel(ctx.activePanel),
  },
  {
    id: 'awe.panel.deepCollapse',
    aliases: ['cmd:panel-deep-collapse'],
    name: 'Toggle Deep Collapse Rail',
    information: 'Folds a docked or floating panel into a slim 2x∞ rail, returning freed flex space to siblings',
    shortcut: 'Alt+Shift+Z',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'minimize',
    canExecute: (ctx) => !isProtectedAppFramePanel(ctx.activePanel),
  },
  {
    id: 'awe.panel.maximize',
    aliases: ['cmd:panel-maximize'],
    name: 'Maximize Panel',
    information: 'Expands the active panel to occupy the entire workspace zone',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'maximize',
    canExecute: (ctx) => !isProtectedAppFramePanel(ctx.activePanel),
  },
  {
    id: 'awe.panel.float',
    aliases: ['cmd:panel-float'],
    name: 'Float / Undock Panel',
    information: 'Detaches the panel into a free-floating draggable desktop window',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'window',
    canExecute: (ctx) => !isProtectedAppFramePanel(ctx.activePanel),
  },
  {
    id: 'awe.panel.dock',
    aliases: ['cmd:panel-dock'],
    name: 'Dock Panel',
    information: 'Docks the active floating window back into the nearest workspace zone',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'pin',
  },
  {
    id: 'awe.panel.close',
    aliases: ['cmd:panel-close'],
    name: 'Close Panel',
    information: 'Closes and removes the active panel from the current layout',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'close',
    canExecute: (ctx) => !isProtectedAppFramePanel(ctx.activePanel),
  },
  {
    id: 'awe.panel.duplicate',
    aliases: ['cmd:panel-duplicate'],
    name: 'Duplicate Panel',
    information: 'Spawns an identical instance of the active panel in an adjacent split',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'copy',
  },
  {
    id: 'awe.panel.create-radial',
    aliases: ['cmd:create-radial'],
    name: 'Create Radial Action Dial',
    information: 'Spawns a touch-optimized frameless circular panel with radial tool shortcuts',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'compass',
    shortcut: 'Alt+Shift+C',
  },
  {
    id: 'awe.panel.toggle-orientation-lock',
    aliases: ['cmd:toggle-orientation-lock', 'awe.panel.lock-orientation'],
    name: 'Toggle Orientation Lock',
    information: 'Locks or unlocks standard panel orientation (row/col) to prevent docking signals or layout changes from overriding it',
    shortcut: 'Alt+Shift+L',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'lock',
    canExecute: (ctx) => ctx.activePanel?.variant === 'standard',
    handler: (ctx) => {
      const targetId = ctx.targetPanelId || ctx.activePanelId || ctx.activePanel?.id;
      if (!targetId || !ctx.store) return;
      const panel = ctx.store.panels?.find((p: any) => p.id === targetId) || ctx.activePanel;
      if (!panel || panel.variant !== 'standard') return;
      const isLocked = Boolean(panel.state?.lockOrientation);
      ctx.store.updatePanel?.(targetId, {
        state: {
          ...panel.state,
          lockOrientation: !isLocked,
        },
      });
      ctx.onLog?.(
        `Panel "${panel.title}" orientation ${!isLocked ? 'locked to ' + (panel.state?.orientation || 'row').toUpperCase() : 'unlocked'}.`,
        'info'
      );
    },
  },
  {
    id: 'awe.panel.convert-tab',
    aliases: ['cmd:panel-convert-tab'],
    name: 'Convert to Tab',
    information: 'Converts the panel into a tab container or reverts it back to an untabbed panel',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'tabs',
  },
  {
    id: 'awe.tab.pos.top',
    aliases: ['cmd:tab-pos-top'],
    name: 'Tab Position Top',
    information: 'Places the tab strip horizontally along the top edge of the panel',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'layout',
  },
  {
    id: 'awe.tab.pos.bottom',
    aliases: ['cmd:tab-pos-bottom'],
    name: 'Tab Position Bottom',
    information: 'Places the tab strip horizontally along the bottom edge of the panel',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'layout',
  },
  {
    id: 'awe.tab.pos.left',
    aliases: ['cmd:tab-pos-left'],
    name: 'Tab Position Left',
    information: 'Places the tab strip vertically along the left edge of the panel',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'layout',
  },
  {
    id: 'awe.tab.pos.right',
    aliases: ['cmd:tab-pos-right'],
    name: 'Tab Position Right',
    information: 'Places the tab strip vertically along the right edge of the panel',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'layout',
  },
  {
    id: 'awe.tab.undock-active',
    aliases: ['cmd:undock-active-tab'],
    name: 'Undock Active Tab',
    information: 'Peels and detaches only the active tab from a multi-tab stack into an independent floating window',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'undock',
    canExecute: (ctx) => {
      const tabs = ctx.activePanel?.state?.tabs;
      return Array.isArray(tabs) ? tabs.length > 1 : false;
    },
  },
  {
    id: 'awe.tab.undock-stack',
    aliases: ['cmd:undock-stack'],
    name: 'Undock Entire Stack',
    information: 'Detaches the entire multi-tab container with all its tabs together into a floating window',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'window',
  },
  {
    id: 'awe.tab.add-new',
    aliases: ['cmd:tab-add-new'],
    name: 'Add New Tab to Stack',
    information: 'Appends a new tab to the current panel stack',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'plus',
  },
  {
    id: 'awe.panel.popout',
    aliases: ['cmd:panel-popout', 'popout-panel'],
    name: 'Pop Out to Independent Window',
    information: 'Spawns the active panel into a standalone OS / multi-monitor browser window',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'popout',
    canExecute: (ctx) => !isProtectedAppFramePanel(ctx.activePanel),
  },
  {
    id: 'awe.panel.restore',
    aliases: ['cmd:panel-restore', 'restore-panel', 'dock-back'],
    name: 'Restore to Main Window',
    information: 'Returns the detached popout window back into the main workspace window',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'undock',
  },
  {
    id: 'awe.dock.inward.top',
    aliases: ['cmd:dock-inward-top'],
    name: 'Inward Dock Above',
    information: 'Inward docks the panel into the top quadrant of the target container',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'chevronUp',
  },
  {
    id: 'awe.dock.inward.bottom',
    aliases: ['cmd:dock-inward-bottom'],
    name: 'Inward Dock Below',
    information: 'Inward docks the panel into the bottom quadrant of the target container',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'chevronDown',
  },
  {
    id: 'awe.dock.inward.left',
    aliases: ['cmd:dock-inward-left'],
    name: 'Inward Dock Left',
    information: 'Inward docks the panel into the left quadrant of the target container',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'chevronLeft',
  },
  {
    id: 'awe.dock.inward.right',
    aliases: ['cmd:dock-inward-right'],
    name: 'Inward Dock Right',
    information: 'Inward docks the panel into the right quadrant of the target container',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'chevronRight',
  },
  {
    id: 'awe.dock.inward.center',
    aliases: ['cmd:dock-inward-center'],
    name: 'Stack / Tab with Panel',
    information: 'Stacks the panel as a tab inside the target container',
    plugin: 'Workspace',
    section: 'Panel Controls',
    type: 'Command',
    icon: 'layers',
  },
];

/**
 * Universal Separator & Layout Spacers (AWE Native)
 * Provides visual divider lines, group separators, and dynamic flex spacers for toolbars and palettes.
 */
export const SEPARATOR_COMMANDS: CommandDef[] = [
  {
    id: 'awe.separator.icon',
    aliases: ['sep.icon-separator', 'sep:icon-separator'],
    name: 'Icon Separator',
    information: 'Thin visual divider line separating closely related icon buttons',
    plugin: 'Core',
    section: 'Separators',
    type: 'Separator',
    separatorType: 'icon',
    icon: 'separator',
    size: 1,
  },
  {
    id: 'awe.separator.group',
    aliases: ['sep.group-separator', 'sep:group-separator'],
    name: 'Group Separator',
    information: 'Thicker section barrier dividing functional groups of tools',
    plugin: 'Core',
    section: 'Separators',
    type: 'Separator',
    separatorType: 'group',
    icon: 'separator',
    size: 2,
  },
  {
    id: 'awe.separator.fill',
    aliases: ['sep.fill-space', 'sep:fill-space'],
    name: 'Fill Space',
    information: 'Dynamic expanding flex spacer pushing subsequent tools to the edge',
    plugin: 'Core',
    section: 'Separators',
    type: 'Spacer',
    separatorType: 'fill',
    icon: 'separator',
  },
];

/**
 * All native AWE production layout and windowing commands.
 * Strictly layout, windowing, inward docking, and tab management.
 * Zero domain tools, zero dev/lab diagnostic hotkeys.
 */
export const DEFAULT_PRODUCTION_COMMANDS: CommandDef[] = [
  ...WORKSPACE_COMMANDS,
  ...PANEL_CONTROL_COMMANDS,
  ...SEPARATOR_COMMANDS,
];

export const DEFAULT_AWE_COMMANDS = DEFAULT_PRODUCTION_COMMANDS;

/**
 * Initializes default AWE production commands inside globalCommandRegistry.
 * 
 * Zig-First Architecture:
 * - Pure data export: Importing this file NEVER mutates global state or allocates registry maps.
 * - Explicit opt-in: Host applications or demos explicitly call `registerProductionCommands()`
 *   or register specific slices (WORKSPACE_COMMANDS, PANEL_CONTROL_COMMANDS, etc.).
 */
export function registerProductionCommands(): void {
  DEFAULT_PRODUCTION_COMMANDS.forEach((cmd) => {
    if (!globalCommandRegistry.get(cmd.id)) {
      globalCommandRegistry.register(cmd);
    }
  });
}

export const registerDefaultCommands = registerProductionCommands;
