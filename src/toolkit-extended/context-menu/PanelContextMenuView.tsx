import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../iconRegistry';
import { SubmenuPaletteBody } from '../SubmenuPaletteBody';
import { globalContextMenuRegistry } from '../ContextMenuRegistry';
import { MenuItemDef, PanelContextMenuProps } from './types';
import { MenuItemRow } from './MenuItemRow';
import { usePanelMenuItems } from './usePanelMenuItems';

/**
 * Desktop Context Menu with Fuzzy Search, Role-Aware Items,
 * Multi-Level Submenus, and Submenu Tear-Off Cloning.
 */
export const PanelContextMenuView: React.FC<PanelContextMenuProps> = ({
  panel,
  x: initialX,
  y: initialY,
  actions,
  onCloseMenu,
  customItems,
  submenuGripType,
  defaultTearOffVariant,
  defaultTearOffHeaderVariant,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: initialX, y: initialY });
  const [activeSubmenuId, setActiveSubmenuId] = useState<string | null>(null);

  const effectiveGripType = submenuGripType || globalContextMenuRegistry.getDefaultGripType();
  const effectiveDefaultVariant = defaultTearOffVariant || globalContextMenuRegistry.getDefaultVariant();
  const effectiveDefaultHeaderVariant = defaultTearOffHeaderVariant || globalContextMenuRegistry.getDefaultHeaderVariant();

  const isCore = panel.variant === 'core';
  const isWindow = panel.variant === 'window';

  // Viewport clamping on initial render
  useEffect(() => {
    const menuWidth = 230;
    const menuHeight = 440;
    const screenW = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const screenH = typeof window !== 'undefined' ? window.innerHeight : 800;

    const clampedX = Math.max(8, Math.min(screenW - menuWidth - 8, initialX));
    const clampedY = Math.max(8, Math.min(screenH - menuHeight - 8, initialY));
    setPos({ x: clampedX, y: clampedY });
  }, [initialX, initialY]);

  // Focus search input automatically on open
  useEffect(() => {
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 20);
    return () => clearTimeout(timer);
  }, []);

  // Keyboard navigation & dismissal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (searchQuery) {
          setSearchQuery('');
        } else {
          onCloseMenu();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchQuery, onCloseMenu]);

  // Trigger panel state updates cleanly
  const updatePanelState = (stateUpdates: Record<string, any>) => {
    // Invariant: Core Panels and Group Window Panels never allow orientation changes by design.
    // They are strictly locked to vertical column flexbox layout pointing up.
    if (isCore || isWindow) {
      if (stateUpdates.orientation && stateUpdates.orientation !== 'col') {
        stateUpdates.orientation = 'col';
      }
      if (stateUpdates.tabPosition === 'left' || stateUpdates.tabPosition === 'right') {
        stateUpdates.tabPosition = 'top';
      }
      if (stateUpdates.handleLocation === 'left' || stateUpdates.handleLocation === 'right') {
        stateUpdates.handleLocation = 'top';
      }
    }

    let floatingPosUpdates: any = undefined;
    if (stateUpdates.orientation && panel.floatingPos) {
      const currentIsRow = panel.state?.orientation === 'row';
      const targetIsRow = stateUpdates.orientation === 'row';
      if (currentIsRow !== targetIsRow) {
        const { x, y, width = 200, height = 200, zIndex } = panel.floatingPos;
        if ((targetIsRow && width < height) || (!targetIsRow && width > height)) {
          floatingPosUpdates = {
            x,
            y,
            width: height,
            height: width,
            zIndex,
          };
        }
      }
    }

    actions.onUpdatePanel?.(panel.id, {
      ...(floatingPosUpdates ? { floatingPos: floatingPosUpdates } : {}),
      state: {
        ...panel.state,
        ...stateUpdates,
      },
    });
  };

  // Tear off submenu into an independent floating tool palette
  // Resolves to app Standard Panel ('standard') with host app header variant (e.g., 'unified') by default,
  // while faithfully reproducing the submenu's items via SubmenuPaletteBody.
  const handleTearOffSubmenu = (parentItem: MenuItemDef) => {
    const subitems = parentItem.subitems || [];
    const tearOffTitle = `${panel.title} - ${parentItem.label}`;
    const initialZ = 700;
    const targetVariant = parentItem.tearOffVariant || effectiveDefaultVariant;
    const targetHeaderVariant = parentItem.tearOffHeaderVariant || effectiveDefaultHeaderVariant;
    const targetOrientation = parentItem.tearOffOrientation || 'col';
    const isRowLayout = targetOrientation === 'row';

    // Compute tailored palette dimensions based on layout orientation and item count
    const initialWidth = isRowLayout
      ? Math.max(220, Math.min(600, subitems.length * 110 + 40))
      : 240;
    const initialHeight = isRowLayout
      ? 110
      : Math.min(420, Math.max(150, subitems.length * 36 + 65));

    if (actions.onCreatePanel) {
      actions.onCreatePanel({
        title: tearOffTitle,
        type: 'submenu-palette',
        variant: targetVariant,
        headerVariant: targetHeaderVariant,
        zone: 'floating',
        floatingPos: {
          x: Math.max(50, pos.x + 30),
          y: Math.max(50, pos.y + 30),
          width: initialWidth,
          height: initialHeight,
          zIndex: initialZ,
        },
        state: {
          orientation: targetOrientation,
          clonedFromSubmenu: parentItem.label,
          sourcePanelId: panel.id,
        },
        // Component injection slot model: faithfully reproduces submenu items
        component: (
          <SubmenuPaletteBody
            items={subitems}
            title={parentItem.label}
            orientation={targetOrientation}
            onLog={actions.onLog}
          />
        ),
      });

      actions.onLog?.(`Submenu "${parentItem.label}" cloned into floating ${targetVariant} panel.`, 'success');
    }
    onCloseMenu();
  };

  // Assembles the complete generic, specification-aligned menu item list
  const menuItems = usePanelMenuItems({
    panel,
    actions,
    customItems,
    onCloseMenu,
    updatePanelState,
  });

  // -------------------------------------------------------------
  // Fast Fuzzy Search Filter
  // -------------------------------------------------------------
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return menuItems;

    const query = searchQuery.toLowerCase().trim();
    const results: MenuItemDef[] = [];

    const searchBranch = (list: MenuItemDef[], breadcrumb = '') => {
      for (const it of list) {
        const fullLabel = breadcrumb ? `${breadcrumb} > ${it.label}` : it.label;
        if (
          it.label.toLowerCase().includes(query) ||
          fullLabel.toLowerCase().includes(query) ||
          (it.shortcut && it.shortcut.toLowerCase().includes(query))
        ) {
          results.push({
            ...it,
            label: fullLabel,
            subitems: undefined, // Flatten for instant access
          });
        }
        if (it.subitems && it.subitems.length > 0) {
          searchBranch(it.subitems, it.label);
        }
      }
    };

    searchBranch(menuItems);
    return results;
  }, [menuItems, searchQuery]);

  const handleExecute = (item: MenuItemDef) => {
    if (item.onClick) {
      item.onClick();
    }
    onCloseMenu();
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      {/* Backdrop for outside click dismissal */}
      <div
        className="fixed inset-0 z-[9998]"
        onPointerDown={(e) => {
          e.stopPropagation();
          onCloseMenu();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onCloseMenu();
        }}
      />

      {/* Main Context Menu Container */}
      <div
        ref={menuRef}
        role="menu"
        aria-label="Panel Context Menu"
        className="fixed z-[9999] bg-[#1a1a1a] border border-neutral-700/80 shadow-2xl rounded-md py-1.5 text-xs text-neutral-200 select-none animate-in fade-in zoom-in-95 duration-75 min-w-[215px] max-w-[280px]"
        style={{ top: pos.y, left: pos.x }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Fast Fuzzy Search Input (Auto-Active on Open) */}
        <div className="px-2 pt-0.5 pb-1.5 border-b border-neutral-800">
          <div className="relative flex items-center">
            <Icon name="search" size={12} className="absolute left-2 text-neutral-500 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredItems.length > 0) {
                  e.preventDefault();
                  handleExecute(filteredItems[0]);
                }
              }}
              placeholder="Search actions..."
              className="w-full bg-[#111] border border-neutral-700/60 rounded px-2 py-1 pl-6 text-[11px] text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-sky-500/80 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 text-neutral-400 hover:text-white"
              >
                <Icon name="close" size={10} />
              </button>
            )}
          </div>
        </div>

        {/* Menu Items List */}
        <div className="max-h-[380px] overflow-y-auto px-1 py-1 space-y-0.5">
          {filteredItems.length === 0 ? (
            <div className="px-3 py-3 text-center text-[11px] text-neutral-500">
              No matching actions found.
            </div>
          ) : (
            filteredItems.map((item) => (
              <React.Fragment key={item.id}>
                {/* Section Header (Image 1, 3 style) */}
                {item.section && !searchQuery && (
                  <div className="px-3 pt-2 pb-0.5 text-[9px] font-bold uppercase tracking-wider text-neutral-500 select-none">
                    {item.section}
                  </div>
                )}

                <MenuItemRow
                  panel={panel}
                  item={item}
                  activeSubmenuId={activeSubmenuId}
                  onHover={(id) => setActiveSubmenuId(id)}
                  onExecute={handleExecute}
                  onTearOffSubmenu={handleTearOffSubmenu}
                  submenuGripType={effectiveGripType}
                />

                {item.dividerAfter && !searchQuery && (
                  <div className="my-1 border-b border-neutral-800" />
                )}
              </React.Fragment>
            ))
          )}
        </div>
      </div>
    </>,
    document.body
  );
};
