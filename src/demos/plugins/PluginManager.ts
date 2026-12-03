import { globalPanelRegistry } from '../../toolkit/PanelRegistry';
import { globalCommandRegistry } from '../../toolkit/CommandRegistry';
import { AwePluginManifest, LoadedPluginState, PluginContext } from './PluginTypes';

/**
 * PluginManager (Demo Application Layer)
 * Demonstrates how a host application can implement an extension subsystem
 * on top of Baremetal Core's PanelRegistry and CommandRegistry.
 * 
 * Architectural Contract:
 * - Baremetal Core (`/src/toolkit/`) has zero knowledge of "plugins" or "loaders".
 * - PluginManager registers panels with `source: manifest.id` directly into Core's
 *   `PanelRegistry`, where Core treats any custom string origin as a first-class citizen.
 * - This lives strictly in the Demos layer and does NOT pollute Toolkit Extended.
 */
export class PluginManager {
  private plugins = new Map<string, LoadedPluginState>();
  private listeners = new Set<() => void>();

  register(manifest: AwePluginManifest, autoEnable = true): boolean {
    if (this.plugins.has(manifest.id)) {
      console.warn(`Plugin "${manifest.id}" is already registered.`);
      return false;
    }

    const state: LoadedPluginState = {
      manifest,
      enabled: false,
      registeredPanels: [],
      registeredCommands: [],
    };
    this.plugins.set(manifest.id, state);

    if (autoEnable) {
      this.enable(manifest.id);
    } else {
      this.notify();
    }
    return true;
  }

  enable(pluginId: string): boolean {
    const state = this.plugins.get(pluginId);
    if (!state || state.enabled) return false;

    const { manifest } = state;
    const panelTypes: string[] = [];
    const commandIds: string[] = [];

    // 1. Register panels to Core PanelRegistry
    // Core accepts the custom source string directly without needing domain plugin logic
    if (manifest.panels) {
      manifest.panels.forEach((p) => {
        globalPanelRegistry.register(p.type, p.component, p.category || 'standard', {
          source: manifest.id, // Custom origin: Core treats it as a first-class citizen!
          title: p.title,
          icon: p.icon,
          description: p.description,
          tags: p.tags,
          constraints: p.constraints,
          defaultState: p.defaultState,
        });
        panelTypes.push(p.type);
      });
    }

    // 2. Register commands to Core CommandRegistry
    if (manifest.commands) {
      manifest.commands.forEach((c) => {
        globalCommandRegistry.register({
          ...c,
          plugin: manifest.id,
        });
        commandIds.push(c.id);
      });
    }

    // 3. Lifecycle hook
    const context: PluginContext = {
      pluginId: manifest.id,
      pluginName: manifest.name,
      log: (msg, type = 'info') => {
        console.log(`[Plugin:${manifest.id}][${type.toUpperCase()}] ${msg}`);
      },
    };

    try {
      manifest.onEnable?.(context);
    } catch (e) {
      console.error(`Error enabling plugin ${manifest.id}:`, e);
    }

    state.enabled = true;
    state.registeredPanels = panelTypes;
    state.registeredCommands = commandIds;

    this.notify();
    return true;
  }

  disable(pluginId: string): boolean {
    const state = this.plugins.get(pluginId);
    if (!state || !state.enabled) return false;

    const { manifest } = state;

    // 1. Unregister commands
    state.registeredCommands.forEach((id) => {
      globalCommandRegistry.unregister(id);
    });
    state.registeredCommands = [];

    // 2. Unregister panels from PanelRegistry
    state.registeredPanels.forEach((type) => {
      globalPanelRegistry.unregister(type);
    });
    state.registeredPanels = [];

    // 3. Lifecycle hook
    const context: PluginContext = {
      pluginId: manifest.id,
      pluginName: manifest.name,
    };

    try {
      manifest.onDisable?.(context);
    } catch (e) {
      console.error(`Error disabling plugin ${manifest.id}:`, e);
    }

    state.enabled = false;
    this.notify();
    return true;
  }

  unregister(pluginId: string): boolean {
    if (!this.plugins.has(pluginId)) return false;
    this.disable(pluginId);
    this.plugins.delete(pluginId);
    this.notify();
    return true;
  }

  getPlugin(pluginId: string): LoadedPluginState | undefined {
    return this.plugins.get(pluginId);
  }

  getAllPlugins(): LoadedPluginState[] {
    return Array.from(this.plugins.values());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

export const globalPluginManager = new PluginManager();
