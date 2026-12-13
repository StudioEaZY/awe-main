import React from 'react';
import { MenuItemDef } from './PanelContextMenu';
import { Icon } from './iconRegistry';

export interface SubmenuPaletteBodyProps {
  items: MenuItemDef[];
  title?: string;
  orientation?: 'col' | 'row';
  onLog?: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
  className?: string;
}

/**
 * SubmenuPaletteBody (Toolkit Extended)
 * Faithful renderer for palettes generated from torn-off context submenus.
 * Reproduces the exact arrangement, icons, labels, shortcuts, active checked states,
 * custom slider renders, and dividers present in the submenu.
 */
export const SubmenuPaletteBody: React.FC<SubmenuPaletteBodyProps> = ({
  items,
  title,
  orientation = 'col',
  onLog,
  className = '',
}) => {
  const isRow = orientation === 'row';

  return (
    <div
      className={`w-full h-full min-h-0 min-w-0 p-2 overflow-auto bg-neutral-900/95 text-xs text-neutral-200 select-none ${
        isRow ? 'flex flex-row items-center gap-1.5' : 'flex flex-col space-y-1'
      } ${className}`}
    >
      {items.map((item) => {
        if (item.customRender) {
          return (
            <div
              key={item.id}
              className={`p-1 bg-neutral-850/60 rounded border border-neutral-800/80 ${
                isRow ? 'shrink-0' : 'w-full'
              }`}
            >
              {item.customRender}
            </div>
          );
        }

        return (
          <React.Fragment key={item.id}>
            <button
              type="button"
              disabled={item.disabled}
              onClick={() => {
                if (item.disabled) return;
                item.onClick?.();
                onLog?.(`Executed: ${item.label}`, 'info');
              }}
              title={item.label}
              className={`flex items-center justify-between text-left rounded transition-colors text-[11px] leading-tight ${
                isRow
                  ? 'px-2 py-1.5 shrink-0 max-w-[140px] truncate'
                  : 'w-full px-2.5 py-1.5'
              } ${
                item.disabled
                  ? 'opacity-40 cursor-not-allowed text-neutral-500 bg-neutral-900/40'
                  : item.danger
                  ? 'text-red-400 bg-red-950/20 hover:bg-red-900/40 hover:text-red-300 cursor-pointer'
                  : item.checked
                  ? 'bg-sky-950/60 text-sky-200 border border-sky-800/60 cursor-pointer hover:bg-sky-900/60'
                  : 'bg-neutral-850 hover:bg-neutral-750 text-neutral-300 hover:text-white border border-transparent hover:border-neutral-700 cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 truncate">
                {item.checked !== undefined ? (
                  <span className="w-3.5 flex items-center justify-center shrink-0">
                    {item.checked && <Icon name="check" size={11} className="text-sky-400" />}
                  </span>
                ) : item.icon ? (
                  <span className="w-3.5 flex items-center justify-center shrink-0 text-neutral-400">
                    <Icon name={item.icon} size={12} />
                  </span>
                ) : null}
                <span className="truncate">{item.label}</span>
              </div>

              {item.shortcut && !isRow && (
                <span className="text-[9px] font-mono text-neutral-500 tracking-tight shrink-0 ml-2">
                  {item.shortcut}
                </span>
              )}
            </button>

            {item.dividerAfter && (
              <div
                className={`${
                  isRow ? 'w-px h-6 mx-1 border-r border-neutral-800' : 'w-full my-1 border-b border-neutral-800'
                } shrink-0`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default SubmenuPaletteBody;
