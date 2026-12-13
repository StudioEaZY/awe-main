import React, { useState, useMemo } from 'react';
import { CommandDef } from '../../../../toolkit/CommandRegistry';
import { Icon } from '../../iconRegistry';
import { Search, Sparkles } from 'lucide-react';

export interface StudioLookViewProps {
  commands: CommandDef[];
  selectedId: string | null;
  onSelectId: (id: string) => void;
  selectedCommand: CommandDef | null;
  onExecute: (cmd: CommandDef) => void;
  onCreatePalette?: (title: string, commands: CommandDef[]) => void;
  onLoadPresetTools: () => void;
  onLog?: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

/**
 * StudioLookView
 * Look 3: Studio Workstation View with search, category pills, live metadata inspector,
 * and multi-item staging to compose and spawn custom floating tool palettes.
 */
export const StudioLookView: React.FC<StudioLookViewProps> = ({
  commands,
  selectedId,
  onSelectId,
  selectedCommand,
  onExecute,
  onCreatePalette,
  onLoadPresetTools,
  onLog,
}) => {
  const [studioSearch, setStudioSearch] = useState('');
  const [studioCategory, setStudioCategory] = useState('All');
  const [stagedItems, setStagedItems] = useState<CommandDef[]>([]);
  const [stagedPaletteTitle, setStagedPaletteTitle] = useState('Custom Tool Palette');

  // Filtered items for Look 3 Studio
  const filteredStudioItems = useMemo(() => {
    return commands.filter((item: CommandDef) => {
      if (studioCategory !== 'All' && item.type !== studioCategory) {
        return false;
      }
      if (studioSearch) {
        const q = studioSearch.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          (item.information && item.information.toLowerCase().includes(q)) ||
          (item.plugin && item.plugin.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [commands, studioCategory, studioSearch]);

  const handleToggleStage = (cmd: CommandDef) => {
    setStagedItems((prev) => {
      if (prev.some((p: CommandDef) => p.id === cmd.id)) {
        return prev.filter((p: CommandDef) => p.id !== cmd.id);
      }
      return [...prev, cmd];
    });
  };

  const handleSpawnStagedPalette = () => {
    if (stagedItems.length === 0) return;
    onCreatePalette?.(stagedPaletteTitle, stagedItems);
    onLog?.(`Spawned custom palette "${stagedPaletteTitle}" with ${stagedItems.length} items.`, 'success');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#181818]">
      <div className="p-3 bg-[#1e1e1e] border-b border-neutral-800 flex items-center justify-between gap-3 shrink-0">
        <div className="relative flex-1">
          <Search size={13} className="absolute left-3 top-2.5 text-neutral-400" />
          <input
            type="text"
            value={studioSearch}
            onChange={(e) => setStudioSearch(e.target.value)}
            placeholder="Search catalog by tool, category, or origin..."
            className="w-full h-8 pl-9 pr-3 bg-[#121212] border border-neutral-700 rounded text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {['All', 'Tool', 'Command', 'Separator', 'Spacer'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setStudioCategory(cat)}
              className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                studioCategory === cat
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-[#252525] text-neutral-400 hover:text-neutral-200 border border-neutral-700'
              }`}
            >
              {cat}
            </button>
          ))}

          <button
            type="button"
            onClick={onLoadPresetTools}
            className="px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors bg-[#252525] hover:bg-[#303030] text-amber-300 border border-amber-600/40 flex items-center gap-1.5 ml-2"
            title="Explicitly load default preset tools into registry"
          >
            <Sparkles size={12} className="text-amber-400" />
            <span>Load Presets</span>
          </button>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-12 min-h-0">
        <div className="col-span-8 overflow-y-auto p-4 border-r border-neutral-800 bg-[#161616]">
          <div className="grid grid-cols-2 gap-2.5">
            {filteredStudioItems.map((item: CommandDef) => {
              const isStaged = stagedItems.some((s: CommandDef) => s.id === item.id);
              const isSelected = selectedId === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => onSelectId(item.id)}
                  className={`p-3 rounded-lg border transition-all cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'bg-amber-950/20 border-amber-500/60 ring-1 ring-amber-500/30'
                      : 'bg-[#202020] border-neutral-700/60 hover:border-neutral-600'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded bg-[#141414] border border-neutral-700 flex items-center justify-center text-amber-400 shrink-0">
                      <Icon name={item.icon || 'tool'} size={15} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-neutral-100 truncate">{item.name}</div>
                      <div className="text-[10px] text-neutral-400 truncate font-mono">
                        {item.shortcut || item.plugin || 'Core'} &bull; <span className="text-amber-400/80">{item.id}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleStage(item);
                    }}
                    className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors cursor-pointer shrink-0 ml-2 ${
                      isStaged
                        ? 'bg-amber-500 text-black shadow-xs'
                        : 'bg-[#2e2e2e] text-neutral-300 hover:bg-neutral-700 border border-neutral-600'
                    }`}
                  >
                    {isStaged ? 'Staged' : '+ Stage'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="col-span-4 p-4 overflow-y-auto bg-[#1a1a1a] flex flex-col justify-between">
          {selectedCommand ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded bg-[#121212] border border-neutral-700 flex items-center justify-center text-amber-400 shadow-inner">
                  <Icon name={selectedCommand.icon || 'tool'} size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-neutral-100">{selectedCommand.name}</h3>
                  <span className="text-[10px] px-1.5 py-0.5 bg-neutral-800 border border-neutral-700 rounded text-neutral-400 font-mono">
                    {selectedCommand.type}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-[#141414] border border-neutral-800 rounded text-xs text-neutral-300">
                {selectedCommand.information || 'Standard tool descriptor registered in workspace registry.'}
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-neutral-800 text-neutral-400">
                  <span>Identifier</span>
                  <span className="font-mono text-neutral-200 text-[11px] truncate max-w-[180px]">{selectedCommand.id}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-neutral-800 text-neutral-400">
                  <span>Origin</span>
                  <span className="text-neutral-200">{selectedCommand.plugin || 'Core Engine'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-neutral-800 text-neutral-400">
                  <span>Shortcut</span>
                  <span className="font-mono text-neutral-200">{selectedCommand.shortcut || 'None'}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onExecute(selectedCommand)}
                className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded text-xs shadow-md transition-colors cursor-pointer"
              >
                Execute Live Action
              </button>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-neutral-500 text-xs">
              Select a tool to inspect metadata
            </div>
          )}
        </div>
      </div>

      <div className="p-3 bg-[#141414] border-t border-neutral-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs text-neutral-400 font-medium">Staged Items: ({stagedItems.length})</span>
          <input
            type="text"
            value={stagedPaletteTitle}
            onChange={(e) => setStagedPaletteTitle(e.target.value)}
            className="h-7 px-2.5 bg-[#202020] border border-neutral-700 rounded text-xs text-neutral-200"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStagedItems([])}
            disabled={stagedItems.length === 0}
            className="h-7 px-3 bg-[#252525] hover:bg-neutral-800 disabled:opacity-40 text-neutral-300 border border-neutral-700 rounded text-xs cursor-pointer"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={handleSpawnStagedPalette}
            disabled={stagedItems.length === 0}
            className="h-7 px-4 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black font-bold rounded text-xs shadow-sm cursor-pointer"
          >
            Spawn Palette Window
          </button>
        </div>
      </div>
    </div>
  );
};
