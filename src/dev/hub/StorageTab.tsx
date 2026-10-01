import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { RotateCcw, Trash2, Check, Copy } from 'lucide-react';
import { StorageItem } from './types';

interface StorageTabProps {
  searchQuery: string;
}

export default function StorageTab({ searchQuery }: StorageTabProps) {
  const [storageItems, setStorageItems] = useState<StorageItem[]>([]);
  const [selectedStorageKey, setSelectedStorageKey] = useState<string | null>(null);
  const [showPurgeConfirm, setShowPurgeConfirm] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadStorage = useCallback(() => {
    const items: StorageItem[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key && 
        (key.startsWith('awe') || key.startsWith('AWE') || key.includes('layout') || key.includes('demo') || key.includes('dock'))
      ) {
        const val = localStorage.getItem(key) || '';
        items.push({ key, value: val, size: new Blob([val]).size });
      }
    }
    setStorageItems(items);
    if (items.length > 0 && !selectedStorageKey) {
      setSelectedStorageKey(items[0].key);
    }
  }, [selectedStorageKey]);

  useEffect(() => {
    loadStorage();
  }, [loadStorage]);

  const handleClearAweStorage = () => {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('awe') || key.startsWith('AWE') || key.includes('layout') || key.includes('dock'))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    loadStorage();
    setSelectedStorageKey(null);
    setShowPurgeConfirm(false);
    window.location.reload();
  };

  const copyToClipboard = (text: string, keyId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyId);
    setTimeout(() => setCopiedKey(null), 1400);
  };

  const filteredStorage = useMemo(() => {
    return storageItems.filter((item) => {
      if (!searchQuery) return true;
      return (
        item.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.value.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [storageItems, searchQuery]);

  const activeStorageItem = useMemo(() => {
    return storageItems.find((s) => s.key === selectedStorageKey) || null;
  }, [storageItems, selectedStorageKey]);

  return (
    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-neutral-800">
      {/* Left Pane: Keys List */}
      <div className="w-full lg:w-72 flex flex-col shrink-0 bg-neutral-900/30 overflow-hidden">
        <div className="p-3 border-b border-neutral-800 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-neutral-200">Keys ({filteredStorage.length})</span>
            <button
              type="button"
              onClick={loadStorage}
              className="p-1 rounded text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors"
              title="Refresh keys"
            >
              <RotateCcw size={12} />
            </button>
          </div>

          {!showPurgeConfirm ? (
            <button
              type="button"
              onClick={() => setShowPurgeConfirm(true)}
              className="text-[11px] text-red-400 hover:text-red-300 flex items-center gap-1 font-semibold"
              title="Purge all layout keys from localStorage"
            >
              <Trash2 size={12} /> Purge
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClearAweStorage}
                className="text-[10px] bg-red-600 hover:bg-red-500 text-white px-2 py-0.5 rounded font-bold"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setShowPurgeConfirm(false)}
                className="text-[10px] text-neutral-400 hover:text-neutral-200 px-1 py-0.5"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-neutral-800/60">
          {filteredStorage.length === 0 ? (
            <div className="p-6 text-center text-xs text-neutral-500">
              No layout keys in storage.
            </div>
          ) : (
            filteredStorage.map((item) => {
              const isSelected = selectedStorageKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedStorageKey(item.key)}
                  className={`w-full p-2.5 text-left text-xs transition-colors flex items-center justify-between ${
                    isSelected
                      ? 'bg-sky-950/40 text-sky-300 font-semibold border-l-2 border-sky-500'
                      : 'text-neutral-300 hover:bg-neutral-800/40'
                  }`}
                >
                  <div className="truncate pr-2 font-mono">
                    {item.key}
                  </div>
                  <span className="text-[10px] text-neutral-500 font-mono shrink-0">
                    {(item.size / 1024).toFixed(1)} KB
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Selected Key JSON Viewer */}
      <div className="flex-1 flex flex-col min-w-0 bg-neutral-950 overflow-hidden">
        {activeStorageItem ? (
          <>
            <div className="p-3 border-b border-neutral-800 flex items-center justify-between text-xs bg-neutral-900/40">
              <div className="flex items-center gap-2 truncate">
                <span className="font-mono font-bold text-sky-400 truncate">
                  {activeStorageItem.key}
                </span>
                <span className="text-[11px] text-neutral-500 font-mono">
                  ({(activeStorageItem.size / 1024).toFixed(2)} KB)
                </span>
              </div>

              <button
                type="button"
                onClick={() => copyToClipboard(activeStorageItem.value, activeStorageItem.key)}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold transition-colors"
              >
                {copiedKey === activeStorageItem.key ? (
                  <>
                    <Check size={12} className="text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={12} />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex-1 p-4 overflow-auto font-mono text-xs text-neutral-300 bg-neutral-950 leading-relaxed">
              <pre className="whitespace-pre-wrap break-all">
                {(() => {
                  try {
                    return JSON.stringify(JSON.parse(activeStorageItem.value), null, 2);
                  } catch {
                    return activeStorageItem.value;
                  }
                })()}
              </pre>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-neutral-500 text-xs">
            Select a key on the left to inspect formatted JSON state.
          </div>
        )}
      </div>
    </div>
  );
}
