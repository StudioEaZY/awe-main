import React from 'react';
import { SquareDashed, Code, Terminal, MonitorPlay, Layers, FileJson, PenTool } from 'lucide-react';
import { PayloadOption } from './shared-kit/labs/panel-creator/PanelCreatorModal';

export const DEMO_PAYLOAD_OPTIONS: PayloadOption[] = [
  { id: 'empty', title: 'Empty', description: 'A blank drop target', icon: <SquareDashed size={16} />, registryType: 'template-core' },
  { id: 'viewport', title: 'Interactive Canvas', description: '2D Graphics Sandbox', icon: <MonitorPlay size={16} />, registryType: 'viewport' },
  { id: 'explorer', title: 'File Explorer', description: 'Directory view', icon: <Code size={16} />, registryType: 'explorer' },
  { id: 'properties', title: 'Property Inspector', description: 'Data controls', icon: <FileJson size={16} />, registryType: 'properties' },
  { id: 'layers', title: 'Layers', description: 'Element stack', icon: <Layers size={16} />, registryType: 'layers' },
  { id: 'console', title: 'Console', description: 'Terminal output', icon: <Terminal size={16} />, registryType: 'console' },
  { id: 'timeline', title: 'Timeline', description: 'Animation timeline', icon: <SquareDashed size={16} />, registryType: 'timeline' },
  { id: 'assets', title: 'Assets', description: 'Media library', icon: <Layers size={16} />, registryType: 'assets' },
  { id: 'state-inspector', title: 'State Inspector', description: 'App state', icon: <Code size={16} />, registryType: 'state-inspector' },
  { id: 'network', title: 'Network', description: 'API requests', icon: <MonitorPlay size={16} />, registryType: 'network' },
  { id: 'git', title: 'Git', description: 'Version control', icon: <Code size={16} />, registryType: 'git' },
  { id: 'outline', title: 'Outline', description: 'Document tree', icon: <Layers size={16} />, registryType: 'outline' },
  { id: 'search', title: 'Search', description: 'Global search', icon: <Terminal size={16} />, registryType: 'search' },
  { id: 'problems', title: 'Problems', description: 'Errors & Warnings', icon: <FileJson size={16} />, registryType: 'problems' },
  { id: 'comments', title: 'Comments', description: 'Contextual notes', icon: <SquareDashed size={16} />, registryType: 'comments' },
  { id: 'settings', title: 'Settings', description: 'Preferences', icon: <FileJson size={16} />, registryType: 'settings' },
  { id: 'engine-status', title: 'Engine Status', description: 'System status bar', icon: <Terminal size={16} />, registryType: 'engine-status' },
  { id: 'toolbar', title: 'Graphic Tools', description: 'Floating toolbar', icon: <PenTool size={16} />, registryType: 'toolbar' },
  { id: 'quick-actions', title: 'Quick Actions', description: 'Common actions', icon: <PenTool size={16} />, registryType: 'quick-actions' },
  { id: 'dynamic-companion', title: 'Dynamic Companion', description: 'Signal-driven standard companion panel', icon: <PenTool size={16} />, registryType: 'dynamic-companion' },
  { id: 'radial-palette', title: 'Radial Action Dial', description: 'Touch circular radial dial', icon: <PenTool size={16} />, registryType: 'radial-palette' },
];
