import React from 'react';
import { PanelCategory, PanelConstraints, PanelDefinition } from '../../../toolkit/PanelRegistry';
import { CommandDef } from '../../../toolkit/CommandRegistry';

export interface PluginPanelDefinition {
  type: string;
  component: React.ComponentType<any>;
  title: string;
  category?: PanelCategory;
  icon?: string;
  description?: string;
  tags?: string[];
  constraints?: PanelConstraints;
  defaultState?: Record<string, any>;
}

export interface PluginContext {
  pluginId: string;
  pluginName: string;
  log?: (message: string, type?: 'info' | 'warn' | 'error' | 'success') => void;
}

export interface AwePluginManifest {
  id: string; // Unique plugin identifier (e.g. 'audio-suite')
  name: string; // Human-readable name (e.g. 'Audio Mastering Suite')
  version?: string; // Semantic version
  description?: string;
  author?: string;
  icon?: string;
  panels?: PluginPanelDefinition[];
  commands?: CommandDef[];
  onEnable?: (context: PluginContext) => void;
  onDisable?: (context: PluginContext) => void;
}

export interface LoadedPluginState {
  manifest: AwePluginManifest;
  enabled: boolean;
  registeredPanels: string[];
  registeredCommands: string[];
}
