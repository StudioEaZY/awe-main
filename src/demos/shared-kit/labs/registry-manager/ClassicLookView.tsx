import React, { useState, useEffect, useMemo, useRef } from 'react';
import { CommandDef, globalCommandRegistry } from '../../../../toolkit/CommandRegistry';
import { SeparatorType } from '../../../../toolkit/UniversalSeparator';
import { PanelBody } from '../../../../toolkit/PanelBody';
import { Panel } from '../../../../toolkit/types';
import { Icon } from '../../iconRegistry';
import { Sparkles } from 'lucide-react';

export interface ClassicLookViewProps {
  virtualPanel: Panel;
  commands: CommandDef[];
  selectedId: string | null;
  onSelectId: (id: string) => void;
  selectedCommand: CommandDef | null;
  shortcutPolicyName: 'standard' | 'scoped';
  uniqueOrigins: string[];
  getCommandsByShortcut?: (shortcut: string) => CommandDef[];
  onExecute: (cmd?: CommandDef) => void;
  onAssignShortcut: (shortcut: string) => void;
  onDeleteShortcut: () => void;
  onCreateNewPalette: () => void;
  onAddCommandToPalette: () => void;
  onInsertSeparator: (type: SeparatorType) => void;
  onLoadPresetTools: () => void;
  onLog?: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

/**
 * ClassicLookView
 * Look 1: Classic Data Table view with sortable columns, Name/Shortcut/Origin/Type filters,
 * keybinding management, scope restrictions, and live action execution.
 */
export const ClassicLookView: React.FC<ClassicLookViewProps> = ({
  virtualPanel,
  commands,
  selectedId,
  onSelectId,
  selectedCommand,
  shortcutPolicyName,
  uniqueOrigins,
  getCommandsByShortcut = (shortcut: string) => globalCommandRegistry.getCommandsByShortcut(shortcut),
  onExecute,
  onAssignShortcut,
  onDeleteShortcut,
  onCreateNewPalette,
  onAddCommandToPalette,
  onInsertSeparator,
  onLoadPresetTools,
}) => {
  const [nameFilter, setNameFilter] = useState('');
  const [shortcutFilter, setShortcutFilter] = useState('');
  const [originFilter, setOriginFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [editPalettes, setEditPalettes] = useState(false);
  const [optionsMode, setOptionsMode] = useState(false);
  const [restrictTo, setRestrictTo] = useState('Tool Overwrite');
  const [shortcutInput, setShortcutInput] = useState('');
  const [sortField, setSortField] = useState<'name' | 'shortcut' | 'origin' | 'type'>('name');
  const [sortAsc, setSortAsc] = useState(true);

  const nameInputRef = useRef<HTMLInputElement>(null);

  // Sync shortcut input when selection changes
  useEffect(() => {
    if (selectedCommand) {
      setShortcutInput(selectedCommand.shortcut || '');
    } else {
      setShortcutInput('');
    }
  }, [selectedCommand]);

  // Filtered and sorted commands list for Look 1 (Classic)
  const filteredClassicCommands = useMemo(() => {
    return commands
      .filter((c: CommandDef) => {
        if (
          nameFilter &&
          !c.name.toLowerCase().includes(nameFilter.toLowerCase()) &&
          !c.information?.toLowerCase().includes(nameFilter.toLowerCase())
        ) {
          return false;
        }
        if (
          shortcutFilter &&
          (!c.shortcut || !c.shortcut.toLowerCase().includes(shortcutFilter.toLowerCase()))
        ) {
          return false;
        }
        const origin = c.plugin || 'Core';
        if (originFilter !== 'All' && origin !== originFilter) {
          return false;
        }
        if (typeFilter !== 'All' && c.type !== typeFilter) {
          return false;
        }
        return true;
      })
      .sort((a: CommandDef, b: CommandDef) => {
        let valA = '';
        let valB = '';
        if (sortField === 'origin') {
          valA = (a.plugin || 'Core').toLowerCase();
          valB = (b.plugin || 'Core').toLowerCase();
        } else {
          valA = (a[sortField] || '').toLowerCase();
          valB = (b[sortField] || '').toLowerCase();
        }
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      });
  }, [commands, nameFilter, shortcutFilter, originFilter, typeFilter, sortField, sortAsc]);

  // Auto-select first result in classic view if none selected
  useEffect(() => {
    if (
      filteredClassicCommands.length > 0 &&
      (!selectedId || !filteredClassicCommands.find((c: CommandDef) => c.id === selectedId))
    ) {
      onSelectId(filteredClassicCommands[0].id);
    }
  }, [filteredClassicCommands, selectedId, onSelectId]);

  const handleSort = (field: 'name' | 'shortcut' | 'origin' | 'type') => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="px-3 py-1.5 bg-[#1e1e1e] border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
        <div className="flex items-center gap-3">
          <span className="hover:text-white cursor-pointer px-1 py-0.5 rounded hover:bg-neutral-800">File</span>
          <label className="flex items-center gap-1.5 cursor-pointer text-neutral-400 hover:text-neutral-200">
            <input
              type="checkbox"
              checked={editPalettes}
              onChange={(e) => setEditPalettes(e.target.checked)}
              className="accent-sky-500 rounded-xs"
            />
            <span>Edit Palettes</span>
          </label>
          <button
            type="button"
            onClick={onCreateNewPalette}
            className="px-2 py-0.5 bg-[#2c2c2c] hover:bg-[#383838] text-neutral-200 border border-neutral-700 rounded transition-colors font-medium cursor-pointer"
          >
            New Palette
          </button>
          <button
            type="button"
            onClick={onLoadPresetTools}
            className="px-2 py-0.5 bg-[#2c2c2c] hover:bg-[#383838] text-amber-300 hover:text-amber-200 border border-amber-600/40 rounded transition-colors font-medium cursor-pointer flex items-center gap-1"
            title="Explicitly load default preset tools into registry"
          >
            <Sparkles size={11} className="text-amber-400" />
            <span>Load Default Preset Tools</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-neutral-300">
          <button
            type="button"
            onClick={() => onInsertSeparator('icon')}
            className="px-2.5 py-1 bg-[#262626] hover:bg-[#333] border border-neutral-700 rounded text-[11px] flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            title="Insert 1px icon divider line"
          >
            <div className="w-1.5 h-3 flex items-center justify-center">
              <div className="w-[1.5px] h-3 bg-neutral-300 rounded-full" />
            </div>
            <span>Icon Separator</span>
          </button>

          <button
            type="button"
            onClick={() => onInsertSeparator('group')}
            className="px-2.5 py-1 bg-[#262626] hover:bg-[#333] border border-neutral-700 rounded text-[11px] flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            title="Insert 2px thicker group division barrier"
          >
            <div className="w-2.5 h-3 flex items-center justify-center gap-0.5">
              <div className="w-[1.5px] h-3 bg-sky-400 rounded-full" />
              <div className="w-[1.5px] h-3 bg-sky-400 rounded-full" />
            </div>
            <span>Group Separator</span>
          </button>

          <button
            type="button"
            onClick={() => onInsertSeparator('fill')}
            className="px-2.5 py-1 bg-[#262626] hover:bg-[#333] border border-neutral-700 rounded text-[11px] flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            title="Insert expanding flex spring pushing tools to edge"
          >
            <div className="w-3.5 h-3 flex items-center justify-center">
              <div className="w-full border-b border-dashed border-amber-400" />
            </div>
            <span>Fill Space</span>
          </button>
        </div>
      </div>

      <div className="p-2.5 bg-[#191919] border-b border-neutral-800 flex flex-wrap items-center gap-3 shrink-0">
        <div className="relative flex-1 min-w-[180px]">
          <input
            ref={nameInputRef}
            type="text"
            value={nameFilter}
            onChange={(e) => setNameFilter(e.target.value)}
            placeholder="Name Filter"
            className="w-full bg-[#121212] border border-neutral-700 rounded px-2 py-1 pl-7 text-[11px] text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-sky-500"
          />
          <Icon name="search" size={11} className="absolute left-2 top-2 text-neutral-500" />
          {nameFilter && (
            <button
              onClick={() => setNameFilter('')}
              className="absolute right-2 top-1.5 text-neutral-400 hover:text-white cursor-pointer"
            >
              <Icon name="close" size={10} />
            </button>
          )}
        </div>

        <div className="relative w-44">
          <input
            type="text"
            value={shortcutFilter}
            onChange={(e) => setShortcutFilter(e.target.value)}
            placeholder="Shortcut Filter"
            className="w-full bg-[#121212] border border-neutral-700 rounded px-2 py-1 pl-7 text-[11px] text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-sky-500 font-mono"
          />
          <Icon name="terminal" size={11} className="absolute left-2 top-2 text-neutral-500" />
          {shortcutFilter && (
            <button
              onClick={() => setShortcutFilter('')}
              className="absolute right-2 top-1.5 text-neutral-400 hover:text-white cursor-pointer"
            >
              <Icon name="close" size={10} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="text-neutral-400 font-medium">Origin:</span>
          <select
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value)}
            className="bg-[#141414] border border-neutral-700 rounded px-2 py-1 text-[11px] text-neutral-300 focus:outline-none focus:border-sky-500 cursor-pointer"
          >
            {uniqueOrigins.map((orig) => (
              <option key={orig} value={orig}>
                {orig}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="text-neutral-400 font-medium">Type:</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-[#141414] border border-neutral-700 rounded px-2 py-1 text-[11px] text-neutral-300 focus:outline-none focus:border-sky-500 cursor-pointer"
          >
            <option value="All">All Types</option>
            <option value="Command">Command</option>
            <option value="Tool">Tool</option>
            <option value="Separator">Separator</option>
            <option value="Spacer">Spacer</option>
            <option value="Object">Object</option>
            <option value="Tag">Tag</option>
            <option value="Script">Script</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-[36px_190px_1fr_110px_120px_90px] px-3 py-1.5 bg-[#222] border-b border-neutral-700 text-[11px] font-semibold text-neutral-400 select-none shrink-0">
        <div className="text-center">#</div>
        <div onClick={() => handleSort('name')} className="cursor-pointer hover:text-white flex items-center gap-1">
          <span>Name</span>
          {sortField === 'name' && <span>{sortAsc ? '▲' : '▼'}</span>}
        </div>
        <div>Information</div>
        <div onClick={() => handleSort('shortcut')} className="cursor-pointer hover:text-white flex items-center gap-1">
          <span>Shortcut</span>
          {sortField === 'shortcut' && <span>{sortAsc ? '▲' : '▼'}</span>}
        </div>
        <div onClick={() => handleSort('origin')} className="cursor-pointer hover:text-white flex items-center gap-1">
          <span>Origin</span>
          {sortField === 'origin' && <span>{sortAsc ? '▲' : '▼'}</span>}
        </div>
        <div onClick={() => handleSort('type')} className="cursor-pointer hover:text-white flex items-center gap-1">
          <span>Type</span>
          {sortField === 'type' && <span>{sortAsc ? '▲' : '▼'}</span>}
        </div>
      </div>

      <PanelBody panel={virtualPanel} className="flex-1 min-h-0 bg-[#151515] overflow-y-auto">
        {filteredClassicCommands.length === 0 ? (
          <div className="p-8 text-center text-neutral-500 text-xs">No matching commands found. Clear search filter.</div>
        ) : (
          filteredClassicCommands.map((cmd: CommandDef, idx: number) => {
            const isSelected = cmd.id === selectedId;
            const isEven = idx % 2 === 0;

            return (
              <div
                key={cmd.id}
                onClick={() => onSelectId(cmd.id)}
                onDoubleClick={() => onExecute(cmd)}
                className={`grid grid-cols-[36px_190px_1fr_110px_120px_90px] px-3 py-1 items-center border-b border-neutral-800/40 text-[11px] cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#22487a] text-white font-medium'
                    : isEven
                    ? 'bg-[#181818] text-neutral-300 hover:bg-neutral-800'
                    : 'bg-[#1d1d1d] text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                <div className="flex items-center justify-center text-neutral-400">
                  {cmd.separatorType === 'icon' ? (
                    <div className="w-3 h-3 flex items-center justify-center" title="Icon Separator">
                      <div className="w-[1.5px] h-3 bg-neutral-300 rounded-full" />
                    </div>
                  ) : cmd.separatorType === 'group' ? (
                    <div className="w-3 h-3 flex items-center justify-center gap-0.5" title="Group Separator">
                      <div className="w-[1.5px] h-3 bg-sky-400 rounded-full" />
                      <div className="w-[1.5px] h-3 bg-sky-400 rounded-full" />
                    </div>
                  ) : cmd.separatorType === 'fill' ? (
                    <div className="w-3 h-3 flex items-center justify-center" title="Fill Space">
                      <div className="w-3 border-b border-dashed border-amber-400" />
                    </div>
                  ) : (
                    <Icon name={cmd.icon || 'tool'} size={12} />
                  )}
                </div>
                <div className="truncate font-medium">{cmd.name}</div>
                <div className="truncate text-neutral-400 opacity-90 pr-2">{cmd.information || '—'}</div>
                <div className="font-mono text-[10px] text-neutral-300 truncate">
                  {cmd.shortcut ? (
                    (() => {
                      const sharing = getCommandsByShortcut(cmd.shortcut);
                      if (sharing.length > 1) {
                        return (
                          <div
                            className="flex items-center gap-1.5"
                            title={`Shortcut "${cmd.shortcut}" is bound to ${sharing.length} commands:\n${sharing
                              .map((c) => `• ${c.name} (${c.restrictTo || 'global'})`)
                              .join('\n')}\n${
                              shortcutPolicyName === 'scoped'
                                ? `Consecutive keypress or Shift+${cmd.shortcut} cycles between tools.`
                                : 'Collision: Only one command receives key under Standard 1:1 policy.'
                            }`}
                          >
                            <span className="text-neutral-200">{cmd.shortcut}</span>
                            <span
                              className={`px-1 py-0.2 rounded text-[9px] font-medium border ${
                                shortcutPolicyName === 'scoped'
                                  ? 'bg-amber-950/70 text-amber-300 border-amber-700/60'
                                  : 'bg-red-950/70 text-red-300 border-red-700/60'
                              }`}
                            >
                              {shortcutPolicyName === 'scoped' ? `Shared (${sharing.length})` : 'Conflict'}
                            </span>
                          </div>
                        );
                      }
                      return cmd.shortcut;
                    })()
                  ) : (
                    ''
                  )}
                </div>
                <div className="truncate text-neutral-400 text-[10px]">{cmd.plugin || 'Core'}</div>
                <div className="text-[10px] text-neutral-400 font-mono">{cmd.type || 'Command'}</div>
              </div>
            );
          })
        )}
      </PanelBody>

      <div className="p-2.5 bg-[#1f1f1f] border-t border-neutral-700/80 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex-1 min-w-[200px]">
          {selectedCommand ? (
            <div className="space-y-0.5">
              <div className="font-semibold text-neutral-100 text-xs flex items-center gap-2">
                <Icon name={selectedCommand.icon || 'tool'} size={13} className="text-sky-400" />
                <span>{selectedCommand.name}</span>
                <span className="text-[9px] px-1.5 py-0.2 bg-neutral-800 border border-neutral-700 rounded text-neutral-400">
                  {selectedCommand.type}
                </span>
                {selectedCommand.restrictTo && (
                  <span className="text-[9px] px-1.5 py-0.2 bg-neutral-800 border border-neutral-700 rounded text-sky-400/90 font-mono">
                    Scope: {selectedCommand.restrictTo}
                  </span>
                )}
              </div>
              <div className="text-[10px] text-neutral-400 truncate max-w-[420px]">
                {selectedCommand.information || 'No description available.'}
              </div>
              {selectedCommand.shortcut && (
                <div className="text-[10px] text-neutral-400 mt-0.5 flex items-center gap-1.5">
                  <span className="text-neutral-500">Keybinding:</span>
                  <span className="font-mono text-neutral-200 bg-neutral-800 px-1 rounded border border-neutral-700 text-[10px]">
                    {selectedCommand.shortcut}
                  </span>
                  {getCommandsByShortcut(selectedCommand.shortcut).length > 1 ? (
                    shortcutPolicyName === 'scoped' ? (
                      <span className="text-amber-400/90 font-medium">
                        (Shared by {getCommandsByShortcut(selectedCommand.shortcut).length} tools &bull; cycles on repeated press or Shift+{selectedCommand.shortcut})
                      </span>
                    ) : (
                      <span className="text-red-400/90 font-medium">
                        (Collision: {getCommandsByShortcut(selectedCommand.shortcut).length} commands claim key in Standard 1:1 mode)
                      </span>
                    )
                  ) : (
                    <span className="text-neutral-500">
                      ({shortcutPolicyName === 'scoped' ? 'Unique in scope' : '1:1 direct mapping'})
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <span className="text-neutral-500 text-[11px]">Select a command to inspect</span>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="text-neutral-400">Shortcut:</span>
            <input
              type="text"
              value={shortcutInput}
              onChange={(e) => setShortcutInput(e.target.value)}
              placeholder="Press key..."
              className="w-20 bg-[#121212] border border-neutral-700 rounded px-2 py-0.5 text-[11px] text-center font-mono text-neutral-200 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex items-center gap-1">
            <span className="text-neutral-400">Restrict to:</span>
            <select
              value={restrictTo}
              onChange={(e) => setRestrictTo(e.target.value)}
              className="bg-[#141414] border border-neutral-700 rounded px-1.5 py-0.5 text-[10px] text-neutral-300 cursor-pointer"
            >
              <option value="Tool Overwrite">Tool Overwrite</option>
              <option value="Global">Global</option>
              <option value="Viewport">Viewport</option>
              <option value="Timeline">Timeline</option>
            </select>
          </div>

          <label className="flex items-center gap-1 text-[10px] text-neutral-400 cursor-pointer">
            <input
              type="checkbox"
              checked={optionsMode}
              onChange={(e) => setOptionsMode(e.target.checked)}
              className="accent-sky-500"
            />
            <span>Options Mode</span>
          </label>

          <span className="text-[10px] text-neutral-500 font-mono truncate max-w-[140px]" title={selectedCommand?.id}>
            ID: {selectedCommand?.id || 'awe.command'}
          </span>

          <div className="flex items-center gap-1.5 pl-2 border-l border-neutral-700">
            <button
              type="button"
              onClick={() => onAssignShortcut(shortcutInput)}
              disabled={!selectedCommand}
              className="px-2.5 py-1 bg-[#2e2e2e] hover:bg-neutral-700 disabled:opacity-40 text-neutral-200 border border-neutral-600 rounded text-[11px] font-medium transition-colors cursor-pointer"
            >
              Assign
            </button>
            <button
              type="button"
              onClick={onAddCommandToPalette}
              disabled={!selectedCommand}
              className="px-2.5 py-1 bg-[#2e2e2e] hover:bg-neutral-700 disabled:opacity-40 text-neutral-200 border border-neutral-600 rounded text-[11px] font-medium transition-colors cursor-pointer"
            >
              Add
            </button>
            <button
              type="button"
              onClick={onDeleteShortcut}
              disabled={!selectedCommand || !selectedCommand.shortcut}
              className="px-2 py-1 bg-[#2e2e2e] hover:bg-red-950/50 hover:text-red-300 disabled:opacity-40 text-neutral-300 border border-neutral-600 rounded text-[11px] transition-colors cursor-pointer"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => selectedCommand && onExecute(selectedCommand)}
              disabled={!selectedCommand}
              className="px-3 py-1 bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-semibold rounded text-[11px] shadow-xs transition-colors cursor-pointer ml-1"
            >
              Execute
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
