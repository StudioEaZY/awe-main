import React from 'react';
import { usePanelContext } from '../toolkit';
import { LayoutGrid } from 'lucide-react';

export interface StarterPanelProps {
  title?: string;
  description?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}

/**
 * StarterPanel
 * A clean, generic, unbranded starter panel located in the Demos / Panels layer.
 * Demonstrates proper use of usePanelContext() and responsive layout styling.
 */
export const StarterPanel: React.FC<StarterPanelProps> = ({
  title,
  description = 'Generic unbranded panel container with event bus connectivity and responsive layout.',
  children,
  actions,
}) => {
  const panelCtx = usePanelContext();

  return (
    <div className="flex flex-col h-full w-full select-none text-xs bg-white dark:bg-[#151515] text-neutral-800 dark:text-neutral-200">
      {/* Optional Sub-Header / Action Toolbar */}
      {(title || actions) && (
        <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <LayoutGrid size={13} className="text-sky-500 shrink-0" />
            <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">
              {title || panelCtx.panelType || 'Starter Panel'}
            </span>
          </div>
          {actions && <div className="flex items-center gap-1">{actions}</div>}
        </div>
      )}

      {/* Main Panel Content */}
      <div className="flex-1 overflow-auto p-4 min-h-0 min-w-0 space-y-4">
        {children ? (
          children
        ) : (
          <div className="space-y-3">
            <div className="p-3 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#1a1a1a]">
              <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="p-2 rounded bg-neutral-100 dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-neutral-800">
                <span className="text-neutral-400 block text-[9px] uppercase tracking-wider">Panel ID</span>
                <span className="text-neutral-700 dark:text-neutral-300 truncate block">{panelCtx.panelId}</span>
              </div>
              <div className="p-2 rounded bg-neutral-100 dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-neutral-800">
                <span className="text-neutral-400 block text-[9px] uppercase tracking-wider">Orientation</span>
                <span className="text-neutral-700 dark:text-neutral-300 capitalize">{panelCtx.orientation}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StarterPanel;

