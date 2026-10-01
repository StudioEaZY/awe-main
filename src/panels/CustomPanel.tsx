import React, { useState } from 'react';
import { Panel } from '../types';
import { Type, Edit, FileText, Check, Layout, Sparkles } from 'lucide-react';

interface CustomPanelProps {
  panel: Panel;
  onUpdatePanel: (id: string, updates: Partial<Panel>) => void;
}

export default function CustomPanel({ panel, onUpdatePanel }: CustomPanelProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState(panel.title);
  const [panelNote, setPanelNote] = useState(panel.customContent || 'This is a custom-created workspace panel. Double click to customize title, or write documentation notes inside this markdown notebook.');

  const handleSaveTitle = () => {
    if (titleInput.trim()) {
      onUpdatePanel(panel.id, { title: titleInput.trim() });
    }
    setIsEditingTitle(false);
  };

  const handleUpdateNotes = (text: string) => {
    setPanelNote(text);
    onUpdatePanel(panel.id, { customContent: text });
  };

  return (
    <div className="flex flex-col h-full w-full select-none text-xs p-4 text-neutral-800 dark:text-neutral-200">
      <div className="flex items-center justify-between border-b pb-2 mb-3 border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <Sparkles size={14} className="text-yellow-500 shrink-0" />
          {isEditingTitle ? (
            <div className="flex items-center gap-1 flex-1">
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                onBlur={handleSaveTitle}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveTitle()}
                className="px-1.5 py-0.5 rounded border outline-none font-bold text-xs
                  bg-white dark:bg-[#121212] border-sky-500 text-neutral-950 dark:text-neutral-50 flex-1 min-w-0"
                autoFocus
              />
              <button onClick={handleSaveTitle} className="p-1 rounded bg-sky-500 text-white cursor-pointer">
                <Check size={11} />
              </button>
            </div>
          ) : (
            <h3
              onDoubleClick={() => setIsEditingTitle(true)}
              className="font-bold uppercase tracking-wider text-[11px] truncate cursor-pointer hover:text-sky-500 transition-colors"
              title="Double click to rename custom panel"
            >
              {panel.title}
            </h3>
          )}
        </div>

        <button
          onClick={() => setIsEditingTitle(!isEditingTitle)}
          className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors cursor-pointer"
        >
          <Edit size={11} />
        </button>
      </div>

      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mb-2 leading-normal">
        This is your custom blank sandbox. You can change this panel's title, write rich notes, and drag-dock or float it anywhere.
      </p>

      {/* Editor Note Zone */}
      <div className="flex-1 flex flex-col min-h-[100px] mb-2">
        <textarea
          value={panelNote}
          onChange={(e) => handleUpdateNotes(e.target.value)}
          placeholder="Compose notebook entries or paste layout parameters here..."
          className="w-full flex-1 p-2 outline-none border rounded font-mono text-[11px] leading-relaxed resize-none
            bg-neutral-50 dark:bg-[#151515] text-neutral-900 dark:text-neutral-200
            border-neutral-200 dark:border-neutral-800/80 focus:border-sky-500 dark:focus:border-sky-500"
        />
      </div>

      <div className="flex items-center justify-between text-[10px] text-neutral-400 dark:text-[#555] font-mono shrink-0">
        <span>Content ID: {panel.id}</span>
        <span>Chars: {panelNote.length}</span>
      </div>
    </div>
  );
}
