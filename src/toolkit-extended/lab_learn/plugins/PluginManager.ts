import { globalPanelRegistry } from '../../../toolkit/PanelRegistry';
import { globalCommandRegistry } from '../../../toolkit/CommandRegistry';
import { AwePluginManifest, LoadedPluginState, PluginContext } from './PluginTypes';

/**
 * PluginManager (Toolkit Extended Tier 2)
 * Orchestrates third-party extensions and plugins.
 * 
 * Architectural Contract:
 * - Baremetal Core (`/src/toolkit/`) has zero knowledge of "plugins" or "loaders".
 * - PluginManager registers panels with `source: manifest.id` directly into Core's
 *   `PanelRegistry`, where Core treats any custom string origin as a first-class citizen.
 * - Manages clean lifecycle hydration and teardown without memory leaks, security holes,
 *   or performance overhead.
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
          metadata: {
            pluginId: manifest.id,
            pluginName: manifest.name,
            version: manifest.version,
          },
        });
        panelTypes.push(p.type);
      });
    }

    // 2. Register commands to Core CommandRegistry
    if (manifest.commands) {
      manifest.commands.forEach((c) => {
        globalCommandRegistry.register({
          ...c,
          plugin: manifest.name,
          source: 'plugin',
        });
        commandIds.push(c.id);
      });
    }

    state.enabled = true;
    state.registeredPanels = panelTypes;
    state.registeredCommands = commandIds;

    const ctx: PluginContext = {
      pluginId: manifest.id,
      pluginName: manifest.name,
    };
    manifest.onEnable?.(ctx);

    this.notify();
    return true;
  }

  disable(pluginId: string): boolean {
    const state = this.plugins.get(pluginId);
    if (!state || !state.enabled) return false;

    // 1. Unregister panels from Core PanelRegistry
    state.registeredPanels.forEach((type: string) => {
      globalPanelRegistry.unregister(type);
    });

    // 2. Unregister commands from Core CommandRegistry
    state.registeredCommands.forEach((id: string) => {
      globalCommandRegistry.unregister(id);
    });

    state.enabled = false;
    state.registeredPanels = [];
    state.registeredCommands = [];

    const ctx: PluginContext = {
      pluginId: state.manifest.id,
      pluginName: state.manifest.name,
    };
    state.manifest.onDisable?.(ctx);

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

  getPlugin(id: string): LoadedPluginState | undefined {
    return this.plugins.get(id);
  }

  getAllPlugins(): LoadedPluginState[] {
    return Array.from(this.plugins.values());
  }

  isPluginEnabled(id: string): boolean {
    return this.plugins.get(id)?.enabled ?? false;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((fn: () => void) => {
      try {
        fn();
      } catch (err) {
        console.error('PluginManager listener error:', err);
      }
    });
  }
}

export const globalPluginManager = new PluginManager();
export default globalPluginManager;
