import React, { useState } from 'react';
import { SceneElement } from '../types';
import { Layers, Eye, EyeOff, Trash2, ArrowUp, ArrowDown, Square, Circle, Type, Edit2, Check } from 'lucide-react';
import { useActionTarget, globalActiveContextStore } from '../toolkit-extended';

interface LayersPanelProps {
  elements: SceneElement[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdateElement: (id: string, updates: Partial<SceneElement>) => void;
  onDeleteElement: (id: string) => void;
  onReorderElements: (newElements: SceneElement[]) => void;
  onAddElement: (type: 'rectangle' | 'circle' | 'text' | 'triangle') => void;
}

export default function LayersPanel({
  elements,
  selectedId,
  onSelect,
  onUpdateElement,
  onDeleteElement,
  onReorderElements,
  onAddElement,
}: LayersPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  // Register action delegation target for standard edit commands (Delete / Copy / Select All / Duplicate)
  useActionTarget('layers', {
    canDelete: () => Boolean(selectedId),
    delete: () => {
      if (selectedId) onDeleteElement(selectedId);
    },
    canSelectAll: () => elements.length > 0,
    selectAll: () => {
      if (elements.length > 0) onSelect(elements[0].id);
    },
    canDuplicate: () => Boolean(selectedId),
    duplicate: () => {
      const el = elements.find((e) => e.id === selectedId);
      if (el) onAddElement(el.type);
    },
  });

  const handleSelectLayer = (id: string | null) => {
    onSelect(id);
    if (id) {
      globalActiveContextStore.fromSelection([{ kind: 'vector', documentId: id }], 'user');
    }
  };

  // Handle layer movement/reordering
  const moveLayer = (index: number, direction: 'up' | 'down') => {
    const nextIndex = direction === 'up' ? index - 1 : index + 1;
    if (nextIndex < 0 || nextIndex >= elements.length) return;

    const copy = [...elements];
    // Swap elements
    const temp = copy[index];
    copy[index] = copy[nextIndex];
    copy[nextIndex] = temp;

    onReorderElements(copy);
  };

  const handleStartEdit = (el: SceneElement) => {
    setEditingId(el.id);
    setEditName(el.name);
  };

  const handleSaveEdit = (id: string) => {
    if (editName.trim()) {
      onUpdateElement(id, { name: editName.trim() });
    }
    setEditingId(null);
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'rectangle':
        return <Square size={13} className="text-blue-500 fill-blue-500/10" />;
      case 'circle':
        return <Circle size={13} className="text-emerald-500 fill-emerald-500/10" />;
      case 'text':
        return <Type size={13} className="text-amber-500" />;
      default:
        return <Layers size={13} className="text-purple-500" />;
    }
  };

  return (
    <div
      data-panel-id="layers"
      className="flex flex-col h-full w-full select-none text-xs text-neutral-800 dark:text-neutral-200"
    >
      {/* Search or Quick Statistics */}
      <div className="p-2 border-b shrink-0 flex items-center justify-between bg-neutral-50 dark:bg-[#1a1a1a] border-neutral-200 dark:border-neutral-800">
        <span className="font-mono text-[10px] font-bold text-neutral-400 dark:text-neutral-600 uppercase">
          Layer Stack (top is first)
        </span>
        <span className="font-mono text-[10px] bg-neutral-200 dark:bg-neutral-800 px-1.5 py-0.5 rounded text-neutral-600 dark:text-neutral-400 font-bold">
          {elements.length} Total
        </span>
      </div>

      {/* Layer List */}
      <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-900/60 p-1 space-y-0.5">
        {elements.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-neutral-400 dark:text-neutral-500">
            <Layers size={24} className="opacity-40 mb-2" />
            <p className="font-medium">No Layers in Workspace</p>
            <p className="text-[10px] mt-1">Use the viewport toolbar or buttons below to populate assets.</p>
          </div>
        ) : (
          elements.map((el, index) => {
            const isSelected = el.id === selectedId;
            const isEditing = el.id === editingId;
            const isVisible = el.opacity > 0;

            return (
              <div
                key={el.id}
                onClick={() => handleSelectLayer(el.id)}
                className={`flex items-center justify-between p-2 rounded transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-sky-100/70 dark:bg-sky-950/40 border border-sky-300/40 dark:border-sky-800/40 text-sky-900 dark:text-sky-100'
                    : 'hover:bg-neutral-100 dark:hover:bg-neutral-900 border border-transparent'
                }`}
              >
                {/* Info and Rename section */}
                <div className="flex items-center gap-2 flex-1 min-w-0 pr-2">
                  {getIcon(el.type)}

                  {isEditing ? (
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onBlur={() => handleSaveEdit(el.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveEdit(el.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 min-w-0 px-1 py-0.5 border rounded outline-none font-sans font-medium text-xs
                        bg-white dark:bg-[#121212] border-sky-400 text-neutral-900 dark:text-neutral-100"
                    />
                  ) : (
                    <span
                      onDoubleClick={() => handleStartEdit(el)}
                      className={`truncate font-medium flex-1 ${!isVisible ? 'opacity-40 line-through' : ''}`}
                    >
                      {el.name}
                    </span>
                  )}
                </div>

                {/* Layer Control Buttons */}
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {/* Edit Name Button */}
                  {!isEditing && (
                    <button
                      onClick={() => handleStartEdit(el)}
                      title="Rename Layer (or Double Click)"
                      className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300"
                    >
                      <Edit2 size={11} />
                    </button>
                  )}

                  {/* Visibility Button */}
                  <button
                    onClick={() => {
                      onUpdateElement(el.id, { opacity: isVisible ? 0 : 1 });
                    }}
                    title={isVisible ? 'Hide Layer' : 'Show Layer'}
                    className={`p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors ${
                      isVisible
                        ? 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                        : 'text-neutral-300 dark:text-neutral-600'
                    }`}
                  >
                    {isVisible ? <Eye size={12} /> : <EyeOff size={11} />}
                  </button>

                  <span className="text-neutral-300 dark:text-neutral-800">|</span>

                  {/* Reordering */}
                  <button
                    onClick={() => moveLayer(index, 'up')}
                    disabled={index === 0}
                    className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 disabled:opacity-20 disabled:hover:bg-transparent"
                    title="Move Layer Up"
                  >
                    <ArrowUp size={11} />
                  </button>
                  <button
                    onClick={() => moveLayer(index, 'down')}
                    disabled={index === elements.length - 1}
                    className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 disabled:opacity-20 disabled:hover:bg-transparent"
                    title="Move Layer Down"
                  >
                    <ArrowDown size={11} />
                  </button>

                  <span className="text-neutral-300 dark:text-neutral-800">|</span>

                  {/* Delete Button */}
                  <button
                    onClick={() => onDeleteElement(el.id)}
                    className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-950/40 text-neutral-400 hover:text-red-600 dark:hover:text-red-400"
                    title="Delete Layer"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Adding buttons for quick adding */}
      <div className="p-2 border-t bg-neutral-50 dark:bg-[#1a1a1a] border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-1">
        <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-500">Insert Layer:</span>
        <div className="flex gap-1">
          <button
            onClick={() => onAddElement('rectangle')}
            className="p-1 px-1.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 font-mono text-[9px] font-bold text-neutral-600 dark:text-neutral-400 flex items-center gap-0.5 cursor-pointer"
          >
            +Rect
          </button>
          <button
            onClick={() => onAddElement('circle')}
            className="p-1 px-1.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 font-mono text-[9px] font-bold text-neutral-600 dark:text-neutral-400 flex items-center gap-0.5 cursor-pointer"
          >
            +Circle
          </button>
          <button
            onClick={() => onAddElement('text')}
            className="p-1 px-1.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 border border-neutral-300 dark:border-neutral-800 font-mono text-[9px] font-bold text-neutral-600 dark:text-neutral-400 flex items-center gap-0.5 cursor-pointer"
          >
            +Text
          </button>
        </div>
      </div>
    </div>
  );
}
