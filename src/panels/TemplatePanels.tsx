import React from 'react';
import { usePanelContext, useWorkspace } from '../toolkit/WorkspaceContext';

export function TemplateCorePanel() {
  const panelCtx = usePanelContext();
  return (
    <div className="flex flex-col h-full w-full bg-neutral-50 dark:bg-[#151515] text-neutral-800 dark:text-neutral-200 p-4">
      <h2 className="text-sm font-bold mb-2">Core Panel Template</h2>
      <p className="text-xs text-neutral-500 mb-4">
        This is a template for the Core Panel variant. Core panels come with a draggable upper header and a secondary core header that allows panel switching, menus, and customizable commands.
        (ID: {panelCtx.panelId})
      </p>
      
      <div className="border border-dashed border-neutral-300 dark:border-neutral-700 p-4 rounded-md flex-1 overflow-auto">
        <div className="font-mono text-[10px] text-neutral-400 mb-2">{'// Panel internal payload'}</div>
        <div className="w-full h-8 bg-sky-500/20 rounded mb-2 animate-pulse" />
        <div className="w-3/4 h-8 bg-emerald-500/20 rounded mb-2" />
        <div className="w-5/6 h-8 bg-purple-500/20 rounded mb-2" />
      </div>
    </div>
  );
}

export function TemplateStandardPanel() {
  const panelCtx = usePanelContext();
  const { panels } = useWorkspace();
  const currentPanel = panels.find(p => p.id === panelCtx.panelId);
  const orientation = currentPanel?.state?.orientation || 'row';

  return (
    <div className="flex flex-col h-full w-full bg-white dark:bg-[#1a1a1a] text-neutral-800 dark:text-neutral-200 p-4">
      <h2 className="text-sm font-bold mb-2">Standard Container</h2>
      <p className="text-xs text-neutral-500 mb-4">
        Empty drop target. {currentPanel?.state?.orientation && `(Orientation: ${currentPanel.state?.orientation})`}
      </p>
      
      <div className={`flex flex-1 gap-2 ${orientation === 'col' ? 'flex-col' : 'flex-row'}`}>
        <div className="flex-1 border border-dashed border-neutral-300 dark:border-neutral-700 rounded bg-neutral-100 dark:bg-[#222] p-2 flex items-center justify-center relative group">
          <span className="text-[10px] font-medium text-neutral-400">Empty Drop Slot</span>
        </div>
      </div>
    </div>
  );
}

export function TemplateWindowPanel() {
  const panelCtx = usePanelContext();
  const { actions } = useWorkspace();

  return (
    <div className="flex flex-col h-full w-full bg-neutral-100 dark:bg-[#121212] text-neutral-800 dark:text-neutral-200 p-4">
      <h2 className="text-sm font-bold mb-2">Window Panel Template</h2>
      <p className="text-xs text-neutral-500 mb-4">
        This is a template for the Window Panel variant. Window panels typically pop-out by default and only feature a thin draggable handle. Used mostly to group other panels.
        (ID: {panelCtx.panelId})
      </p>

      <div className="flex flex-col gap-2 flex-1">
         <div className="w-full h-12 border-l-2 border-orange-500 bg-white dark:bg-[#1c1c1c] rounded-r shadow-sm p-2 flex flex-col justify-center">
            <span className="text-[9px] font-bold text-orange-500 uppercase">Warning</span>
            <span className="text-[10px] text-neutral-500">Group bounds locked</span>
         </div>
         <div className="w-full h-12 border-l-2 border-sky-500 bg-white dark:bg-[#1c1c1c] rounded-r shadow-sm p-2 flex flex-col justify-center cursor-pointer hover:bg-sky-50 dark:hover:bg-sky-900/20 transition-colors"
              onClick={() => actions.onPopout && actions.onPopout(panelCtx.panelId, 400, 300)}>
            <span className="text-[9px] font-bold text-sky-500 uppercase">System (Click to Popout)</span>
            <span className="text-[10px] text-neutral-500">Trigger explicit OS Popout Window</span>
         </div>
      </div>
    </div>
  );
}
