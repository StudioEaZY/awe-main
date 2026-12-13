import React, { useState, useMemo, useRef } from 'react';
import { CommandDef } from '../../../../toolkit/CommandRegistry';
import { PanelDefinition } from '../../../../toolkit/PanelRegistry';
import { PanelBody } from '../../../../toolkit/PanelBody';
import { Panel } from '../../../../toolkit/types';
import { Icon } from '../../iconRegistry';
import { Search, X, Sparkles } from 'lucide-react';
import { ToolbarActionItemDef } from './types';
import { getDefaultToolbarActions } from './defaultToolbarActions';

export interface GridCustomizeLookViewProps {
  virtualPanel: Panel;
  commands: CommandDef[];
  panelDefs: PanelDefinition[];
  panelActiveStates: Record<string, boolean>;
  uniqueSections: string[];
  initialTab?: 'tools' | 'toolbar' | 'panels';
  customToolbarActions?: ToolbarActionItemDef[];
  onExecute: (cmd: CommandDef) => void;
  onResetToolbar?: () => void;
  onLoadPresetTools: () => void;
  onTogglePanelActive: (panelType: string) => void;
  onClose?: () => void;
  onLog?: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

/**
 * GridCustomizeLookView
 * Look 2: Desktop Customize view with 3 sub-tabs:
 * - Tools: Grouped category grid with customizable column count (1 to 6).
 * - Toolbar: Draggable action items with live rendered controls.
 * - Panels: Live panel definition catalog with toggle switches.
 */
export const GridCustomizeLookView: React.FC<GridCustomizeLookViewProps> = ({
  virtualPanel,
  commands,
  panelDefs,
  panelActiveStates,
  uniqueSections,
  initialTab = 'toolbar',
  customToolbarActions,
  onExecute,
  onResetToolbar,
  onLoadPresetTools,
  onTogglePanelActive,
  onClose,
  onLog,
}) => {
  const [gridTab, setGridTab] = useState<'tools' | 'toolbar' | 'panels'>(initialTab);
  const [gridSearch, setGridSearch] = useState('');
  const [gridCategory, setGridCategory] = useState('All Tools');
  const [gridColumns, setGridColumns] = useState<number>(3);
  const [showFillContext, setShowFillContext] = useState<boolean>(true);
  const [toolbarDisplayMode, setToolbarDisplayMode] = useState<'Icon only' | 'Text only' | 'Icon and text'>('Icon only');

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Toolbar Action Items (Uses injected custom items or generic default toolbar items)
  const toolbarActionItems = useMemo(() => {
    const rawItems = customToolbarActions && customToolbarActions.length > 0
      ? customToolbarActions
      : getDefaultToolbarActions();

    if (!gridSearch) return rawItems;
    const q = gridSearch.toLowerCase();
    return rawItems.filter((item) => item.title.toLowerCase().includes(q) || item.category.toLowerCase().includes(q));
  }, [customToolbarActions, gridSearch]);

  // Filtered items for Look 2 Grid (Tools tab)
  const filteredGridTools = useMemo(() => {
    return commands.filter((c: CommandDef) => {
      if (gridCategory !== 'All Tools' && c.section !== gridCategory) {
        return false;
      }
      if (gridSearch) {
        const q = gridSearch.toLowerCase();
        return c.name.toLowerCase().includes(q) || (c.information && c.information.toLowerCase().includes(q));
      }
      return true;
    });
  }, [commands, gridCategory, gridSearch]);

  const groupedGridTools = useMemo(() => {
    const groups: Record<string, CommandDef[]> = {};
    filteredGridTools.forEach((item: CommandDef) => {
      const sec = item.section || item.plugin || 'General';
      if (!groups[sec]) groups[sec] = [];
      groups[sec].push(item);
    });
    return Object.entries(groups);
  }, [filteredGridTools]);

  return (
    <div className="flex flex-1 min-h-0 bg-[#1e1e1e]">
      <div className="w-36 bg-[#181818] border-r border-neutral-800 flex flex-col p-3 gap-2 shrink-0">
        <div className="flex items-center justify-start px-2 py-2 mb-1">
          <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-white shadow-md">
            <Sparkles size={16} className="text-white fill-white" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setGridTab('tools')}
          className={`w-full px-3 py-2 text-left rounded text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
            gridTab === 'tools'
              ? 'bg-[#0078d4] text-white shadow-xs'
              : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
          }`}
        >
          <span>Tools</span>
        </button>

        <button
          type="button"
          onClick={() => setGridTab('toolbar')}
          className={`w-full px-3 py-2 text-left rounded text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
            gridTab === 'toolbar'
              ? 'bg-[#0078d4] text-white shadow-xs'
              : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
          }`}
        >
          <span>Toolbar</span>
        </button>

        <button
          type="button"
          onClick={() => setGridTab('panels')}
          className={`w-full px-3 py-2 text-left rounded text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
            gridTab === 'panels'
              ? 'bg-[#0078d4] text-white shadow-xs'
              : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
          }`}
        >
          <span>Panels</span>
        </button>
      </div>

      <div className="flex-1 flex flex-col min-h-0 bg-[#1c1c1c]">
        <div className="px-4 py-2.5 bg-[#222222] border-b border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-neutral-300 font-medium truncate">
            {gridTab === 'toolbar'
              ? 'Drag your favorite items into the toolbar...'
              : gridTab === 'tools'
              ? 'Select or drag tools to customize your active tool set...'
              : 'Toggle panels to manage your active workspace layout...'}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative w-48">
              <Search size={12} className="absolute left-2.5 top-2 text-neutral-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={gridSearch}
                onChange={(e) => setGridSearch(e.target.value)}
                placeholder="Search"
                className="w-full h-7 pl-7 pr-3 text-xs bg-[#141414] border border-neutral-700 rounded text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-sky-500"
              />
              {gridSearch && (
                <button
                  type="button"
                  onClick={() => setGridSearch('')}
                  className="absolute right-2 top-1.5 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setGridSearch('');
                onResetToolbar?.();
                onLog?.(gridTab === 'toolbar' ? 'Reset Toolbar configuration.' : 'Reset view filters.', 'info');
              }}
              className="h-7 px-3 text-xs bg-[#2e2e2e] hover:bg-[#3a3a3a] border border-neutral-700 text-neutral-200 rounded font-medium transition-colors cursor-pointer"
            >
              {gridTab === 'toolbar' ? 'Reset Toolbar' : 'Reset'}
            </button>

            <button
              type="button"
              onClick={onLoadPresetTools}
              className="h-7 px-3 text-xs bg-[#2e2e2e] hover:bg-[#3a3a3a] border border-amber-600/40 text-amber-300 hover:text-amber-200 rounded font-medium transition-colors cursor-pointer flex items-center gap-1.5"
              title="Explicitly load default preset tools into registry"
            >
              <Sparkles size={12} className="text-amber-400" />
              <span>Load Default Preset Tools</span>
            </button>

            {gridTab === 'toolbar' && (
              <select
                value={toolbarDisplayMode}
                onChange={(e) => setToolbarDisplayMode(e.target.value as any)}
                className="h-7 px-2.5 bg-[#2e2e2e] border border-neutral-700 rounded text-xs text-neutral-200 font-medium cursor-pointer focus:outline-none"
              >
                <option value="Icon only">Icon only</option>
                <option value="Text only">Text only</option>
                <option value="Icon and text">Icon and text</option>
              </select>
            )}
          </div>
        </div>

        {gridTab === 'tools' && (
          <div className="px-4 py-1.5 bg-[#1a1a1a] border-b border-neutral-800 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-neutral-400">Category:</span>
              <select
                value={gridCategory}
                onChange={(e) => setGridCategory(e.target.value)}
                className="h-6 px-2 bg-[#222] border border-neutral-700 rounded text-neutral-200 cursor-pointer text-xs"
              >
                {uniqueSections.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>

              <label className="flex items-center gap-2 text-xs text-neutral-400 cursor-pointer ml-3">
                <span>Show fill context</span>
                <input
                  type="checkbox"
                  checked={showFillContext}
                  onChange={(e) => setShowFillContext(e.target.checked)}
                  className="accent-sky-500"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 text-neutral-400">
              <span>Columns:</span>
              <select
                value={gridColumns}
                onChange={(e) => setGridColumns(Number(e.target.value))}
                className="h-6 px-2 bg-[#222] border border-neutral-700 rounded text-neutral-200 cursor-pointer text-xs"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <PanelBody panel={virtualPanel} className="flex-1 min-h-0 overflow-y-auto p-4 bg-[#181818]">
          {gridTab === 'toolbar' && (
            <div className="space-y-1">
              {toolbarActionItems.length === 0 ? (
                <div className="p-8 text-center text-neutral-500">No toolbar items match the search query.</div>
              ) : (
                toolbarActionItems.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', item.id);
                      onLog?.(`Dragging "${item.title}" into active toolbar...`, 'info');
                    }}
                    className="flex items-center justify-between px-3 py-2 bg-[#1e1e1e] hover:bg-[#252525] border border-neutral-800/70 rounded transition-colors cursor-grab active:cursor-grabbing"
                  >
                    <div className="font-medium text-xs text-neutral-200">{item.title}</div>
                    <div className="pointer-events-auto">{item.renderControls()}</div>
                  </div>
                ))
              )}
            </div>
          )}

          {gridTab === 'tools' && (
            <div className="space-y-6">
              {groupedGridTools.length === 0 ? (
                <div className="p-8 text-center text-neutral-500">No tools found matching the filter.</div>
              ) : (
                groupedGridTools.map(([sec, items]) => (
                  <div key={sec} className="space-y-2">
                    <div className="text-xs font-bold text-neutral-400 tracking-wide uppercase flex items-center justify-between">
                      <span>{sec}</span>
                      <span className="text-[10px] font-mono text-neutral-500">{items.length}</span>
                    </div>
                    <div
                      className="grid gap-2"
                      style={{ gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` }}
                    >
                      {items.map((cmd: CommandDef) => (
                        <div
                          key={cmd.id}
                          onClick={() => onExecute(cmd)}
                          className="p-2 bg-[#222222] hover:bg-[#2c2c2c] border border-neutral-700/60 rounded flex items-center gap-2.5 cursor-pointer transition-all hover:border-neutral-500"
                        >
                          <div className="w-7 h-7 rounded bg-[#161616] border border-neutral-700 flex items-center justify-center text-sky-400 shrink-0">
                            <Icon name={cmd.icon || 'tool'} size={14} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-xs text-neutral-200 truncate">{cmd.name}</div>
                            <div className="text-[10px] text-neutral-400 truncate">
                              {cmd.shortcut ? `Shortcut: ${cmd.shortcut}` : cmd.type}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {gridTab === 'panels' && (
            <div className="space-y-2">
              {panelDefs.map((pDef) => {
                const isActive = panelActiveStates[pDef.type] ?? true;
                return (
                  <div
                    key={pDef.type}
                    className="flex items-center justify-between p-3 bg-[#1e1e1e] hover:bg-[#242424] border border-neutral-800 rounded transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded bg-[#151515] border border-neutral-700 flex items-center justify-center text-sky-400 shrink-0">
                        <Icon name={pDef.icon || 'window'} size={16} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-xs text-neutral-200">
                          <span>{pDef.title}</span>
                          <span className="text-[9px] px-1.5 py-0.2 bg-neutral-800 border border-neutral-700 rounded text-neutral-400 font-mono">
                            {pDef.category || 'standard'}
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-400">{pDef.description}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onTogglePanelActive(pDef.type)}
                        className={`w-10 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                          isActive ? 'bg-sky-600 justify-end' : 'bg-neutral-700 justify-start'
                        }`}
                      >
                        <div className="w-4 h-4 rounded-full bg-white shadow-xs" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </PanelBody>
      </div>
    </div>
  );
};

