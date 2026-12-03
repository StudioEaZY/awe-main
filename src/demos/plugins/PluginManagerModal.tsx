import React, { useState, useEffect } from 'react';
import { Package, X, Check, Power, Layers, Terminal, Info, ExternalLink } from 'lucide-react';
import { globalPluginManager } from './PluginManager';
import { LoadedPluginState } from './PluginTypes';

export interface PluginManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PluginManagerModal: React.FC<PluginManagerModalProps> = ({ isOpen, onClose }) => {
  const [plugins, setPlugins] = useState<LoadedPluginState[]>([]);
  const [selectedPluginId, setSelectedPluginId] = useState<string | null>(null);

  useEffect(() => {
    const update = () => {
      const list = globalPluginManager.getAllPlugins();
      setPlugins([...list]);
      if (list.length > 0 && !selectedPluginId) {
        setSelectedPluginId(list[0].manifest.id);
      }
    };

    update();
    const unsubscribe = globalPluginManager.subscribe(update);
    return () => unsubscribe();
  }, [selectedPluginId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selected = plugins.find((p) => p.manifest.id === selectedPluginId) || plugins[0];

  const handleToggle = (id: string, currentlyEnabled: boolean) => {
    if (currentlyEnabled) {
      globalPluginManager.disable(id);
    } else {
      globalPluginManager.enable(id);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#141414] border border-neutral-300 dark:border-neutral-800 rounded-xl shadow-2xl flex flex-col w-[92vw] h-[85vh] max-w-4xl overflow-hidden text-neutral-900 dark:text-neutral-100">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-[#1a1a1a]/80 select-none">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-500">
              <Package size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <span>Extensions & Plugins (Demo)</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
                  {plugins.filter((p) => p.enabled).length}/{plugins.length} Active
                </span>
              </h2>
              <p className="text-[11px] text-neutral-500">
                Host application demo registering panels and commands directly into Core registries.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors"
            title="Close (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Column: Plugin List */}
          <div className="w-1/3 min-w-[240px] max-w-[320px] border-r border-neutral-200 dark:border-neutral-800 p-3 space-y-2 overflow-y-auto bg-neutral-50/40 dark:bg-[#121212]">
            {plugins.length === 0 ? (
              <div className="text-xs text-neutral-500 p-4 text-center">
                No extensions loaded.
              </div>
            ) : (
              plugins.map((item) => {
                const isSelected = item.manifest.id === selectedPluginId;
                return (
                  <div
                    key={item.manifest.id}
                    onClick={() => setSelectedPluginId(item.manifest.id)}
                    className={`cursor-pointer p-3 rounded-lg border transition-all text-left flex flex-col gap-1.5 ${
                      isSelected
                        ? 'border-sky-500/80 bg-sky-500/5 dark:bg-sky-950/20 shadow-sm'
                        : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 bg-white dark:bg-[#161616]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs truncate max-w-[170px]">
                        {item.manifest.name}
                      </span>
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded font-medium flex items-center gap-1 ${
                          item.enabled
                            ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                            : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${item.enabled ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                        {item.enabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>

                    <div className="text-[11px] text-neutral-500 line-clamp-1">
                      {item.manifest.description || 'No description'}
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-neutral-400 pt-1 border-t border-neutral-100 dark:border-neutral-800/60">
                      <span>v{item.manifest.version || '1.0.0'}</span>
                      <span>{item.manifest.author || 'Unknown'}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Column: Selected Plugin Details & Inspector */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6 bg-white dark:bg-[#141414]">
            {selected ? (
              <>
                {/* Plugin Header Card */}
                <div className="flex items-start justify-between p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-[#181818]">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold">{selected.manifest.name}</h3>
                      <span className="text-xs font-mono text-neutral-500">v{selected.manifest.version || '1.0.0'}</span>
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-xl">
                      {selected.manifest.description}
                    </p>
                    <div className="flex items-center gap-4 text-xs text-neutral-400 mt-3 font-mono">
                      <span>ID: <code className="text-sky-400">{selected.manifest.id}</code></span>
                      <span>Author: {selected.manifest.author}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggle(selected.manifest.id, selected.enabled)}
                    className={`cursor-pointer flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shadow-sm ${
                      selected.enabled
                        ? 'bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/30'
                        : 'bg-sky-500 text-white hover:bg-sky-600'
                    }`}
                  >
                    <Power size={13} />
                    <span>{selected.enabled ? 'Disable Plugin' : 'Enable Plugin'}</span>
                  </button>
                </div>

                {/* Injected Panels into Core PanelRegistry */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-2">
                    <Layers size={13} className="text-sky-500" />
                    <span>Panels Injected into Baremetal PanelRegistry ({selected.manifest.panels?.length || 0})</span>
                  </h4>

                  <div className="space-y-2">
                    {selected.manifest.panels && selected.manifest.panels.length > 0 ? (
                      selected.manifest.panels.map((p) => (
                        <div
                          key={p.type}
                          className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/40 dark:bg-[#181818] flex items-center justify-between"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-xs">{p.title}</span>
                              <span className="font-mono text-[10px] text-neutral-400">type: "{p.type}"</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-400 font-mono">
                                source: "{selected.manifest.id}"
                              </span>
                            </div>
                            <div className="text-[11px] text-neutral-500 mt-0.5">{p.description}</div>
                          </div>

                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                              selected.enabled
                                ? 'bg-emerald-500/10 text-emerald-400'
                                : 'bg-neutral-800 text-neutral-500'
                            }`}
                          >
                            {selected.enabled ? 'Registered in Core' : 'Unregistered'}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-neutral-500 italic">No panels declared by this plugin.</div>
                    )}
                  </div>
                </div>

                {/* Injected Commands into Core CommandRegistry */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-2">
                    <Terminal size={13} className="text-sky-500" />
                    <span>Commands Injected into CommandRegistry ({selected.manifest.commands?.length || 0})</span>
                  </h4>

                  <div className="space-y-2">
                    {selected.manifest.commands && selected.manifest.commands.length > 0 ? (
                      selected.manifest.commands.map((cmd) => (
                        <div
                          key={cmd.id}
                          className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/40 dark:bg-[#181818] flex items-center justify-between"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-xs">{cmd.name}</span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-400">
                                {cmd.type || 'Command'}
                              </span>
                            </div>
                            <div className="text-[11px] text-neutral-500 mt-0.5">{cmd.information}</div>
                          </div>

                          <div className="flex items-center gap-2">
                            {cmd.shortcut && (
                              <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-neutral-200 dark:bg-neutral-800 rounded border border-neutral-300 dark:border-neutral-700">
                                {cmd.shortcut}
                              </kbd>
                            )}
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                                selected.enabled
                                  ? 'bg-emerald-500/10 text-emerald-400'
                                  : 'bg-neutral-800 text-neutral-500'
                              }`}
                            >
                              {selected.enabled ? 'Active' : 'Dormant'}
                            </span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-neutral-500 italic">No commands declared by this plugin.</div>
                    )}
                  </div>
                </div>

                {/* Architectural Note */}
                <div className="p-3.5 rounded-lg border border-sky-500/20 bg-sky-500/5 text-sky-600 dark:text-sky-400 text-xs flex items-start gap-2.5">
                  <Info size={16} className="shrink-0 mt-0.5" />
                  <div className="leading-relaxed">
                    <strong>Zero-Coupling Guarantee:</strong> Baremetal Core (<code>/src/toolkit/</code>) and Extended (<code>/src/toolkit-extended/</code>) 
                    have zero knowledge of plugins or loaders. Core's <code>PanelRegistry</code> simply accepts <code>source: "{selected.manifest.id}"</code> 
                    as an arbitrary string origin, treating third-party extensions with identical spatial priority, docking privileges, 
                    and performance as host panels.
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-[#1a1a1a]/50 text-xs select-none">
          <span className="text-neutral-500">
            Press <kbd className="px-1.5 py-0.5 font-mono bg-neutral-200 dark:bg-neutral-800 rounded text-[10px]">Esc</kbd> to dismiss.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer px-4 py-1.5 rounded-lg bg-neutral-200 dark:bg-neutral-800 hover:bg-neutral-300 dark:hover:bg-neutral-700 font-semibold transition-colors"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};

export default PluginManagerModal;
