import { definePanel, globalPanelRegistry } from '../toolkit/PanelRegistry';
import {
  defineCorePanel,
  defineShapedPanel,
  defineStandardRailPanel,
  defineStandardStripPanel,
  defineWindowPanel,
} from '../toolkit/PanelTemplates';
import { useDemoApp } from '../DemoAppContext';
import { usePanelContext } from '../toolkit/WorkspaceContext';
import React from 'react';

// Import app panels
import ViewportPanel from '../panels/ViewportPanel';
import PropertiesPanel from '../panels/PropertiesPanel';
import LayersPanel from '../panels/LayersPanel';
import ExplorerPanel from '../panels/ExplorerPanel';
import ConsolePanel from '../panels/ConsolePanel';
import CustomPanel from '../panels/CustomPanel';
import GraphicToolsPanel from '../panels/GraphicToolsPanel';
import AppFrame from './shared-kit/AppFrame';
import { registerDemoPlugins } from './plugins/samplePlugins';
import { TemplateCorePanel, TemplateStandardPanel, TemplateWindowPanel } from '../panels/TemplatePanels';
import { registerDemoIcons } from './demoIcons';

// New panels
import TimelinePanel from '../panels/TimelinePanel';
import AssetsPanel from '../panels/AssetsPanel';
import StateInspectorPanel from '../panels/StateInspectorPanel';
import NetworkPanel from '../panels/NetworkPanel';
import GitPanel from '../panels/GitPanel';
import OutlinePanel from '../panels/OutlinePanel';
import SearchPanel from '../panels/SearchPanel';
import ProblemsPanel from '../panels/ProblemsPanel';
import CommentsPanel from '../panels/CommentsPanel';
import SettingsPanel from '../panels/SettingsPanel';
import QuickActionsPanel from '../panels/QuickActionsPanel';
import EngineStatusPanel from '../panels/EngineStatusPanel';
import DynamicCompanionPanel from '../panels/DynamicCompanionPanel';
import RadialPalettePanel from '../panels/shared/RadialPalettePanel';
import RegistryManagerWidget from '../panels/RegistryManagerPanel';

const ViewportWidget = () => {
    const ctx = useDemoApp();
    return React.createElement(ViewportPanel, { elements: ctx.elements, selectedId: ctx.selectedId, onSelect: ctx.onSelect, onUpdateElement: ctx.onUpdateElement, onAddElement: ctx.onAddElement, onDeleteElement: ctx.onDeleteElement, theme: ctx.theme });
};

const PropertiesWidget = () => {
    const ctx = useDemoApp();
    return React.createElement(PropertiesPanel, { selectedId: ctx.selectedId, elements: ctx.elements, onUpdateElement: ctx.onUpdateElement, panelsCount: ctx.panelsCount, layoutsCount: ctx.layoutsCount });
};

const LayersWidget = () => {
    const ctx = useDemoApp();
    return React.createElement(LayersPanel, { elements: ctx.elements, selectedId: ctx.selectedId, onSelect: ctx.onSelect, onUpdateElement: ctx.onUpdateElement, onDeleteElement: ctx.onDeleteElement, onReorderElements: ctx.onReorderElements, onAddElement: ctx.onAddElement });
};

const ExplorerWidget = () => {
    const ctx = useDemoApp();
    return React.createElement(ExplorerPanel, { onOpenFile: ctx.onOpenFile });
};

const ConsoleWidget = () => {
    const ctx = useDemoApp();
    return React.createElement(ConsolePanel, { logs: ctx.logs, onClearLogs: ctx.onClearLogs, onExecuteCommand: ctx.onExecuteCommand });
};

const ToolbarWidget = () => {
    return React.createElement(GraphicToolsPanel);
};

const QuickActionsWidget = () => {
    return React.createElement(QuickActionsPanel);
};

const CustomWidget = () => {
    const ctx = useDemoApp();
    const panelCtx = usePanelContext();
    return React.createElement(CustomPanel, { panel: { id: panelCtx.panelId, title: panelCtx.panelType, type: panelCtx.panelType, zone: 'center' } as any, onUpdatePanel: ctx.handleUpdatePanel });
};

let registered = false;

export function registerSharedPanels() {
    if (registered) return;
    registered = true;

    // Register demo-specific domain icons
    registerDemoIcons();

    const blueprints = [
      defineCorePanel({ type: 'viewport', title: 'Interactive Canvas', description: '2D Graphics Sandbox', icon: 'monitor', component: ViewportWidget, minWidth: 180, minHeight: 140 }),
      defineCorePanel({ type: 'properties', title: 'Property Inspector', description: 'Data controls', icon: 'sliders', component: PropertiesWidget, minWidth: 160, minHeight: 120 }),
      defineCorePanel({ type: 'layers', title: 'Layer Stack', description: 'Element stack', icon: 'layers', component: LayersWidget, minWidth: 150, minHeight: 120 }),
      defineCorePanel({ type: 'explorer', title: 'File Explorer', description: 'Directory view', icon: 'folder', component: ExplorerWidget, minWidth: 140, minHeight: 120 }),
      definePanel({ type: 'custom', title: 'Custom Panel', icon: 'file', variant: 'core', component: CustomWidget }),
      definePanel({ type: 'timeline', title: 'Timeline', description: 'Animation timeline', icon: 'activity', variant: 'core', component: TimelinePanel }),
      definePanel({ type: 'assets', title: 'Assets', description: 'Media library', icon: 'image', variant: 'core', component: AssetsPanel }),
      definePanel({ type: 'state-inspector', title: 'State Inspector', description: 'App state', icon: 'code', variant: 'core', component: StateInspectorPanel }),
      definePanel({ type: 'network', title: 'Network', description: 'API requests', icon: 'activity', variant: 'core', component: NetworkPanel }),
      definePanel({ type: 'git', title: 'Git', description: 'Version control', icon: 'code', variant: 'core', component: GitPanel }),
      definePanel({ type: 'outline', title: 'Outline', description: 'Document tree', icon: 'layers', variant: 'core', component: OutlinePanel }),
      definePanel({ type: 'search', title: 'Search', description: 'Global search', icon: 'search', variant: 'core', component: SearchPanel }),
      definePanel({ type: 'problems', title: 'Problems', description: 'Errors & Warnings', icon: 'help', variant: 'core', component: ProblemsPanel }),
      definePanel({ type: 'comments', title: 'Comments', description: 'Contextual notes', icon: 'tag', variant: 'core', component: CommentsPanel }),
      definePanel({ type: 'settings', title: 'Settings', description: 'Preferences', icon: 'settings', variant: 'core', component: SettingsPanel }),
      defineStandardStripPanel({
        type: 'engine-status',
        title: 'Engine Status',
        description: 'Living reference standard panel with locked horizontal row orientation',
        icon: 'activity',
        component: EngineStatusPanel,
        height: 32,
        minWidth: 48,
        lockOrientation: true,
        defaultFloatingSize: { width: 420, height: 64 },
      }),
      definePanel({
        type: 'registry-manager',
        title: 'Registry Manager',
        description: 'Universal Registry Manager & Palette Customizer',
        icon: 'sliders',
        variant: 'core',
        component: RegistryManagerWidget,
        sizing: { defaultFloatingSize: { width: 920, height: 640 } },
      }),
      definePanel({
        type: 'console',
        title: 'Console',
        description: 'Terminal output',
        icon: 'terminal',
        variant: 'standard',
        headerVariant: 'unified',
        component: ConsoleWidget,
        sizing: { dockedSizing: 'intrinsic', minHeight: 110, defaultFloatingSize: { width: 480, height: 220 } },
      }),
      defineStandardRailPanel({
        type: 'toolbar',
        title: 'Photoshop Tools',
        description: 'Floating & docked compact graphic toolbar (1-col / 2-col discrete)',
        icon: 'tool',
        component: ToolbarWidget,
        discreteWidths: [46, 80],
        rowHeight: 46,
        defaultFloatingSize: { width: 46, height: 500 },
      }),
      defineStandardRailPanel({
        type: 'quick-actions',
        title: 'Quick Actions',
        description: 'Compact customizable action rail',
        icon: 'sparkles',
        component: QuickActionsWidget,
        width: 46,
        rowHeight: 42,
        defaultFloatingSize: { width: 46, height: 220 },
      }),
      defineShapedPanel({
        type: 'radial-palette',
        title: 'Radial Action Dial',
        description: 'Touch-optimized frameless circular radial panel (reverts to unified on dock)',
        icon: 'compass',
        shapeId: 'circle',
        dockedBehavior: 'revert-to-variant',
        component: RadialPalettePanel,
        defaultFloatingSize: { width: 220, height: 220 },
        defaultState: {
          shape: 'circle',
          isCircle: true,
          headerPlacement: 'center',
          touchMode: true,
        },
      }),
      definePanel({ type: 'dynamic-companion', title: 'Dynamic Companion', variant: 'standard', headerVariant: 'unified', component: DynamicCompanionPanel }),
      definePanel({ type: 'app-frame', title: 'App Frame', variant: 'app-frame', headerVariant: 'app-shell', component: AppFrame }),
      definePanel({ type: 'template-core', title: 'Empty (Core)', variant: 'core', headerVariant: 'default', component: TemplateCorePanel }),
      definePanel({ type: 'template-standard', title: 'Empty (Standard)', variant: 'standard', headerVariant: 'unified', component: TemplateStandardPanel }),
      defineWindowPanel({ type: 'template-window', title: 'Empty (Window)', component: TemplateWindowPanel }),
    ];

    for (const bp of blueprints) {
      globalPanelRegistry.register(bp);
    }

    // Default sample extensions (Demos layer)
    registerDemoPlugins();
}
