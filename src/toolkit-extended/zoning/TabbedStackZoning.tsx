import React, { useState, useMemo } from 'react';
import { Panel } from '../../toolkit/types';
import PanelWrapper from '../../toolkit/PanelWrapper';
import { useWorkspace } from '../../toolkit/WorkspaceContext';
import { ZoningComponentProps } from './types';
import { Layers, Plus, X } from 'lucide-react';

function isDockedPanel(p: Panel): boolean {
  return p.zone !== 'floating' && !p.parentId;
}

/**
 * TabbedStackZoning: Operational-grade Tab-first spatial zoning layout.
 * Groups non-floating panels into a clean, responsive tab stack workspace.
 */
export default function TabbedStackZoning(props: ZoningComponentProps) {
  const { actions } = useWorkspace();
  const dockedPanels = useMemo(() => props.panels.filter(isDockedPanel), [props.panels]);

  const [activeTabId, setActiveTabId] = useState<string>(() => {
    return dockedPanels[0]?.id || '';
  });

  // Ensure active tab id is valid if panels change
  const currentActiveId = dockedPanels.some((p) => p.id === activeTabId)
    ? activeTabId
    : (dockedPanels[0]?.id || '');

  const activePanel = dockedPanels.find((p) => p.id === currentActiveId);

  const onClosePanel = props.onClosePanel ?? actions.onClosePanel;
  const onUndockPanel = props.onUndockPanel ?? actions.onUndockPanel;
  const onPopout = props.onPopout ?? actions.onPopout;
  const onToggleFullScreen = props.onToggleFullScreen ?? actions.onToggleFullScreen;
  const onToggleCollapse = props.onToggleCollapse ?? actions.onToggleCollapse;
  const onPanelDragStart = props.onPanelDragStart ?? actions.onPanelDragStart;

  return (
    <div className="flex-1 w-full h-full flex flex-col bg-neutral-100 dark:bg-[#121212] min-h-0 min-w-0">
      {/* Top Tab Strip */}
      <div className="h-9 bg-neutral-200 dark:bg-[#1e1e1e] border-b border-neutral-300 dark:border-neutral-800 flex items-center px-2 gap-1 overflow-x-auto shrink-0 select-none">
        <div className="flex items-center gap-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mr-2 shrink-0">
          <Layers size={14} className="text-sky-500" />
          <span>STACK</span>
        </div>

        {dockedPanels.map((panel) => {
          const isActive = panel.id === currentActiveId;
          return (
            <div
              key={panel.id}
              onClick={() => setActiveTabId(panel.id)}
              className={`group flex items-center gap-1.5 h-7 px-2.5 rounded-t text-xs font-medium cursor-pointer transition-colors border-t-2 ${
                isActive
                  ? 'bg-white dark:bg-[#151515] text-neutral-900 dark:text-neutral-100 border-sky-500 shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-300/60 dark:hover:bg-neutral-800 border-transparent'
              }`}
            >
              <span className="truncate max-w-[130px]">{panel.title || panel.type}</span>
              {onClosePanel && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClosePanel(panel.id);
                  }}
                  className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                  title="Close tab"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}

        {dockedPanels.length === 0 && (
          <span className="text-xs text-neutral-400 italic">No docked tabs open</span>
        )}
      </div>

      {/* Active Tab Viewport */}
      <div className="flex-1 w-full min-h-0 min-w-0 relative">
        {activePanel ? (
          <div key={activePanel.id} className="w-full h-full relative">
            <PanelWrapper
              panel={activePanel}
              onClose={onClosePanel}
              onUndock={onUndockPanel}
              onPopout={onPopout}
              onDragStart={onPanelDragStart}
              onToggleFullScreen={onToggleFullScreen}
              onToggleCollapse={onToggleCollapse}
            />
          </div>
        ) : (
          <div className="flex-1 h-full flex flex-col items-center justify-center p-8 text-neutral-400 dark:text-neutral-500">
            <Layers size={32} className="opacity-30 mb-2 text-sky-500" />
            <p className="font-semibold text-xs text-neutral-600 dark:text-neutral-300">No Active Tab Selected</p>
            <p className="text-[10px] mt-1 text-center max-w-[280px]">
              Open panels from the registry or layout menu to populate the tab stack.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
