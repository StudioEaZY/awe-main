import React, { useState } from 'react';
import { Plus, X, LayoutTemplate, SquareDashed, Layers, CheckCircle2, Sparkles, SlidersHorizontal } from 'lucide-react';
import { globalPanelRegistry } from '../../../../toolkit/PanelRegistry';

export interface PayloadOption {
  id: string;
  title: string;
  description: string;
  icon?: React.ReactNode;
  registryType: string;
}

export interface PanelOption {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  registryType: string;
  variant: 'core' | 'standard' | 'window';
  headerVariant: 'default' | 'unified' | 'custom';
  state?: any;
  /** When true, consumer spawns panel directly from its `definePanel()` blueprint without manual overrides. */
  useBlueprint?: boolean;
}

const DEFAULT_PAYLOAD_OPTIONS: PayloadOption[] = [
  { id: 'starter', title: 'Starter Panel', description: 'Generic unbranded panel container', icon: <Layers size={16} />, registryType: 'starter' },
  { id: 'empty', title: 'Blank Box', description: 'A blank drop target', icon: <SquareDashed size={16} />, registryType: 'template-core' },
];

const VARIANT_OPTIONS = [
  { id: 'core', title: 'Core', desc: 'No padding, max flex' },
  { id: 'standard', title: 'Standard', desc: 'Padded, scrollable' },
  { id: 'window', title: 'Window', desc: 'Floating specialized' },
];

const HEADER_OPTIONS = [
  { id: 'default', title: 'Default', desc: 'Standard Titlebar' },
  { id: 'unified', title: 'Unified', desc: 'Mac-like floating' },
  { id: 'custom', title: 'Custom', desc: 'Hidden / Tool-drawn' },
];

export interface PanelCreatorModalProps {
  onClose: () => void;
  onCreatePanels: (panels: PanelOption[]) => void;
  payloadOptions?: PayloadOption[];
}

export default function PanelCreatorModal({ onClose, onCreatePanels, payloadOptions }: PanelCreatorModalProps) {
  const [smartMode, setSmartMode] = useState<boolean>(true);
  const [selectedVariants, setSelectedVariants] = useState<Set<'core' | 'standard' | 'window'>>(new Set(['standard']));
  const [selectedHeader, setSelectedHeader] = useState<'default' | 'unified' | 'custom'>('default');
  const [selectedPayloads, setSelectedPayloads] = useState<Set<string>>(new Set());
  const [standardOrientation, setStandardOrientation] = useState<'row' | 'col'>('row');

  const availablePayloads = React.useMemo(() => {
    const base = payloadOptions && payloadOptions.length > 0 ? payloadOptions : DEFAULT_PAYLOAD_OPTIONS;
    const existingTypes = new Set<string>(base.map((b: PayloadOption) => b.registryType));

    const extra: PayloadOption[] = [];
    globalPanelRegistry.getAllDefinitions().forEach((def) => {
      if (def.category === 'app-frame' || def.category === 'window') return;
      if (existingTypes.has(def.type)) return;

      extra.push({
        id: def.type,
        title: def.title || def.type,
        description: def.description || (def.metadata?.pluginName ? `From ${def.metadata.pluginName}` : `Source: ${def.source}`),
        icon: <Layers size={16} />,
        registryType: def.type,
      });
    });

    return [...base, ...extra];
  }, [payloadOptions]);

  const toggleVariant = (id: 'core' | 'standard' | 'window') => {
    const next = new Set(selectedVariants);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedVariants(next);
  };

  const togglePayload = (id: string) => {
    const next = new Set(selectedPayloads);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedPayloads(next);
  };

  const handleCreate = () => {
    if (selectedPayloads.size === 0) return;

    if (smartMode) {
      const smartOptions: PanelOption[] = availablePayloads
        .filter((p) => selectedPayloads.has(p.id))
        .map((p, idx) => {
          const def = globalPanelRegistry.getDefinition(p.registryType);
          const bpVariant = ((def?.variant ?? def?.category ?? 'standard') === 'window'
            ? 'window'
            : (def?.variant ?? def?.category) === 'core'
              ? 'core'
              : 'standard') as 'core' | 'standard' | 'window';
          const bpHeader = (def?.headerVariant === 'unified' || def?.headerVariant === 'custom'
            ? def.headerVariant
            : 'default') as 'default' | 'unified' | 'custom';
          return {
            id: `${p.id}-smart-${Date.now()}-${idx}`,
            title: def?.title || p.title,
            description: p.description,
            icon: p.icon,
            registryType: p.registryType,
            variant: bpVariant,
            headerVariant: bpHeader,
            state: def?.defaultState,
            useBlueprint: true,
          };
        });
      onCreatePanels(smartOptions);
      return;
    }

    if (selectedVariants.size === 0) return;

    const selectedOptions: PanelOption[] = [];

    availablePayloads.filter(p => selectedPayloads.has(p.id)).forEach(p => {
      Array.from(selectedVariants).forEach((variant: 'core' | 'standard' | 'window') => {
        let registryType = p.registryType;
        if (p.id === 'empty') {
          registryType = `template-${variant}`;
        }

        const state = (p.id === 'empty' && variant === 'standard') ? { orientation: standardOrientation } : undefined;
        let title = p.id === 'empty' ? `Empty (${variant.charAt(0).toUpperCase() + variant.slice(1)})` : p.title;
        if (state?.orientation) title += ` [${state.orientation.toUpperCase()}]`;

        selectedOptions.push({
          id: `${p.id}-${variant}-${Date.now()}-${Math.floor(Math.random()*1000)}`,
          title,
          description: p.description,
          icon: p.icon,
          registryType,
          variant,
          headerVariant: selectedHeader,
          state,
          useBlueprint: false,
        });
      });
    });

    onCreatePanels(selectedOptions);
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-3xl bg-neutral-50 dark:bg-[#181818] border border-neutral-300 dark:border-neutral-700 rounded-xl shadow-2xl flex flex-col animate-in fade-in zoom-in duration-200">

        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex justify-between items-center gap-3 bg-white dark:bg-[#121212] rounded-t-xl">
          <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
            <LayoutTemplate size={20} />
            <h2 className="font-bold text-base tracking-tight text-neutral-900 dark:text-white">Assemble Panels</h2>
          </div>

          <div className="flex items-center gap-2">
            {/* Smart Mode Toggle */}
            <button
              type="button"
              onClick={() => setSmartMode((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                smartMode
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-neutral-100 dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
              }`}
              title="Smart Mode launches panels strictly from their definePanel() blueprint defaults; disable to test custom role/header overrides."
            >
              {smartMode ? <Sparkles size={13} /> : <SlidersHorizontal size={13} />}
              <span>{smartMode ? 'Smart Mode: As Designed' : 'Custom Override Mode'}</span>
            </button>

            <button onClick={onClose} className="p-1 hover:bg-red-500 hover:text-white rounded text-neutral-500 transition-colors cursor-pointer">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body Options */}
        <div className="flex flex-col md:flex-row p-0 min-h-[400px]">

          {/* Left Side: Assembly Settings (Hidden in Smart Mode) */}
          {!smartMode && (
            <div className="w-full md:w-[260px] border-b md:border-b-0 md:border-r border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-[#151515] p-5 flex flex-col gap-6 rounded-bl-xl">
              {/* Structural Variant */}
              <div className="flex flex-col gap-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">1. Structural Frame(s)</h3>
                <div className="flex flex-col gap-1.5">
                  {VARIANT_OPTIONS.map(opt => {
                    const isSelected = selectedVariants.has(opt.id as any);
                    return (
                      <label key={opt.id} className={`flex items-center gap-3 p-2 rounded-md border cursor-pointer transition-colors ${isSelected ? 'bg-sky-50 dark:bg-sky-500/10 border-sky-500 text-sky-700 dark:text-sky-400' : 'bg-white dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-700 hover:border-sky-300 dark:hover:border-neutral-500 text-neutral-700 dark:text-neutral-300'}`}>
                        <input type="checkbox" className="hidden" checked={isSelected} onChange={() => toggleVariant(opt.id as any)} />
                        <div className="flex-1 flex justify-between items-center">
                          <span className="font-semibold text-sm">{opt.title}</span>
                          {isSelected && <CheckCircle2 size={14} className="text-sky-500" />}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Standard Orientation (if Standard is selected) */}
              {selectedVariants.has('standard') && (
                <div className="flex flex-col gap-2 animate-in fade-in slide-in-from-top-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Standard Drop Orientation</h3>
                  <div className="flex bg-neutral-200 dark:bg-neutral-800 p-1 rounded-md">
                    <button
                      onClick={() => setStandardOrientation('row')}
                      className={`flex-1 text-xs font-bold py-1.5 rounded transition-colors ${standardOrientation === 'row' ? 'bg-white dark:bg-neutral-600 shadow-sm text-neutral-900 dark:text-white' : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300'}`}
                    >
                      Row
                    </button>
                    <button
                      onClick={() => setStandardOrientation('col')}
                      className={`flex-1 text-xs font-bold py-1.5 rounded transition-colors ${standardOrientation === 'col' ? 'bg-white dark:bg-neutral-600 shadow-sm text-neutral-900 dark:text-white' : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300'}`}
                    >
                      Column
                    </button>
                  </div>
                </div>
              )}

              {/* Header Style */}
              <div className="flex flex-col gap-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">2. Header Style</h3>
                <div className="flex flex-col gap-1.5">
                  {HEADER_OPTIONS.map(opt => (
                    <label key={opt.id} className={`flex items-center gap-3 p-2 rounded-md border cursor-pointer transition-colors ${selectedHeader === opt.id ? 'bg-sky-50 dark:bg-sky-500/10 border-sky-500 text-sky-700 dark:text-sky-400' : 'bg-white dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-700 hover:border-sky-300 dark:hover:border-neutral-500 text-neutral-700 dark:text-neutral-300'}`}>
                      <input type="radio" className="hidden" checked={selectedHeader === opt.id} onChange={() => setSelectedHeader(opt.id as any)} />
                      <div className="flex-1 flex justify-between items-center">
                        <span className="font-semibold text-sm">{opt.title}</span>
                        {selectedHeader === opt.id && <CheckCircle2 size={14} className="text-sky-500" />}
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Right Side: Payload Selection */}
          <div className="flex-1 p-5 flex flex-col max-h-[60vh] overflow-y-auto">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-3">
              {smartMode ? 'Select Panels (Spawns Directly From definePanel() Blueprint)' : '3. App Payloads (Select multiple)'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availablePayloads.map((option) => {
                const isSelected = selectedPayloads.has(option.id);
                const def = globalPanelRegistry.getDefinition(option.registryType);
                return (
                  <div
                    key={option.id}
                    onClick={() => togglePayload(option.id)}
                    className={`flex flex-row items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all duration-150 ${
                      isSelected
                        ? 'bg-sky-50 dark:bg-sky-500/10 border-sky-500 dark:border-sky-500'
                        : 'bg-white dark:bg-[#121212] border-neutral-200 dark:border-neutral-800 hover:border-sky-300 dark:hover:border-sky-800'
                    }`}
                  >
                    <div className={`flex items-center justify-center w-5 h-5 rounded border shrink-0 ${
                      isSelected ? 'bg-sky-500 border-sky-500 text-white' : 'bg-transparent border-neutral-400 dark:border-neutral-600'
                    }`}>
                      {isSelected && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                    </div>

                    <div className="flex-1 flex flex-col min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`p-1 rounded-md ${isSelected ? 'bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'}`}>
                          {option.icon}
                        </span>
                        <span className={`font-bold text-sm truncate ${isSelected ? 'text-sky-900 dark:text-white' : 'text-neutral-800 dark:text-neutral-200'}`}>
                          {option.title}
                        </span>
                        {smartMode && def && (
                          <span className="ml-auto text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
                            {def.variant ?? def.category}{def.shape ? ` · ${def.shape.id}` : ''}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-500 leading-tight mt-1 pl-8">
                        {option.description}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Footer actions */}
        <div className="px-5 py-4 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-3 bg-neutral-100 dark:bg-[#1a1a1a] rounded-b-xl">
          <button onClick={onClose} className="px-4 py-2 rounded-md font-semibold text-sm text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={selectedPayloads.size === 0}
            className="flex items-center gap-2 px-5 py-2 rounded-md font-bold text-sm bg-sky-500 hover:bg-sky-600 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            <Plus size={16} strokeWidth={3} />
            Spawn {selectedPayloads.size > 0 ? `${selectedPayloads.size} Panel${selectedPayloads.size > 1 ? 's' : ''}` : ''}
          </button>
        </div>

      </div>
    </div>
  );
}
