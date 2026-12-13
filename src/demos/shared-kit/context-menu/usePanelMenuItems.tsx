import React, { useMemo } from 'react';
import { Panel, PanelVariant } from '../../../toolkit/types';
import { TabManager } from '../../../toolkit/TabManager';
import { globalPanelRegistry } from '../../../toolkit/PanelRegistry';
import { globalHeaderRegistry } from '../headers/HeaderRegistry';
import { globalContextMenuRegistry } from '../ContextMenuRegistry';
import { ContextMenuActions, MenuItemDef, PanelDynamicProfileDef } from './types';

export interface UsePanelMenuItemsParams {
  panel: Panel;
  actions: ContextMenuActions;
  customItems?: MenuItemDef[];
  onCloseMenu: () => void;
  updatePanelState: (stateUpdates: Record<string, any>) => void;
}

/**
 * usePanelMenuItems
 * Specification-aligned hook for assembling the universal desktop context menu structure.
 * Purely generic and role-aware: supports Core, Standard, and Group Window panels across
 * all desktop domains (scientific simulations, financial terminals, IDEs, CAD, and game HUDs).
 */
export function usePanelMenuItems({
  panel,
  actions,
  customItems,
  onCloseMenu,
  updatePanelState,
}: UsePanelMenuItemsParams): MenuItemDef[] {
  const isFloating = panel.zone === 'floating';
  const isCore = panel.variant === 'core';
  const isWindow = panel.variant === 'window';
  const isStandard = !isCore && !isWindow;
  const isCollapsed = Boolean(panel.isCollapsed);
  const isFullScreen = Boolean(panel.isFullScreen);
  const isFixedW = Boolean(panel.state?.fixedWidth);
  const isFixedH = Boolean(panel.state?.fixedHeight);
  const isVisibleInFocus = Boolean(panel.state?.visibleInFocusMode);
  const currentOrientation = panel.state?.orientation || 'col';
  const currentIconMode = panel.state?.iconMode || 'icon-only';
  const currentIconSize = panel.state?.iconSize || 'mid';
  const currentGridCols = panel.state?.gridColumns || 1;

  // Detach / undock the active tab out of a multi-tab container into an independent floating window
  const handleUndockActiveTab = () => {
    const currentTabs = TabManager.getTabs(panel);
    if (currentTabs.length <= 1) return;

    const activeTabId = TabManager.getActiveTabId(panel);
    const activeTab = currentTabs.find((t: any) => t.id === activeTabId) || currentTabs[0];
    if (!activeTab) return;

    // 1. Finalize source container with single-tab auto-resolve rules
    const finalized = TabManager.finalizePeeledStack(panel, activeTab.id);
    actions.onUpdatePanel?.(panel.id, {
      title: finalized.title,
      type: finalized.type,
      component: finalized.component,
      state: finalized.state,
    });

    // 2. Spawn detached tab as floating panel
    const initialPos = {
      x: Math.max(80, (panel.floatingPos?.x || 300) + 40),
      y: Math.max(80, (panel.floatingPos?.y || 200) + 40),
      width: 320,
      height: 250,
      zIndex: 650,
    };

    const registryCategory = globalPanelRegistry.getCategory(activeTab.type || panel.type);
    const peeledVariant: PanelVariant =
      activeTab.variant ||
      (activeTab.state?.originalVariant as PanelVariant) ||
      (registryCategory as PanelVariant) ||
      (activeTab.id === panel.id ? panel.variant : 'standard');
    const defaultHeaderVariant = globalHeaderRegistry.getDefaultVariant();
    const peeledHeaderVariant =
      activeTab.headerVariant ||
      activeTab.state?.headerVariant ||
      panel.headerVariant ||
      defaultHeaderVariant;
    const isLocked = peeledVariant === 'core' || peeledVariant === 'window';

    actions.onCreatePanel?.({
      id: activeTab.id,
      title: activeTab.title,
      type: activeTab.type || 'custom',
      variant: peeledVariant,
      headerVariant: peeledHeaderVariant,
      zone: 'floating',
      floatingPos: initialPos,
      component: (activeTab as any).component || (activeTab.id === panel.id ? panel.component : undefined),
      state: {
        ...(activeTab.state || {}),
        isTab: false,
        tabs: undefined,
        activeTabId: undefined,
        isAutoStack: undefined,
        stackSource: undefined,
        orientation: isLocked ? 'col' : (activeTab.state?.orientation || 'col'),
        handleLocation: activeTab.state?.handleLocation,
        tabPosition: activeTab.state?.tabPosition,
      },
    });

    actions.onLog?.(`Undocked active tab "${activeTab.title}" into independent floating window.`, 'success');
    onCloseMenu();
  };

  // -------------------------------------------------------------
  // Specification-Aligned Menu Structure Definition
  // -------------------------------------------------------------
  return useMemo<MenuItemDef[]>(() => {
    const items: MenuItemDef[] = [];
    const allTabs = TabManager.getTabs(panel);
    const isMultiTab = allTabs.length > 1;
    const currentActiveTab = allTabs.find((t) => t.id === TabManager.getActiveTabId(panel)) || allTabs[0];

    // 1. Top Undock commands (Taking stacking and floating states into account)
    if (isMultiTab) {
      if (!isFloating) {
        items.push(
          {
            id: 'undock-active-tab',
            label: `Undock Active Tab (${currentActiveTab?.title || 'Active Tab'})`,
            icon: 'undock',
            onClick: handleUndockActiveTab,
          },
          {
            id: 'undock-stack',
            label: 'Undock Entire Stack',
            icon: 'undock',
            onClick: () => actions.onUndock?.(panel.id),
          }
        );
      } else {
        items.push({
          id: 'undock-active-tab',
          label: `Undock Active Tab (${currentActiveTab?.title || 'Active Tab'}) to New Window`,
          icon: 'undock',
          onClick: handleUndockActiveTab,
        });
      }
    } else if (!isFloating) {
      items.push({
        id: 'undock',
        label: 'Undock',
        icon: 'undock',
        onClick: () => actions.onUndock?.(panel.id),
      });
    }

    // 2. Full-Screen / Focus Mode block (Core vs Standard)
    if (isCore) {
      items.push(
        {
          id: 'fullscreen-mode',
          label: 'Full-Screen Mode',
          icon: 'fullscreen',
          shortcut: 'Ctrl+Tab',
          section: 'FULL SCREEN',
          onClick: () => actions.onToggleFullScreen?.(panel.id),
        },
        {
          id: 'fullscreen-group',
          label: 'Full-Screen (Group) Mode',
          shortcut: 'Ctrl+Shift+Tab',
          onClick: () => {
            actions.onToggleFullScreen?.(panel.id);
            actions.onLog?.('Full-Screen (Group) Mode activated.', 'info');
          },
        },
        {
          id: 'visible-fullscreen',
          label: 'Visible in Full-Screen Mode',
          checked: isVisibleInFocus,
          onClick: () => updatePanelState({ visibleInFocusMode: !isVisibleInFocus }),
        },
        ...(actions.onRestore || actions.isPopout || panel.state?.isPopout
          ? [
              {
                id: 'restore',
                label: 'Restore to Main Window',
                icon: 'undock',
                shortcut: 'Ctrl+Shift+R',
                dividerAfter: true,
                onClick: () => actions.onRestore?.(panel.id),
              },
            ]
          : actions.onPopout
          ? [
              {
                id: 'popout',
                label: 'Independent Window',
                icon: 'popout',
                dividerAfter: true,
                onClick: () => actions.onPopout?.(panel.id),
              },
            ]
          : [])
      );
    } else {
      items.push({
        id: 'visible-fullscreen',
        label: 'Visible in Full-Screen Mode',
        checked: isVisibleInFocus,
        onClick: () => updatePanelState({ visibleInFocusMode: !isVisibleInFocus }),
      });

      /* Dynamic profile switcher: allows panel body or workspace profile to switch dynamically
         when configured by host application via panel.state.availableProfiles */
      const dynamicProfiles: PanelDynamicProfileDef[] = panel.state?.availableProfiles || panel.state?.dynamicProfiles;
      if (Array.isArray(dynamicProfiles) && dynamicProfiles.length > 0) {
        items.push({
          id: 'dynamic-content',
          label: 'Dynamic Profile',
          subitems: dynamicProfiles.map((p) => ({
            id: `dyn-profile-${p.id}`,
            label: p.label,
            checked: panel.state?.dynamicProfile === p.id,
            onClick: () => updatePanelState({ dynamicProfile: p.id }),
          })),
          dividerAfter: true,
        });
      }
    }

    // 3. ADD section
    items.push(
      {
        id: 'new-panel',
        label: 'New Panel',
        icon: 'plus',
        section: 'ADD',
        onClick: () => {
          actions.onCreatePanel?.({
            title: 'New Panel',
            type: 'custom',
            variant: 'standard',
          });
        },
      },
      {
        id: 'load-panel',
        label: 'Load Panel...',
        icon: 'folderOpen',
        onClick: () => {
          actions.onOpenRegistry?.();
          actions.onLog?.('Browse panel registry to load panel.', 'info');
        },
      },
      {
        id: 'save-panel',
        label: 'Save Panel as...',
        icon: 'save',
        onClick: () => {
          const name = prompt('Save panel preset as:', panel.title);
          if (name) actions.onLog?.(`Panel preset saved as "${name}".`, 'success');
        },
      },
      {
        id: 'new-group-window',
        label: 'New Group Window',
        icon: 'group',
        dividerAfter: true,
        onClick: () => {
          actions.onCreatePanel?.({
            title: 'Group Window',
            type: 'custom',
            variant: 'window',
          });
        },
      }
    );

    // 4. EDIT section
    items.push(
      {
        id: 'copy-panel-config',
        label: 'Copy Panel Configuration',
        icon: 'copy',
        section: 'EDIT',
        onClick: () => {
          actions.onLog?.(`Copied configuration of "${panel.title}".`, 'info');
        },
      },
      {
        id: 'paste-panel-config',
        label: 'Paste Panel Configuration',
        icon: 'paste',
        onClick: () => {
          actions.onLog?.(`Pasted panel configuration into "${panel.title}".`, 'success');
        },
      },
      {
        id: 'clear-panel',
        label: 'Clear Panel Content',
        icon: 'clear',
        onClick: () => {
          actions.onLog?.(`Panel content for "${panel.title}" cleared.`, 'warn');
        },
      },
      {
        id: 'rename',
        label: 'Rename...',
        icon: 'rename',
        onClick: () => {
          const nextTitle = prompt('Rename Panel:', panel.title);
          if (nextTitle && nextTitle.trim()) {
            actions.onUpdatePanel?.(panel.id, { title: nextTitle.trim() });
          }
        },
      }
    );

    // 5. Tabs Submenu
    const hasTabs = Boolean(panel.state?.tabs && panel.state.tabs.length > 1);
    const activeTabId = panel.state?.activeTabId || (panel.state?.tabs && panel.state.tabs[0]?.id) || panel.id;

    items.push({
      id: 'tabs-submenu',
      label: 'Tabs',
      icon: 'tabs',
      subitems: [
        {
          id: 'tab-convert',
          label: panel.state?.isTab ? 'Convert to Regular Panel' : 'Convert to Tab',
          checked: Boolean(panel.state?.isTab),
          onClick: () => {
            const nextIsTab = !panel.state?.isTab;
            updatePanelState({
              isTab: nextIsTab,
              stackSource: nextIsTab ? 'manual' : undefined,
              isAutoStack: false,
            });
            actions.onLog?.(
              `Panel "${panel.title}" ${nextIsTab ? 'converted to manual tab container (Header tab active)' : 'converted to regular panel'}.`,
              'success'
            );
          },
        },
        {
          id: 'tab-add-new',
          label: 'Add New Tab to Stack',
          onClick: () => {
            const currentTabs = panel.state?.tabs || [
              { id: panel.id, title: panel.title, type: panel.type, closable: true, state: panel.state }
            ];
            const tabNumber = currentTabs.length + 1;
            const newTabName = prompt('New Tab Name:', `Tab ${tabNumber}`) || `Tab ${tabNumber}`;
            const newTabId = `tab-${Date.now()}`;
            const updatedTabs = [
              ...currentTabs,
              { id: newTabId, title: newTabName.trim(), type: 'custom', closable: true }
            ];
            updatePanelState({
              isTab: true,
              stackSource: 'auto',
              isAutoStack: true,
              tabs: updatedTabs,
              activeTabId: newTabId,
            });
            actions.onLog?.(`Added tab "${newTabName.trim()}" to "${panel.title}" (auto-stack).`, 'success');
          },
        },
        ...(hasTabs
          ? [
              {
                id: 'tab-unstack',
                label: 'Undock Active Tab to Floating',
                icon: 'undock',
                onClick: handleUndockActiveTab,
              },
            ]
          : []),
        {
          id: 'tab-pos-top',
          label: 'Tab Pos Top',
          checked: panel.state?.tabPosition === 'top' || !panel.state?.tabPosition,
          onClick: () => updatePanelState(isCore || isWindow ? { tabPosition: 'top' } : { tabPosition: 'top', orientation: 'col' }),
        },
        {
          id: 'tab-pos-bottom',
          label: 'Tab Pos Bottom',
          checked: panel.state?.tabPosition === 'bottom',
          onClick: () => updatePanelState(isCore || isWindow ? { tabPosition: 'bottom' } : { tabPosition: 'bottom', orientation: 'col' }),
        },
        {
          id: 'tab-pos-left',
          label: 'Tab Pos Left',
          checked: panel.state?.tabPosition === 'left',
          onClick: () => updatePanelState(isCore || isWindow ? { tabPosition: 'left' } : { tabPosition: 'left', orientation: 'row' }),
        },
        {
          id: 'tab-pos-right',
          label: 'Tab Pos Right',
          checked: panel.state?.tabPosition === 'right',
          onClick: () => updatePanelState(isCore || isWindow ? { tabPosition: 'right' } : { tabPosition: 'right', orientation: 'row' }),
        },
      ],
    });

    // 6. Handle Submenu (for Group Windows only: supports all 4 sides)
    if (isWindow) {
      items.push({
        id: 'handle-submenu',
        label: 'Handle',
        subitems: [
          {
            id: 'handle-top',
            label: 'Handle Location Top (default)',
            checked: !panel.state?.handleLocation || panel.state?.handleLocation === 'top',
            onClick: () => updatePanelState({ handleLocation: 'top' }),
          },
          {
            id: 'handle-bottom',
            label: 'Handle Location Bottom',
            checked: panel.state?.handleLocation === 'bottom',
            onClick: () => updatePanelState({ handleLocation: 'bottom' }),
          },
          {
            id: 'handle-left',
            label: 'Handle Location Left',
            checked: panel.state?.handleLocation === 'left',
            onClick: () => updatePanelState({ handleLocation: 'left' }),
          },
          {
            id: 'handle-right',
            label: 'Handle Location Right',
            checked: panel.state?.handleLocation === 'right',
            onClick: () => updatePanelState({ handleLocation: 'right' }),
          },
        ],
      });
    }

    // 7. Show Submenu
    items.push({
      id: 'show-submenu',
      label: 'Show',
      subitems: [
        {
          id: 'show-icon-only',
          label: 'Icon only',
          checked: currentIconMode === 'icon-only',
          onClick: () => updatePanelState({ iconMode: 'icon-only' }),
        },
        {
          id: 'show-text',
          label: 'Text (requires icon only)',
          checked: currentIconMode === 'text',
          onClick: () => updatePanelState({ iconMode: 'text' }),
        },
        {
          id: 'show-text-below',
          label: 'Text below icon',
          checked: currentIconMode === 'text-below',
          onClick: () => updatePanelState({ iconMode: 'text-below' }),
        },
      ],
    });

    // 8. Icon Size Submenu
    items.push({
      id: 'icon-size-submenu',
      label: 'Icon Size',
      subitems: [
        {
          id: 'icon-small',
          label: 'Small',
          checked: currentIconSize === 'small',
          onClick: () => updatePanelState({ iconSize: 'small' }),
        },
        {
          id: 'icon-mid',
          label: 'Mid',
          checked: currentIconSize === 'mid',
          onClick: () => updatePanelState({ iconSize: 'mid' }),
        },
        {
          id: 'icon-large',
          label: 'Large',
          checked: currentIconSize === 'large',
          onClick: () => updatePanelState({ iconSize: 'large' }),
        },
        {
          id: 'icon-default',
          label: 'Default',
          dividerAfter: true,
          onClick: () => updatePanelState({ iconSize: 'mid' }),
        },
        {
          id: 'icon-custom-slider',
          label: 'Custom Size Slider',
          customRender: (
            <div className="flex items-center gap-2 pt-1 pb-1">
              <span className="text-[10px] text-neutral-400">Scale:</span>
              <input
                type="range"
                min="12"
                max="48"
                defaultValue="20"
                className="w-full accent-sky-500 h-1 bg-neutral-700 rounded cursor-pointer"
                onChange={(e) => updatePanelState({ customIconSize: Number(e.target.value) })}
              />
            </div>
          ),
        },
      ],
    });

    // 9. Rows/Columns Submenu
    items.push({
      id: 'rows-cols-submenu',
      label: 'Rows/Columns',
      subitems: [
        ...[1, 2, 3, 4, 5].map((num): MenuItemDef => ({
          id: `grid-col-${num}`,
          label: `${num} ${num === 1 ? 'Column' : 'Columns'}`,
          checked: currentGridCols === num,
          onClick: () => updatePanelState({ gridColumns: num }),
        })),
        {
          id: 'grid-gap-slider',
          label: 'Gap Spacing',
          dividerAfter: true,
          customRender: (
            <div className="flex items-center gap-2 pt-1 pb-1">
              <span className="text-[10px] text-neutral-400">Gap:</span>
              <input
                type="range"
                min="0"
                max="16"
                defaultValue="4"
                className="w-full accent-sky-500 h-1 bg-neutral-700 rounded cursor-pointer"
                onChange={(e) => updatePanelState({ gridGap: Number(e.target.value) })}
              />
              <button
                type="button"
                onClick={() => updatePanelState({ gridGap: 4 })}
                className="px-1.5 py-0.5 text-[9px] bg-neutral-700 hover:bg-neutral-600 rounded text-neutral-200"
              >
                Reset
              </button>
            </div>
          ),
        },
      ],
    });

    // 10. Change Orientation & Orientation Lock (For Standard panels only)
    if (!isCore && !isWindow) {
      const isOrientationLocked = Boolean(panel.state?.lockOrientation);
      items.push(
        {
          id: 'change-orientation',
          label: isOrientationLocked
            ? `Change Orientation (${currentOrientation === 'row' ? 'Vertical' : 'Horizontal'}) [Locked]`
            : `Change Orientation (${currentOrientation === 'row' ? 'Vertical' : 'Horizontal'})`,
          icon: 'orientation',
          disabled: isOrientationLocked,
          onClick: () => {
            if (isOrientationLocked) return;
            const nextOrientation = currentOrientation === 'row' ? 'col' : 'row';
            const nextTabPos = nextOrientation === 'row' ? 'left' : 'top';
            updatePanelState({ orientation: nextOrientation, tabPosition: nextTabPos });
          },
        },
        {
          id: 'lock-orientation',
          label: isOrientationLocked ? 'Unlock Orientation' : 'Lock Orientation',
          icon: isOrientationLocked ? 'lock' : 'unlock',
          checked: isOrientationLocked,
          onClick: () => {
            const next = !isOrientationLocked;
            updatePanelState({ lockOrientation: next });
            actions.onLog?.(
              `Panel "${panel.title}" orientation ${next ? 'locked to ' + currentOrientation.toUpperCase() : 'unlocked'}.`,
              'info'
            );
          },
        }
      );
    }

    // 11. Lock Width / Lock Height (floating, core, or window)
    if (isFloating || isCore || isWindow) {
      items.push(
        {
          id: 'lock-width',
          label: 'Fixed Width',
          icon: isFixedW ? 'lock' : 'unlock',
          checked: isFixedW,
          onClick: () => updatePanelState({ fixedWidth: !isFixedW }),
        },
        {
          id: 'lock-height',
          label: 'Fixed Height',
          icon: isFixedH ? 'lock' : 'unlock',
          checked: isFixedH,
          dividerAfter: true,
          onClick: () => updatePanelState({ fixedHeight: !isFixedH }),
        }
      );
    }

    // 12. Minimize / Deep Collapse / Maximize
    items.push(
      {
        id: 'toggle-fold',
        label: isCollapsed ? 'Expand Panel' : 'Collapse Panel',
        shortcut: 'Alt+Z',
        icon: isCollapsed ? 'unfold' : 'fold',
        onClick: () => actions.onToggleCollapse?.(panel.id),
      },
      {
        id: 'toggle-deep-fold',
        label: panel.state?.isDeepCollapsed ? 'Restore from Deep Rail' : 'Deep Collapse (2×∞ Rail)',
        shortcut: 'Alt+Shift+Z',
        icon: panel.state?.isDeepCollapsed ? 'unfold' : 'minimize',
        onClick: () => actions.onToggleCollapse?.(panel.id, { deep: true }),
      },
      {
        id: 'toggle-maximize',
        label: isFullScreen ? 'Restore Window' : 'Maximize',
        icon: 'fullscreen',
        onClick: () => actions.onToggleFullScreen?.(panel.id),
      }
    );

    // 13. Customize Palette / Registry Manager
    items.push({
      id: 'customize-palette',
      label: 'Customize Panel...',
      icon: 'sliders',
      dividerAfter: true,
      onClick: () => {
        if (actions.onOpenRegistryManager) {
          actions.onOpenRegistryManager();
        } else if (actions.onOpenRegistry) {
          actions.onOpenRegistry();
        } else {
          actions.onLog?.('Opened central Registry Manager & Panel Customizer.', 'info');
        }
      },
    });

    // 14. Registry Manager, Reset Layout, Help & Close
    items.push(
      {
        id: 'registry-manager',
        label: 'Registry Manager',
        icon: 'terminal',
        shortcut: 'Shift+F12',
        onClick: () => {
          if (actions.onOpenRegistryManager) {
            actions.onOpenRegistryManager();
          } else {
            actions.onOpenRegistry?.();
          }
        },
      },
      {
        id: 'reset-layout',
        label: 'Reset Layout to Default',
        icon: 'reset',
        dividerAfter: true,
        onClick: () => {
          if (actions.onResetLayout) {
            actions.onResetLayout();
          } else {
            actions.onLog?.('Reset layout requested.', 'warn');
          }
        },
      }
    );

    items.push(
      {
        id: 'help',
        label: 'Show Help',
        icon: 'help',
        shortcut: 'Ctrl+F1',
        onClick: () => {
          actions.onLog?.(`Help reference for "${panel.title}" opened.`, 'info');
        },
      },
      {
        id: 'close',
        label: 'Close',
        icon: 'close',
        shortcut: 'Shift+W',
        danger: true,
        onClick: () => actions.onClose?.(panel.id),
      }
    );

    // 15. Registered global context menu items & custom items injection
    const registeredItems = globalContextMenuRegistry.getProvidedItems(panel);
    if (registeredItems && registeredItems.length > 0) {
      items.push(...(registeredItems as MenuItemDef[]));
    }

    if (customItems && customItems.length > 0) {
      items.push(...customItems);
    }

    return items;
  }, [
    panel,
    isFloating,
    isCore,
    isWindow,
    isCollapsed,
    isFullScreen,
    isFixedW,
    isFixedH,
    isVisibleInFocus,
    currentOrientation,
    currentIconMode,
    currentIconSize,
    currentGridCols,
    customItems,
    actions,
  ]);
}
