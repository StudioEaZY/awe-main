import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Panel } from '../../../toolkit/types';
import { PanelGripType } from '../../../toolkit/GripRegistry';
import { Icon } from '../iconRegistry';
import { MenuItemDef } from './types';
import { SubmenuTearOffHandle } from './SubmenuTearOffHandle';

export interface MenuItemRowProps {
  panel: Panel;
  item: MenuItemDef;
  activeSubmenuId: string | null;
  onHover: (id: string | null) => void;
  onExecute: (item: MenuItemDef) => void;
  onTearOffSubmenu: (parentItem: MenuItemDef) => void;
  submenuGripType?: PanelGripType;
  level?: number;
}

/**
 * MenuItemRow
 * Renders an individual context menu item, toggle checkmark, shortcut label,
 * or nested flyout submenu with viewport overflow clamping and tear-off grip handle.
 */
export const MenuItemRow: React.FC<MenuItemRowProps> = ({
  panel,
  item,
  activeSubmenuId,
  onHover,
  onExecute,
  onTearOffSubmenu,
  submenuGripType = 'full-width',
  level = 1,
}) => {
  const itemRef = useRef<HTMLDivElement>(null);
  const [submenuPos, setSubmenuPos] = useState<{ left: number; top: number; alignRight?: boolean }>({ left: 210, top: 0 });
  const hasSubmenu = Boolean(item.subitems && item.subitems.length > 0);
  const isSubmenuOpen = activeSubmenuId === item.id;

  // Position calculation for nested flyout
  useEffect(() => {
    if (isSubmenuOpen && itemRef.current) {
      const rect = itemRef.current.getBoundingClientRect();
      const screenW = window.innerWidth;
      const screenH = window.innerHeight;
      const submenuWidth = 200;
      const submenuHeight = (item.subitems?.length || 1) * 26 + 30;

      let left = rect.right - 2;
      let top = rect.top - 4;

      // Flip to left side if overflowing screen
      if (left + submenuWidth > screenW - 10) {
        left = rect.left - submenuWidth + 2;
      }

      // Clamp vertically
      if (top + submenuHeight > screenH - 10) {
        top = Math.max(10, screenH - submenuHeight - 10);
      }

      setSubmenuPos({ left, top });
    }
  }, [isSubmenuOpen, item.subitems]);

  return (
    <div
      ref={itemRef}
      className="relative"
      onMouseEnter={() => onHover(hasSubmenu ? item.id : null)}
    >
      <button
        type="button"
        disabled={item.disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (item.disabled) return;
          if (hasSubmenu) {
            onHover(isSubmenuOpen ? null : item.id);
          } else {
            onExecute(item);
          }
        }}
        className={`w-full flex items-center justify-between px-3 py-1.5 text-left text-[12px] leading-tight select-none transition-colors rounded-sm ${
          item.disabled
            ? 'opacity-40 cursor-not-allowed text-neutral-500'
            : item.danger
            ? 'text-red-400 hover:bg-red-950/40 hover:text-red-300 cursor-pointer'
            : isSubmenuOpen
            ? 'bg-neutral-800 text-neutral-100 cursor-pointer'
            : 'text-neutral-300 hover:bg-neutral-800 hover:text-white cursor-pointer'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {item.checked !== undefined ? (
            <span className="w-3.5 flex items-center justify-center shrink-0">
              {item.checked && <Icon name="check" size={11} className="text-sky-400" />}
            </span>
          ) : item.icon ? (
            <span className="w-3.5 flex items-center justify-center shrink-0 text-neutral-400">
              <Icon name={item.icon} size={12} />
            </span>
          ) : (
            <span className="w-3.5 shrink-0" />
          )}
          <span className="truncate">{item.label}</span>
        </div>

        <div className="flex items-center gap-2 pl-3 shrink-0">
          {item.shortcut && (
            <span className="text-[10px] text-neutral-500 font-mono tracking-tight">
              {item.shortcut}
            </span>
          )}
          {hasSubmenu && (
            <Icon name="chevron" size={10} className="text-neutral-500 shrink-0" />
          )}
        </div>
      </button>

      {/* Render Submenu (Level 2 or 3) */}
      {hasSubmenu && isSubmenuOpen && (
        createPortal(
          <div
            className="fixed z-[10001] bg-[#181818] border border-neutral-700/80 shadow-2xl rounded py-1 min-w-[190px] max-w-[260px] text-neutral-200 select-none animate-in fade-in duration-75"
            style={{ left: submenuPos.left, top: submenuPos.top }}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            {/* Dynamic Full-Width Desktop Handle at Top of Submenu */}
            <SubmenuTearOffHandle
              title={item.label}
              panel={panel}
              gripType={submenuGripType}
              onTearOff={() => onTearOffSubmenu(item)}
            />

            <div className="px-1 py-0.5 space-y-0.5">
              {item.subitems!.map((sub) => (
                <React.Fragment key={sub.id}>
                  {sub.customRender ? (
                    <div className="px-3 py-1.5">{sub.customRender}</div>
                  ) : (
                    <MenuItemRow
                      panel={panel}
                      item={sub}
                      activeSubmenuId={null}
                      onHover={() => {}}
                      onExecute={onExecute}
                      onTearOffSubmenu={onTearOffSubmenu}
                      submenuGripType={submenuGripType}
                      level={level + 1}
                    />
                  )}
                  {sub.dividerAfter && (
                    <div className="my-1 border-b border-neutral-800" />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>,
          document.body
        )
      )}
    </div>
  );
};
