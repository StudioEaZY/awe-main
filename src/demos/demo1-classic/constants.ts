import { SceneElement, Layout } from '../../types';

// Default initial elements inside viewport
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
  {
    id: 'circle-teal',
    name: 'Accent Core Orb',
    type: 'circle',
    x: 320,
    y: 100,
    width: 140,
    height: 140,
    color: '#10b981',
    opacity: 0.9,
    rotation: 0,
  },
  {
    id: 'text-heading',
    name: 'Vector Text Banner',
    type: 'text',
    x: 120,
    y: 290,
    width: 360,
    height: 44,
    color: '#f59e0b',
    opacity: 1,
    text: 'Responsive Desktop Canvas',
    rotation: 0,
  },
];

// Factory Preset layouts for Demo 1 (Classic IDE)
export const SYSTEM_LAYOUTS: Layout[] = [
  {
    id: 'preset-standard-v3',
    name: 'Integrated Dev Environment',
    isSystem: true,
    leftWidth: 260,
    rightWidth: 290,
    bottomHeight: 180,
    panels: [
      { id: 'explorer', title: 'File Explorer', type: 'explorer', zone: 'left' },
      { id: 'layers', title: 'Layer Stack', type: 'layers', zone: 'left' },
      { id: 'viewport', title: 'Interactive Canvas', type: 'viewport', zone: 'center' },
      { id: 'properties', title: 'Property Inspector', type: 'properties', zone: 'right' },
      { id: 'console', title: 'Terminal Output', type: 'console', zone: 'bottom' },
      { id: 'status', title: 'Engine Status', type: 'engine-status', zone: 'bottom', variant: 'standard', headerVariant: 'unified' },
      { id: 'tools', title: 'Photoshop Tools', type: 'toolbar', zone: 'floating', variant: 'standard', headerVariant: 'unified', collapseMode: 'icon-only', collapsedSize: 46, floatingPos: { x: 280, y: 70, width: 46, height: 500, zIndex: 600 } },
      { id: 'quick-actions', title: 'Quick Actions', type: 'quick-actions', zone: 'floating', variant: 'standard', headerVariant: 'unified', collapseMode: 'icon-only', collapsedSize: 46, floatingPos: { x: 380, y: 70, width: 46, height: 260, zIndex: 605 } },
    ],
  },
  {
    id: 'preset-artist',
    name: 'Properties Core View',
    isSystem: true,
    leftWidth: 0,
    rightWidth: 320,
    bottomHeight: 120,
    panels: [
      { id: 'viewport', title: 'Interactive Canvas', type: 'viewport', zone: 'center' },
      { id: 'properties', title: 'Property Inspector', type: 'properties', zone: 'right' },
      { id: 'layers', title: 'Layer Stack', type: 'layers', zone: 'right' },
      { id: 'tools', title: 'Photoshop Tools', type: 'toolbar', zone: 'floating', variant: 'standard', headerVariant: 'unified', collapseMode: 'icon-only', collapsedSize: 46, floatingPos: { x: 12, y: 70, width: 46, height: 500, zIndex: 600 } },
    ],
  },
  {
    id: 'preset-minimalist',
    name: 'Immersive Focus Workspace',
    isSystem: true,
    leftWidth: 0,
    rightWidth: 0,
    bottomHeight: 0,
    panels: [
      { id: 'viewport', title: 'Interactive Canvas', type: 'viewport', zone: 'center' },
      { id: 'console', title: 'Terminal Output', type: 'console', zone: 'floating', floatingPos: { x: 50, y: 450, width: 620, height: 180, zIndex: 610 } },
    ],
  },
];
