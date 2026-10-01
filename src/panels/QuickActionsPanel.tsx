import React, { useEffect } from 'react';
import { Copy, Scissors, ClipboardPaste, Group, Trash2 } from 'lucide-react';
import { usePanelContext } from '../toolkit/WorkspaceContext';
import { registerOrientationBodyResponder } from '../toolkit-extended/lab_learn/systems/system1-unified/orientationHandshake';

export default function QuickActionsPanel() {
  const { panel } = usePanelContext();
  const isHorizontal = panel?.state?.orientation === 'row';

  useEffect(() => {
    if (!panel?.id) return;
    const unsubscribe = registerOrientationBodyResponder(panel.id, (target) => {
      const isRow = target === 'row';
      return {
        width: isRow ? 240 : 48,
        height: isRow ? 65 : 240,
      };
    });
    return () => unsubscribe();
  }, [panel?.id]);

  return (
    <div className={`w-full h-full flex ${isHorizontal ? 'flex-row items-center gap-1' : 'flex-col items-center'} p-1 bg-white dark:bg-[#1f1f1f] shadow-sm`}>
      <button className={`p-1.5 ${isHorizontal ? '' : 'mb-1'} rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400`} title="Copy">
        <Copy size={16} />
      </button>
      <button className={`p-1.5 ${isHorizontal ? '' : 'mb-1'} rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400`} title="Cut">
        <Scissors size={16} />
      </button>
      <button className={`p-1.5 ${isHorizontal ? '' : 'mb-1'} rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400`} title="Paste">
        <ClipboardPaste size={16} />
      </button>
      <div className={`${isHorizontal ? 'h-full w-[1px] mx-1' : 'w-full h-[1px] my-1'} bg-neutral-200 dark:bg-neutral-800`} />
      <button className={`p-1.5 ${isHorizontal ? '' : 'mb-1'} rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400`} title="Group">
        <Group size={16} />
      </button>
      <button className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500" title="Delete">
        <Trash2 size={16} />
      </button>
    </div>
  );
}
