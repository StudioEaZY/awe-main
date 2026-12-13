import React, { useState } from 'react';
import { Layout, Panel } from '../../../../toolkit';
import { Sun, Moon, Save, Trash2, RotateCcw, Plus, Sparkles, FolderSync, Info, MonitorCheck } from 'lucide-react';

interface LayoutBarProps {
  layouts: Layout[];
  activeLayoutId: string;
  onSelectLayout: (id: string) => void;
  onSaveLayout: (name: string) => void;
  onDeleteLayout: (id: string) => void;
  onResetLayouts: () => void;
  onCreateCustomPanel: (title: string) => void;
  onCreateTemplatePanel: (title: string, variant: 'core' | 'standard' | 'window', type: string, headerVariant: 'default' | 'unified' | 'custom') => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export default function LayoutBar({
  layouts,
  activeLayoutId,
  onSelectLayout,
  onSaveLayout,
  onDeleteLayout,
  onResetLayouts,
  onCreateCustomPanel,
  onCreateTemplatePanel,
  theme,
  onToggleTheme,
}: LayoutBarProps) {
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [layoutNameInput, setLayoutNameInput] = useState('');
  const [showPanelModal, setShowPanelModal] = useState(false);
  const [panelNameInput, setPanelNameInput] = useState('');
  const [panelTypeSelect, setPanelTypeSelect] = useState<'custom' | 'core' | 'standard' | 'window'>('standard');
  const [headerStyleSelect, setHeaderStyleSelect] = useState<'default' | 'unified' | 'custom'>('unified');
  const [isPopulatedSelect, setIsPopulatedSelect] = useState<boolean>(true);

  const activeLayout = layouts.find((l) => l.id === activeLayoutId);

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!layoutNameInput.trim()) return;

    onSaveLayout(layoutNameInput.trim());
    setLayoutNameInput('');
    setShowSaveModal(false);
  };

  const handlePanelSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = panelNameInput.trim() || 'Custom Panel';

    if (panelTypeSelect === 'custom') {
      onCreateCustomPanel(title);
    } else {
      const pType = isPopulatedSelect ? `template-${panelTypeSelect}` : 'custom';
      onCreateTemplatePanel(title, panelTypeSelect, pType, headerStyleSelect);
    }
    
    setPanelNameInput('');
    setShowPanelModal(false);
  };

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between p-3 gap-3 border-b shrink-0 select-none
      bg-neutral-50 dark:bg-[#1a1a1a] border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200"
    >
      {/* App Branding title */}
      <div className="flex items-center gap-2">
        <div className="p-1 px-1.5 rounded bg-sky-600 text-white font-mono font-bold text-xs">
          DSL
        </div>
        <div>
          <h1 className="font-sans font-bold text-sm tracking-tight text-neutral-900 dark:text-neutral-50 flex items-center gap-1.5 leading-none">
            Desktop UI Studio
          </h1>
          <p className="text-[10px] text-neutral-400 dark:text-[#666] font-medium leading-none mt-1">
            PC-Native Docking & Layout Engine Sandbox
          </p>
        </div>
      </div>

      {/* Main operational bar */}
      <div className="flex flex-wrap items-center gap-2 md:gap-3 text-xs">
        
        {/* Layout Preset Dropdown Selection */}
        <div className="flex items-center gap-1.5 bg-neutral-100 dark:bg-[#121212]/30 border border-neutral-200 dark:border-neutral-800 p-1 rounded">
          <FolderSync size={13} className="text-sky-500 m-0.5 shrink-0" />
          <select
            value={activeLayoutId}
            onChange={(e) => onSelectLayout(e.target.value)}
            className="bg-transparent font-semibold border-none text-xs outline-none text-neutral-800 dark:text-neutral-200 pr-1.5 cursor-pointer max-w-[130px] md:max-w-[200px]"
          >
            {layouts.map((layout) => (
              <option key={layout.id} value={layout.id} className="dark:bg-[#1c1c1c] font-sans">
                {layout.name} {layout.isSystem ? ' (Preset)' : ''}
              </option>
            ))}
          </select>

          {/* Quick operations */}
          <button
            onClick={() => setShowSaveModal(true)}
            title="Save Current Arrangement as Layout preset"
            className="p-1 rounded bg-sky-500 hover:bg-sky-600 text-white cursor-pointer"
          >
            <Save size={11} />
          </button>

          {activeLayout && !activeLayout.isSystem && (
            <button
              onClick={() => onDeleteLayout(activeLayoutId)}
              title="Delete Custom Layout"
              className="p-1 rounded bg-red-100 dark:bg-red-950/40 hover:bg-red-200 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 cursor-pointer"
            >
              <Trash2 size={11} />
            </button>
          )}

          <button
            onClick={onResetLayouts}
            title="Reset to Factory Presets"
            className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
          >
            <RotateCcw size={11} />
          </button>
        </div>

        {/* Panel creator trigger */}
        <button
          onClick={() => setShowPanelModal(true)}
          className="flex items-center gap-1 py-1.5 px-2.5 rounded font-semibold transition-all shadow-sm cursor-pointer
            bg-sky-600 hover:bg-sky-500 text-white"
        >
          <Plus size={13} />
          <span>New Panel</span>
        </button>

        <span className="text-neutral-300 dark:text-neutral-800 hidden md:inline">|</span>

        {/* Theme mode switcher */}
        <button
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Vision' : 'Switch to Dark vision'}
          className="p-1.5 py-1 rounded border transition-all cursor-pointer flex items-center justify-center gap-1 hover:bg-neutral-100 dark:hover:bg-neutral-800
            border-neutral-300 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300"
        >
          {theme === 'dark' ? (
            <>
              <Sun size={13} className="text-yellow-500" />
              <span className="text-[10px] hidden md:inline">Light</span>
            </>
          ) : (
            <>
              <Moon size={13} className="text-indigo-400" />
              <span className="text-[10px] hidden md:inline">Dark</span>
            </>
          )}
        </button>

        {/* Status Indicator */}
        <div className="flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[9px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
          <MonitorCheck size={10} />
          <span>Local Engine Active</span>
        </div>
      </div>

      {/* Save Layout Modal dialog overlay */}
      {showSaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowSaveModal(false)} className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
          <form
            onSubmit={handleSaveSubmit}
            className="relative w-full max-w-sm p-5 border shadow-2xl rounded-xl z-10 animate-in fade-in zoom-in duration-150
              bg-white dark:bg-[#181818] border-neutral-300 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200"
          >
            <div className="flex items-center gap-1.5 text-sky-500 mb-2">
              <Sparkles size={16} />
              <h2 className="font-sans font-bold text-sm tracking-tight uppercase">Save Layout Configuration</h2>
            </div>
            <p className="text-[11px] text-neutral-400 dark:text-[#777] mb-4">
              Type in a distinctive name. The docking positions, column sizing, floating coordinates, and custom notepad entries get preserved instantly.
            </p>

            <div className="space-y-3 mb-4">
              <label className="block text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500 tracking-wider">Layout Name</label>
              <input
                type="text"
                placeholder="e.g., Designer Setup, Triple Column Minimalist"
                value={layoutNameInput}
                onChange={(e) => setLayoutNameInput(e.target.value)}
                required
                className="w-full px-2.5 py-1.5 rounded border outline-none font-sans font-medium text-xs
                  bg-white dark:bg-[#121212] border-neutral-300 dark:border-neutral-800 text-neutral-950 dark:text-neutral-50 focus:border-sky-500"
              />
            </div>

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="px-3 py-1.5 rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900 cursor-pointer font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded shadow-sm cursor-pointer font-bold bg-sky-500 hover:bg-sky-600 text-white transition-colors"
              >
                Save Layout
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Custom Panel Modal dialog */}
      {showPanelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowPanelModal(false)} className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
          <form
            onSubmit={handlePanelSubmit}
            className="relative w-full max-w-sm p-5 border shadow-2xl rounded-xl z-10 animate-in fade-in zoom-in duration-150
              bg-white dark:bg-[#181818] border-neutral-300 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200"
          >
            <div className="flex items-center gap-1.5 text-sky-500 mb-2">
              <Plus size={16} />
              <h2 className="font-sans font-bold text-sm tracking-tight uppercase">Assemble Custom Blank Panel</h2>
            </div>
            <p className="text-[11px] text-neutral-400 dark:text-[#777] mb-4">
              Enter a custom title for your user-defined notebook sandbox panel.
            </p>

            <div className="space-y-3 mb-4">
              <label className="block text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500 tracking-wider">Panel Title / Tab</label>
              <input
                type="text"
                placeholder="e.g., Ideas Notepad, Code Sandbox, Draft board"
                value={panelNameInput}
                onChange={(e) => setPanelNameInput(e.target.value)}
                required
                className="w-full px-2.5 py-1.5 rounded border outline-none font-sans font-medium text-xs
                  bg-white dark:bg-[#121212] border-neutral-300 dark:border-neutral-800 text-neutral-950 dark:text-neutral-50 focus:border-sky-500"
              />
            </div>
            
            <div className="space-y-3 mb-4">
              <label className="block text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500 tracking-wider">Panel Architecture Variant</label>
              <select
                value={panelTypeSelect}
                onChange={(e) => setPanelTypeSelect(e.target.value as any)}
                className="w-full px-2.5 py-1.5 rounded border outline-none font-sans font-medium text-xs
                  bg-white dark:bg-[#121212] border-neutral-300 dark:border-neutral-800 text-neutral-950 dark:text-neutral-50 focus:border-sky-500"
              >
                <option value="custom">Generic Content</option>
                <option value="core">Core Editor Panel</option>
                <option value="standard">Standard Component Panel</option>
                <option value="window">Floating Window Envelope</option>
              </select>
            </div>

            {panelTypeSelect !== 'custom' && (
              <div className="space-y-3 mb-6">
                <label className="block text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500 tracking-wider">Header Variant</label>
                <select
                  value={headerStyleSelect}
                  onChange={(e) => setHeaderStyleSelect(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 rounded border outline-none font-sans font-medium text-xs
                    bg-white dark:bg-[#121212] border-neutral-300 dark:border-neutral-800 text-neutral-950 dark:text-neutral-50 focus:border-sky-500"
                >
                  <option value="default">Default Split (Upper Move / Lower Dock)</option>
                  <option value="unified">Unified Header / Legacy Mode</option>
                  <option value="custom">Custom Configuration</option>
                </select>
              </div>
            )}

            <div className="space-y-3 mb-6">
              <label className="block text-[10px] font-bold uppercase text-neutral-400 dark:text-neutral-500 tracking-wider">Content Payload</label>
              <select
                value={isPopulatedSelect ? 'populated' : 'empty'}
                onChange={(e) => setIsPopulatedSelect(e.target.value === 'populated')}
                className="w-full px-2.5 py-1.5 rounded border outline-none font-sans font-medium text-xs
                  bg-white dark:bg-[#121212] border-neutral-300 dark:border-neutral-800 text-neutral-950 dark:text-neutral-50 focus:border-sky-500"
              >
                <option value="populated">Populated Template Content</option>
                <option value="empty">Empty Canvas</option>
              </select>
            </div>

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowPanelModal(false)}
                className="px-3 py-1.5 rounded text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900 cursor-pointer font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded shadow-sm cursor-pointer font-bold bg-sky-500 hover:bg-sky-600 text-white transition-colors"
              >
                Create Panel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
