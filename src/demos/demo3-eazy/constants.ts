import { SceneElement, Layout } from '../../types';
import { CyberHudHeader } from './experimental';

export const DEFAULT_ELEMENTS: SceneElement[] = [
  {
    id: 'rect-orange',
    name: 'Primary Frame background',
    type: 'rectangle',
    x: 40,
    y: 60,
    width: 240,
    height: 180,
    color: '#3b82f6',
    opacity: 0.85,
    rotation: 0,
  },
];

export const SYSTEM_LAYOUTS: Layout[] = [
  {
    id: 'preset-eazy-v9',
    name: 'EaZY Zoning Workspace',
    isSystem: true,
    leftWidth: 0,
    rightWidth: 0,
    bottomHeight: 0,
    panels: [
      {
        id: 'app-root',
        title: 'AWE Workspace',
        type: 'app-frame',
        zone: 'center',
        headerVariant: 'app-shell',
        state: { resizeEdges: ['top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'] },
      },
      { id: 'viewport', parentId: 'app-root', title: 'Interactive Canvas', type: 'viewport', zone: 'center', variant: 'core' },
      { id: 'explorer', parentId: 'app-root', title: 'File Explorer', type: 'explorer', zone: 'left', variant: 'core' },
      { id: 'properties', parentId: 'app-root', title: 'Property Inspector', type: 'properties', zone: 'right', variant: 'core' },
      { id: 'status', parentId: 'app-root', title: 'Engine Status', type: 'engine-status', zone: 'bottom', variant: 'standard', headerVariant: 'unified', state: { orientation: 'row', lockOrientation: true, sizing: { dockedSizing: 'intrinsic', minHeight: 32, minWidth: 48, discreteHeights: [32] } } },
      {
        id: 'scene-window',
        title: 'Scene Inspector',
        type: 'layers',
        zone: 'floating',
        variant: 'core',
        headerVariant: 'default',
        floatingPos: { x: 460, y: 150, width: 290, height: 360, zIndex: 610 },
      },
      {
        id: 'tools',
        title: 'Photoshop Tools',
        type: 'toolbar',
        zone: 'floating',
        variant: 'standard',
        headerVariant: 'unified',
        floatingPos: { x: 280, y: 150, width: 46, height: 500, zIndex: 600 },
        state: {
          sizing: {
            dockedSizing: 'intrinsic',
            minWidth: 46,
            discreteWidths: [46, 80],
            defaultFloatingSize: { width: 46, height: 500 },
          },
        },
      },
      {
        id: 'quick-actions',
        title: 'Quick Actions',
        type: 'quick-actions',
        zone: 'floating',
        variant: 'standard',
        headerVariant: 'unified',
        floatingPos: { x: 380, y: 150, width: 46, height: 220, zIndex: 605 },
        state: {
          sizing: {
            dockedSizing: 'intrinsic',
            minWidth: 46,
            defaultFloatingSize: { width: 46, height: 220 },
          },
        },
      },
      {
        id: 'radial-dial',
        title: 'Radial Dial',
        type: 'radial-palette',
        zone: 'floating',
        variant: 'standard',
        headerVariant: 'none',
        floatingPos: { x: 780, y: 170, width: 220, height: 220, zIndex: 650 },
        state: {
          shape: 'circle',
          isCircle: true,
          headerPlacement: 'center',
          touchMode: true,
        },
      },
      {
        id: 'cyber-hud-01',
        title: '⚡ QUANTUM HUD [EX-01]',
        type: 'cyber-hud-diagnostics',
        zone: 'floating',
        variant: 'standard',
        headerVariant: 'cyber-hud',
        headerComponent: CyberHudHeader,
        floatingPos: { x: 480, y: 130, width: 360, height: 340, zIndex: 670 },
        state: {
          suppressTitlebar: true,
          controlHost: 'subheader',
          controlFilter: ['close', 'fullscreen'],
        },
      },
    ],
  },
];
