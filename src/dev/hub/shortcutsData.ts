import { ShortcutItem } from './types';

export const SHORTCUTS_DATA: readonly ShortcutItem[] = [
  { 
    id: 'hub', 
    name: 'Open Dev Hub', 
    category: 'global', 
    shortcut: 'Alt + Shift + M', 
    action: 'Toggle Dev Hub Suite', 
    description: 'Universal developer suite containing shortcuts, demo switcher, zoning catalog, and storage inspector.' 
  },
  { 
    id: 'demo', 
    name: 'Switch Demo Workspace', 
    category: 'global', 
    shortcut: 'Alt + Shift + D', 
    action: 'Open Demo Switcher', 
    description: 'Quick jump directly to the Environments & Demos tab to switch between EaZY Zoning and reference labs.' 
  },
  { 
    id: 'docs', 
    name: 'Open Architecture Docs', 
    category: 'global', 
    shortcut: 'Alt + Shift + H', 
    action: 'Open Docs Viewer', 
    description: 'Jump directly to the living architectural specifications and engine invariant documentation.' 
  },
  { 
    id: 'viz-debug', 
    name: 'Visualizer DevTools Inspector', 
    category: 'global', 
    shortcut: 'Alt + Shift + V', 
    action: 'Open Viz Debug Tab', 
    description: 'Inspect active/last-hovered drop zones, toggle the live drag HUD, and copy Markdown/JSON reports.' 
  },
  { 
    id: 'viz-snapshot', 
    name: 'Capture & Copy Visualizer Snapshot', 
    category: 'global', 
    shortcut: 'F8', 
    action: 'Freeze & Copy Mid-Drag', 
    description: 'Captures the current drag frame (or last hovered zone) and copies a formatted Markdown report to clipboard.' 
  },
  { 
    id: 'reset', 
    name: 'Reset Workspace Layout', 
    category: 'global', 
    shortcut: 'Ctrl + Alt + R', 
    action: 'In-Memory State Reset', 
    description: 'Flushes runtime mutations and restores the factory default layout snapshot without reloading the page.' 
  },
  { 
    id: 'undo', 
    name: 'Undo Workspace Action', 
    category: 'global', 
    shortcut: 'Ctrl + Z', 
    action: 'Undo Layout / Body Change', 
    description: 'Reverts the latest panel move, dock, track resize, collapse, or body customization transaction.' 
  },
  { 
    id: 'redo', 
    name: 'Redo Workspace Action', 
    category: 'global', 
    shortcut: 'Ctrl + Shift + Z', 
    action: 'Redo Layout / Body Change', 
    description: 'Reapplies the previously undone workspace layout or panel body transaction.' 
  },
  { 
    id: 'registry', 
    name: 'Registry Manager (Customize)', 
    category: 'global', 
    shortcut: 'Shift + F12', 
    action: 'Launch Registry Suite', 
    description: 'Inspect, rebind hotkeys, filter tools/panels, and customize toolbars across 3 distinct layout looks.' 
  },
  { 
    id: 'plugins', 
    name: 'Extensions & Plugins', 
    category: 'global', 
    shortcut: 'Shift + F10', 
    action: 'Open Extensions Manager', 
    description: 'View loaded plugins, toggle engine extensions, and inspect dynamic slot contributions.' 
  },
  { 
    id: 'panels', 
    name: 'Add Panels Catalog', 
    category: 'global', 
    shortcut: 'Alt + Shift + P', 
    action: 'Open Panel Catalog', 
    description: 'Instantiate and inject new Core, Standard, or Custom panels directly into the active layout.' 
  },
  { 
    id: 'radial', 
    name: 'Add Radial Action Dial', 
    category: 'global', 
    shortcut: 'Alt + Shift + C', 
    action: 'Create Radial Panel', 
    description: 'Instantiate a touch-optimized frameless circular panel with radial tools and 1:1 aspect ratio.' 
  },
  { 
    id: 'fullscreen', 
    name: 'Toggle Core Full-Screen', 
    category: 'global', 
    shortcut: 'Ctrl + Tab', 
    action: 'Maximize Viewport', 
    description: 'Toggles full-screen maximize for the currently focused Core panel over the workspace shell.' 
  },
  { 
    id: 'collapse', 
    name: 'Toggle Collapse Panel', 
    category: 'global', 
    shortcut: 'Alt + Z', 
    action: 'Collapse / Expand Panel', 
    description: 'Collapses or expands the focused panel while respecting tab-strip position and orientation (also Double-Click grip handle).' 
  },
  { 
    id: 'deep-collapse', 
    name: 'Deep Collapse to Slim Rail', 
    category: 'global', 
    shortcut: 'Alt + Shift + Z', 
    action: 'Fold to 2x∞ Rail', 
    description: 'Folds the focused panel (docked or floating) into a 16px slim rail and frees track space (also Shift + Double-Click grip handle).' 
  },
  { 
    id: 'escape', 
    name: 'Dismiss Modal / Cancel Dock', 
    category: 'global', 
    shortcut: 'Escape', 
    action: 'Cancel / Close', 
    description: 'Dismisses open dialogs or cleanly aborts an active dock-drag operation and restores origin geometry.' 
  },
  
  { 
    id: 'sys1', 
    name: 'System 1: Unified Desktop (EaZY)', 
    category: 'systems', 
    shortcut: 'Alt + 1', 
    action: 'Activate System 1', 
    description: 'Single-tier unified header with headroom title, integrated window controls, and orientation indicator.' 
  },
  { 
    id: 'sys2', 
    name: 'System 2: Decoupled Multi-Tier', 
    category: 'systems', 
    shortcut: 'Alt + 2', 
    action: 'Activate System 2', 
    description: 'Classic floating titlebar above tab strip, with docked subheader docking grip handle.' 
  },
  { 
    id: 'sys3', 
    name: 'System 3: Tab-First Stacking', 
    category: 'systems', 
    shortcut: 'Alt + 3', 
    action: 'Activate System 3', 
    description: 'Latent tabbed container from birth; promotes to Group Window on inward multi-drop.' 
  },

  { 
    id: 'g_undock', 
    name: 'Double-Click Tab to Undock', 
    category: 'gestures', 
    shortcut: 'Double Click', 
    action: 'Pop Out Window', 
    description: 'Double-clicking any tab or header immediately pops it out into a floating window at the cursor position.' 
  },
  { 
    id: 'g_stack', 
    name: 'Drop Center to Tab-Stack', 
    category: 'gestures', 
    shortcut: 'Drag -> Center', 
    action: 'Stack Tabs', 
    description: 'Dragging a panel titlebar and releasing over another panel center hotspot joins them into a tab stack.' 
  },
  { 
    id: 'g_inward', 
    name: 'Inward Core Split Docking', 
    category: 'gestures', 
    shortcut: 'Drag -> Core Edge', 
    action: 'Split Inward', 
    description: 'Dragging over a Core panel body reveals directional drop zones (top/bottom/left/right) to split inward.' 
  },
  { 
    id: 'g_resize', 
    name: 'Corner Resizing Grab Node', 
    category: 'gestures', 
    shortcut: 'Drag Node', 
    action: 'Resize Viewport', 
    description: 'Grab the bottom-right corner indicator to smoothly resize floating window viewports.' 
  },
];
