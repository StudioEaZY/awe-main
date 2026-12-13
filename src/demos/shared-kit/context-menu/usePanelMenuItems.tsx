import React, { useMemo, useState } from 'react';
import { globalDynamicProfileRegistry } from '../../../../packages/awe-core/src/registries/DynamicContentEngine';
import { Panel, PanelVariant } from '../../../toolkit/types';
import { TabManager } from '../../../toolkit/TabManager';
import { globalPanelRegistry } from '../../../toolkit/PanelRegistry';
import { globalHeaderRegistry } from '../headers/HeaderRegistry';
import { globalContextMenuRegistry } from '../ContextMenuRegistry';
import { deletePanelPreset, listPanelPresets, savePanelPreset } from '../persistence/PanelPresetStore';
import { ContextMenuActions, MenuItemDef } from './types';

export interface UsePanelMenuItemsParams {
  panel: Panel;
  actions: ContextMenuActions;
  customItems?: MenuItemDef[];
  onCloseMenu: () => void;
  updatePanelState: (stateUpdates: Record<string, any>) => void;
}

/**
 * usePanelMenuItems
 * Role-aware context menu builder for Core, Standard, and Group Window panels.
 * Free of no-op stubs: every action maps cleanly to layout controls, presets,
 * dynamic standard-panel profiles, contextual help, or registry management.
 */
export function usePanelMenuItems({
  panel,
  actions,
  customItems,
  onCloseMenu,
  updatePanelState,
}: UsePanelMenuItemsParams): MenuItemDef[] {
  const [presetRev, setPresetRev] = useState(0);
  const isFloating = panel.zone === 'floating';
  const isCore = panel.variant === 'core';
  const isWindow = panel.variant === 'window';
  const isStandard = !isCore && !isWindow;
  const isCollapsed = Boolean(panel.isCollapsed);
  const isFullScreen = Boolean(panel.isFullScreen);
  const isFixedW = Boolean(panel.state?.fixedWidth);
  const isFixedH = Boolean(panel.state?.fixedHeight);
  const isVisibleInFocus = isFloating
    ? panel.state?.visibleInFocusMode !== false
    : Boolean(panel.state?.visibleInFocusMode);
  const currentOrientation = panel.state?.orientation || 'col';

  const handleUndockActiveTab = () => {
    const currentTabs = TabManager.getTabs(panel);
    if (currentTabs.length <= 1) return;

    const activeTabId = TabManager.getActiveTabId(panel);
    const activeTab = currentTabs.find((t: any) => t.id === activeTabId) || currentTabs[0];
    if (!activeTab) return;

    const finalized = TabManager.finalizePeeledStack(panel, activeTab.id);
    actions.onUpdatePanel?.(panel.id, {
      title: finalized.title,
      type: finalized.type,
      component: finalized.component,
      state: finalized.state,
    });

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

  return useMemo<MenuItemDef[]>(() => {
    const items: MenuItemDef[] = [];
    const allTabs = TabManager.getTabs(panel);
    const isMultiTab = allTabs.length > 1;
    const currentActiveTab = allTabs.find((t) => t.id === TabManager.getActiveTabId(panel)) || allTabs[0];

    // 1. Undock commands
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

    // 2. Non-destructive Full-Screen / Visibility / Popout block (all roles, with Window special treatment)
    items.push(
      {
        id: 'fullscreen-mode',
        label: isFullScreen
          ? isWindow
            ? 'Exit Full-Screen Window'
            : 'Exit Full-Screen'
          : isWindow
            ? 'Full-Screen Window'
            : 'Full-Screen Mode',
        icon: isFullScreen ? 'unfullscreen' : 'fullscreen',
        shortcut: 'Ctrl+Tab',
        section: 'FULL SCREEN',
        checked: isFullScreen,
        onClick: () => actions.onToggleFullScreen?.(panel.id),
      },
      {
        id: 'visible-fullscreen',
        label: 'Visible in Full-Screen Mode',
        checked: isVisibleInFocus,
        onClick: () => {
          const next = !isVisibleInFocus;
          updatePanelState({ visibleInFocusMode: next });
        },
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
                label: 'Pop Out to Window',
                icon: 'popout',
                dividerAfter: true,
                onClick: () => actions.onPopout?.(panel.id),
              },
            ]
          : [])
    );

    // 3. Standard-only Dynamic Reactive Profile selector
    if (isStandard) {
      const profiles = globalDynamicProfileRegistry.getAll();
      if (profiles.length > 0) {
        const activeDynId = panel.state?.dynamicProfileId as string | undefined;
        items.push({
          id: 'dynamic-profile-submenu',
          label: 'Dynamic Profile',
          icon: 'sliders',
          dividerAfter: true,
          subitems: [
            {
              id: 'dyn-profile-none',
              label: 'None (Static)',
              checked: !activeDynId,
              onClick: () => updatePanelState({ dynamicProfileId: undefined }),
            },
            ...profiles.map((prof) => ({
              id: `dyn-profile-${prof.id}`,
              label: prof.label,
              checked: activeDynId === prof.id,
              onClick: () => {
                updatePanelState({ dynamicProfileId: prof.id });
                actions.onLog?.(`Bound "${panel.title}" to dynamic profile "${prof.label}".`, 'success');
              },
            })),
          ],
        });
      }
    }

    // 4. ADD & PANEL PRESETS section
    const savedPresets = listPanelPresets();
    const loadSubitems: MenuItemDef[] =
      savedPresets.length === 0
        ? [
            {
              id: 'no-presets',
              label: 'No saved presets yet',
              disabled: true,
            },
          ]
        : savedPresets.flatMap((preset): MenuItemDef[] => {
            const sub: MenuItemDef[] = [
              {
                id: `preset-spawn-${preset.id}`,
                label: 'Spawn New Panel',
                icon: 'plus',
                onClick: () => {
                  actions.onCreatePanel?.({
                    title: preset.name,
                    type: preset.type,
                    variant: preset.variant,
                    headerVariant: preset.headerVariant,
                    floatingPos: preset.floatingPos ? { ...preset.floatingPos, x: 180, y: 120 } : undefined,
                    state: preset.state,
                  });
                  actions.onLog?.(`Spawned panel from preset "${preset.name}".`, 'success');
                },
              },
            ];
            if (isStandard && preset.type === panel.type) {
              sub.push({
                id: `preset-apply-${preset.id}`,
                label: 'Apply to Current Panel',
                icon: 'check',
                onClick: () => {
                  actions.onUpdatePanel?.(panel.id, {
                    title: preset.name,
                    headerVariant: preset.headerVariant ?? panel.headerVariant,
                    state: { ...panel.state, ...preset.state },
                  });
                  actions.onLog?.(`Applied preset "${preset.name}" to "${panel.title}".`, 'success');
                },
              });
            }
            sub.push({
              id: `preset-del-${preset.id}`,
              label: 'Delete Preset',
              icon: 'close',
              danger: true,
              onClick: () => {
                deletePanelPreset(preset.id);
                setPresetRev((r) => r + 1);
                actions.onLog?.(`Deleted preset "${preset.name}".`, 'warn');
              },
            });
            return [
              {
                id: `preset-${preset.id}`,
                label: `${preset.name} (${preset.type})`,
                subitems: sub,
              },
            ];
          });

    items.push(
      {
        id: 'new-panel',
        label: 'New Panel',
        icon: 'plus',
        section: 'ADD & PRESETS',
        onClick: () => {
          actions.onCreatePanel?.({
            title: 'New Panel',
            type: 'custom',
            variant: 'standard',
          });
        },
      },
      {
        id: 'new-group-window',
        label: 'New Group Window',
        icon: 'group',
        onClick: () => {
          actions.onCreatePanel?.({
            title: 'Group Window',
            type: 'custom',
            variant: 'window',
          });
        },
      },
      {
        id: 'save-panel-preset',
        label: 'Save Panel Preset...',
        icon: 'save',
        onClick: () => {
          const name = prompt('Save panel preset as:', panel.title);
          if (name && name.trim()) {
            const saved = savePanelPreset(name, panel);
            setPresetRev((r) => r + 1);
            actions.onLog?.(`Saved preset "${saved.name}".`, 'success');
          }
        },
      },
      {
        id: 'load-panel-preset',
        label: `Load Panel Preset (${savedPresets.length})`,
        icon: 'folderOpen',
        dividerAfter: true,
        subitems: loadSubitems,
      }
    );

    // 5. EDIT section (real Rename only)
    items.push({
      id: 'rename',
      label: 'Rename...',
      icon: 'rename',
      section: 'EDIT',
      onClick: () => {
        const nextTitle = prompt('Rename Panel:', panel.title);
        if (nextTitle && nextTitle.trim()) {
          actions.onUpdatePanel?.(panel.id, { title: nextTitle.trim() });
        }
      },
    });

    // 6. Tabs Submenu
    const hasTabs = Boolean(panel.state?.tabs && panel.state.tabs.length > 1);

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
              `Panel "${panel.title}" ${nextIsTab ? 'converted to tab container' : 'converted to regular panel'}.`,
              'success'
            );
          },
        },
        {
          id: 'tab-add-new',
          label: 'Add New Tab to Stack',
          onClick: () => {
            const currentTabs = panel.state?.tabs || [
              { id: panel.id, title: panel.title, type: panel.type, closable: true, state: panel.state },
            ];
            const tabNumber = currentTabs.length + 1;
            const newTabName = prompt('New Tab Name:', `Tab ${tabNumber}`) || `Tab ${tabNumber}`;
            const newTabId = `tab-${Date.now()}`;
            const updatedTabs = [
              ...currentTabs,
              { id: newTabId, title: newTabName.trim(), type: 'custom', closable: true },
            ];
            updatePanelState({
              isTab: true,
              stackSource: 'auto',
              isAutoStack: true,
              tabs: updatedTabs,
              activeTabId: newTabId,
            });
            actions.onLog?.(`Added tab "${newTabName.trim()}" to "${panel.title}".`, 'success');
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

    // 7. Handle Submenu (for Group Windows only)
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

    // 8. Change Orientation & Orientation Lock (Standard panels only)
    if (isStandard) {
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

    // 9. Fixed Width / Fixed Height (enforced on both floating AND docked panels)
    items.push(
      {
        id: 'lock-width',
        label: 'Fixed Width',
        icon: isFixedW ? 'lock' : 'unlock',
        checked: isFixedW,
        onClick: () =>
          updatePanelState(
            isFixedW ? { fixedWidth: false, fixedWidthPx: undefined } : { fixedWidth: true }
          ),
      },
      {
        id: 'lock-height',
        label: 'Fixed Height',
        icon: isFixedH ? 'lock' : 'unlock',
        checked: isFixedH,
        dividerAfter: true,
        onClick: () =>
          updatePanelState(
            isFixedH ? { fixedHeight: false, fixedHeightPx: undefined } : { fixedHeight: true }
          ),
      }
    );

    // 10. Collapse & Deep Collapse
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
        dividerAfter: true,
        onClick: () => actions.onToggleCollapse?.(panel.id, { deep: true }),
      }
    );

    // 11. Registry Manager, Reset Layout, Contextual Help & Close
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
      },
      {
        id: 'help',
        label: 'Show Help',
        icon: 'help',
        shortcut: 'Ctrl+F1',
        onClick: () => {
          if (actions.onHelp) {
            actions.onHelp(panel);
          } else {
            actions.onLog?.(`No contextual help handler registered for "${panel.title}".`, 'info');
          }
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

    // 12. Registered global context menu items & custom app items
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
    isStandard,
    isCollapsed,
    isFullScreen,
    isFixedW,
    isFixedH,
    isVisibleInFocus,
    currentOrientation,
    presetRev,
    customItems,
    actions,
  ]);
}
