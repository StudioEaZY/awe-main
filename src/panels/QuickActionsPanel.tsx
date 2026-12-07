import React, { useState } from 'react';
import { Copy, Scissors, ClipboardPaste, Group, Trash2 } from 'lucide-react';
import { StandardPanelShell } from '../toolkit-extended';

const QUICK_VERTICAL_SIZE = { width: 46, height: 220 } as const;
const QUICK_HORIZONTAL_SIZE = { width: 220, height: 42 } as const;

export default function QuickActionsPanel() {
  const [lastAction, setLastAction] = useState<string | null>(null);

  return (
    <StandardPanelShell
      verticalSize={QUICK_VERTICAL_SIZE}
      horizontalSize={QUICK_HORIZONTAL_SIZE}
      centerContent={true}
      className="bg-white dark:bg-[#1f1f1f] p-1"
    >
      {({ isHorizontal }) => (
        <div
          className={`w-full h-full min-w-0 min-h-0 flex ${
            isHorizontal ? 'flex-row justify-center items-center gap-1' : 'flex-col justify-start items-center gap-1'
          } overflow-hidden`}
        >
          <button
            type="button"
            onClick={() => setLastAction('copy')}
            className={`w-8 h-8 flex items-center justify-center rounded shrink-0 transition-colors ${
              lastAction === 'copy'
                ? 'bg-sky-500/15 text-sky-500'
                : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
            }`}
            title="Copy"
          >
            <Copy size={15} />
          </button>
          <button
            type="button"
            onClick={() => setLastAction('cut')}
            className={`w-8 h-8 flex items-center justify-center rounded shrink-0 transition-colors ${
              lastAction === 'cut'
                ? 'bg-sky-500/15 text-sky-500'
                : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
            }`}
            title="Cut"
          >
            <Scissors size={15} />
          </button>
          <button
            type="button"
            onClick={() => setLastAction('paste')}
            className={`w-8 h-8 flex items-center justify-center rounded shrink-0 transition-colors ${
              lastAction === 'paste'
                ? 'bg-sky-500/15 text-sky-500'
                : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
            }`}
            title="Paste"
          >
            <ClipboardPaste size={15} />
          </button>
          <div
            className={`${
              isHorizontal ? 'h-5 w-[1px] mx-0.5' : 'w-6 h-[1px] my-0.5'
            } bg-neutral-200 dark:bg-neutral-800 shrink-0`}
          />
          <button
            type="button"
            onClick={() => setLastAction('group')}
            className={`w-8 h-8 flex items-center justify-center rounded shrink-0 transition-colors ${
              lastAction === 'group'
                ? 'bg-sky-500/15 text-sky-500'
                : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
            }`}
            title="Group"
          >
            <Group size={15} />
          </button>
          <button
            type="button"
            onClick={() => setLastAction('delete')}
            className="w-8 h-8 flex items-center justify-center rounded shrink-0 hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500 transition-colors"
            title="Delete"
          >
            <Trash2 size={15} />
          </button>
        </div>
      )}
    </StandardPanelShell>
  );
}
