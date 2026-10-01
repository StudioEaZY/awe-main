import { globalPanelRegistry } from '../toolkit/PanelRegistry';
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
import AppFrame from '../toolkit-extended/AppFrame';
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
    
    // Core panels
    globalPanelRegistry.register('viewport', ViewportWidget, 'core');
    globalPanelRegistry.register('properties', PropertiesWidget, 'core');
    globalPanelRegistry.register('layers', LayersWidget, 'core');
    globalPanelRegistry.register('explorer', ExplorerWidget, 'core');
    globalPanelRegistry.register('custom', CustomWidget, 'core');
    globalPanelRegistry.register('timeline', TimelinePanel, 'core');
    globalPanelRegistry.register('assets', AssetsPanel, 'core');
    globalPanelRegistry.register('state-inspector', StateInspectorPanel, 'core');
    globalPanelRegistry.register('network', NetworkPanel, 'core');
    globalPanelRegistry.register('git', GitPanel, 'core');
    globalPanelRegistry.register('outline', OutlinePanel, 'core');
    globalPanelRegistry.register('search', SearchPanel, 'core');
    globalPanelRegistry.register('problems', ProblemsPanel, 'core');
    globalPanelRegistry.register('comments', CommentsPanel, 'core');
    globalPanelRegistry.register('settings', SettingsPanel, 'core');
    globalPanelRegistry.register('engine-status', EngineStatusPanel, 'standard', {
      title: 'Engine Status',
      icon: 'activity',
      description: 'Living reference standard panel with locked horizontal row orientation',
    });
    globalPanelRegistry.register('registry-manager', RegistryManagerWidget, 'core', {
      title: 'Registry Manager',
      icon: 'sliders',
      description: 'Universal Registry Manager & Palette Customizer',
    });

    // Standard panels (Console, Toolbar, Graphic Tools -> toolbar & quick actions)
    globalPanelRegistry.register('console', ConsoleWidget, 'standard');
    globalPanelRegistry.register('toolbar', ToolbarWidget, 'standard');
    globalPanelRegistry.register('quick-actions', QuickActionsWidget, 'standard');
    globalPanelRegistry.register('radial-palette', RadialPalettePanel, 'standard', {
      title: 'Radial Action Dial',
      icon: 'compass',
      description: 'Touch-optimized frameless circular radial panel',
    });

    // App Frame
    globalPanelRegistry.register('app-frame', AppFrame, 'app-frame');

    // Template assemble panels for demos
    globalPanelRegistry.register('template-core', TemplateCorePanel, 'core');
    globalPanelRegistry.register('template-standard', TemplateStandardPanel, 'standard');
    globalPanelRegistry.register('template-window', TemplateWindowPanel, 'window');

    // Default sample extensions (Demos layer)
    registerDemoPlugins();
}
