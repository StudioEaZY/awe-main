import { CommandDef } from '../../toolkit/CommandRegistry';

/**
 * Demo Viewport, Camera & Canvas Zoom Controls
 * Zoom, fit, wireframe toggle, grid alignment display.
 */
export const DEMO_VIEW_COMMANDS: CommandDef[] = [
  {
    id: 'demo.view.zoom-in',
    aliases: ['cmd:zoom-in'],
    name: 'Zoom In',
    information: 'Zooms into the current view',
    shortcut: '+',
    plugin: 'Demo View',
    section: 'View',
    type: 'Command',
    icon: 'search',
  },
  {
    id: 'demo.view.zoom-out',
    aliases: ['cmd:zoom-out'],
    name: 'Zoom Out',
    information: 'Zooms out of the current view',
    shortcut: '-',
    plugin: 'Demo View',
    section: 'View',
    type: 'Command',
    icon: 'search',
  },
  {
    id: 'demo.view.zoom-100',
    aliases: ['cmd:zoom-100'],
    name: 'Zoom 100%',
    information: 'Sets zoom to 100% 1:1 pixel fidelity',
    shortcut: '1',
    plugin: 'Demo View',
    section: 'View',
    type: 'Command',
    icon: 'search',
  },
  {
    id: 'demo.view.zoom-fit',
    aliases: ['cmd:zoom-fit'],
    name: 'Zoom to Fit',
    information: 'Fits entire canvas composition into the viewport',
    shortcut: '0',
    plugin: 'Demo View',
    section: 'View',
    type: 'Command',
    icon: 'maximize',
  },
  {
    id: 'demo.view.wireframe',
    aliases: ['cmd:view-wireframe'],
    name: 'Toggle Wireframe',
    information: 'Switches between shaded, wireframe, and pixel view',
    shortcut: 'W',
    plugin: 'Demo View',
    section: 'View',
    type: 'Command',
    icon: 'eye',
  },
  {
    id: 'demo.view.grid',
    aliases: ['cmd:view-grid'],
    name: 'Toggle Grid',
    information: 'Toggles isometric and 2D canvas alignment grid',
    shortcut: "Ctrl+'",
    plugin: 'Demo View',
    section: 'View',
    type: 'Command',
    icon: 'grid',
  },
];
