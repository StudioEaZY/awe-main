import { Panel, PanelVariant } from './types';
import { EventBus } from './EventBus';

export const globalTabEventBus = new EventBus();

export interface TabItem {
  id: string;
  title: string;
  type?: string;
  variant?: PanelVariant;
  headerVariant?: string;
  closable?: boolean;
  state?: any;
}

/**
 * Pure deterministic array reordering (Zig-style zero-magic, pure mathematical shift).
 */
export function reorderTabArray<T>(list: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex < 0 || fromIndex >= list.length) return list.slice();
  if (toIndex < 0 || toIndex >= list.length) return list.slice();
  if (fromIndex === toIndex) return list.slice();

  const next = list.slice();
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
}

/**
 * TabManager (Baremetal Core Layout Engine)
 * Manages tab collection resolution, left/right drag reordering,
 * active tab switching, and stack/unstack operations.
 */
export class TabManager {
  /**
   * Resolves the list of tabs for a panel.
   * If panel has explicit state.tabs, returns them.
   * If panel is marked as a single tab (state.isTab), returns a 1-item tab list.
   */
  public static getTabs(panel: Panel): TabItem[] {
    if (panel.state?.tabs && Array.isArray(panel.state.tabs) && panel.state.tabs.length > 0) {
      return panel.state.tabs;
    }
    if (panel.state?.isTab) {
      return [
        {
          id: panel.id,
          title: panel.title,
          type: panel.type,
          variant: panel.variant,
          headerVariant: panel.headerVariant,
          closable: true,
          state: panel.state,
        },
      ];
    }
    return [];
  }

  /**
   * Resolves the active tab ID for a panel.
   */
  public static getActiveTabId(panel: Panel): string {
    if (panel.state?.activeTabId) {
      return panel.state.activeTabId;
    }
    const tabs = this.getTabs(panel);
    return tabs[0]?.id || panel.id;
  }

  /**
   * Performs drag-and-drop tab reordering within the tab strip.
   * Updates panel state in place and in AweStore without full layout cascades.
   */
  public static reorder(
    panel: Panel,
    fromIndex: number,
    toIndex: number,
    onUpdate?: (panelId: string, updates: Partial<Panel>) => void
  ): TabItem[] {
    const currentTabs = this.getTabs(panel);
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return currentTabs;

    const reordered = reorderTabArray(currentTabs, fromIndex, toIndex);

    const updates: Partial<Panel> = {
      state: {
        ...panel.state,
        tabs: reordered,
      },
    };

    // Call workspace updater if provided
    if (onUpdate) {
      onUpdate(panel.id, updates);
    }

    return reordered;
  }

  /**
   * Switches the currently active tab inside a stacked panel.
   */
  public static setActiveTab(
    panel: Panel,
    tabId: string,
    onUpdate?: (panelId: string, updates: Partial<Panel>) => void
  ) {
    if (!panel.state) {
      panel.state = {};
    }
    panel.state.activeTabId = tabId;

    const updates: Partial<Panel> = {
      state: {
        ...panel.state,
        activeTabId: tabId,
      },
    };

    globalTabEventBus.publish({
      type: 'tab:changed',
      payload: { panelId: panel.id, activeTabId: tabId },
      sourcePanelId: panel.id,
    });

    if (onUpdate) {
      onUpdate(panel.id, updates);
    }
  }

  /**
   * Closes a tab from a stacked panel.
   * When reduced to 1 remaining tab on an auto-promoted stack, immediately reverts to a regular
   * non-tabbed panel if floating, or sets `pendingAutoResolveOnFloat` so it reverts when undocked later.
   */
  public static closeTab(
    panel: Panel,
    tabId: string,
    onUpdate?: (panelId: string, updates: Partial<Panel>) => void
  ) {
    const tabs = this.getTabs(panel);
    const filtered = tabs.filter((t) => t.id !== tabId);

    let nextActiveId = panel.state?.activeTabId;
    if (nextActiveId === tabId) {
      nextActiveId = filtered[0]?.id || '';
    }

    const isManual = panel.state?.stackSource === 'manual';
    const isFloating = panel.zone === 'floating' || Boolean(panel.floatingPos);
    const shouldAutoRevert = Boolean(
      !isManual && (panel.state?.autoPromotedTabStrip || panel.state?.isAutoStack)
    );

    if (filtered.length === 1 && shouldAutoRevert) {
      if (isFloating) {
        const remainingTab = filtered[0];
        const remainingVariant: PanelVariant =
          remainingTab.variant ||
          (remainingTab.state?.originalVariant as PanelVariant) ||
          panel.variant ||
          'standard';
        const remainingHeader =
          remainingTab.headerVariant ||
          remainingTab.state?.headerVariant ||
          panel.headerVariant;

        if (!panel.state) panel.state = {};
        const cleanedState = {
          ...panel.state,
          ...(remainingTab.state || {}),
          isTab: false,
          tabs: undefined,
          activeTabId: undefined,
          stackSource: undefined,
          isAutoStack: undefined,
          autoPromotedTabStrip: undefined,
          pendingAutoResolveOnFloat: undefined,
          orientation:
            remainingVariant === 'core' || remainingVariant === 'window'
              ? 'col'
              : remainingTab.state?.orientation ?? panel.state?.orientation,
        };
        panel.state = cleanedState;

        globalTabEventBus.publish({
          type: 'tab:closed',
          payload: { panelId: panel.id, closedTabId: tabId, activeTabId: remainingTab.id },
          sourcePanelId: panel.id,
        });

        if (onUpdate) {
          onUpdate(panel.id, {
            title: remainingTab.title || panel.title,
            type: remainingTab.type || panel.type,
            variant: remainingVariant,
            headerVariant: remainingHeader,
            component: (remainingTab as any).component || panel.component,
            state: cleanedState,
          });
        }
        return;
      }

      if (!panel.state) panel.state = {};
      const nextState = {
        ...panel.state,
        tabs: filtered,
        activeTabId: nextActiveId,
        isTab: true,
        pendingAutoResolveOnFloat: true,
      };
      panel.state = nextState;

      globalTabEventBus.publish({
        type: 'tab:closed',
        payload: { panelId: panel.id, closedTabId: tabId, activeTabId: nextActiveId },
        sourcePanelId: panel.id,
      });

      if (onUpdate) {
        onUpdate(panel.id, { state: nextState });
      }
      return;
    }

    if (!panel.state) {
      panel.state = {};
    }
    panel.state.tabs = filtered;
    panel.state.activeTabId = nextActiveId;
    panel.state.isTab = filtered.length > 0;

    const updates: Partial<Panel> = {
      state: {
        ...panel.state,
        tabs: filtered,
        activeTabId: nextActiveId,
        isTab: filtered.length > 0,
      },
    };

    globalTabEventBus.publish({
      type: 'tab:closed',
      payload: { panelId: panel.id, closedTabId: tabId, activeTabId: nextActiveId },
      sourcePanelId: panel.id,
    });

    if (onUpdate) {
      onUpdate(panel.id, updates);
    }
  }

  /**
   * Stacks a source panel into a target panel, creating or expanding a tab strip.
   */
  public static stackPanels(
    targetPanel: Panel,
    sourcePanel: Panel,
    onUpdate?: (panelId: string, updates: Partial<Panel>) => void,
    onCloseSource?: (sourceId: string) => void,
    targetIndex?: number
  ) {
    const existingTabs = this.getTabs(targetPanel);
    const targetTab: TabItem = existingTabs.length > 0
      ? existingTabs[0]
      : {
          id: targetPanel.id,
          title: targetPanel.title,
          type: targetPanel.type,
          variant: targetPanel.variant,
          headerVariant: targetPanel.headerVariant,
          closable: true,
          state: {
            ...targetPanel.state,
            originalVariant: targetPanel.variant,
            headerVariant: targetPanel.headerVariant,
          },
        };

    const sourceTab: TabItem = {
      id: sourcePanel.id,
      title: sourcePanel.title,
      type: sourcePanel.type,
      variant: sourcePanel.variant,
      headerVariant: sourcePanel.headerVariant,
      closable: true,
      state: {
        ...sourcePanel.state,
        originalVariant: sourcePanel.variant,
        headerVariant: sourcePanel.headerVariant,
      },
    };

    let combined: TabItem[];
    if (existingTabs.length > 0) {
      // Filter out the source if already present, then insert at target index
      const base = existingTabs.filter(t => t.id !== sourcePanel.id);
      if (targetIndex !== undefined && targetIndex >= 0 && targetIndex <= base.length) {
        combined = [...base.slice(0, targetIndex), sourceTab, ...base.slice(targetIndex)];
      } else {
        combined = [...base, sourceTab];
      }
    } else {
      // New stack: target becomes first tab, source at targetIndex or end
      if (targetIndex !== undefined && targetIndex === 0) {
        combined = [sourceTab, targetTab];
      } else {
        combined = [targetTab, sourceTab];
      }
    }

    if (!targetPanel.state) {
      targetPanel.state = {};
    }
    targetPanel.state.isTab = true;
    targetPanel.state.isAutoStack = true;
    targetPanel.state.stackSource = targetPanel.state?.stackSource === 'manual' ? 'manual' : 'auto';
    targetPanel.state.tabs = combined;
    targetPanel.state.activeTabId = sourcePanel.id;

    const updates: Partial<Panel> = {
      state: {
        ...targetPanel.state,
      },
    };

    if (onUpdate) {
      onUpdate(targetPanel.id, updates);
    }

    if (onCloseSource && sourcePanel.id !== targetPanel.id) {
      onCloseSource(sourcePanel.id);
    }
  }

  /**
   * Constructs a detached panel descriptor representing a single peeled tab
   * from a multi-tab stack container.
   */
  public static createPeeledTabPanel(container: Panel, tab: TabItem): Panel {
    const variant: PanelVariant =
      tab.variant ||
      (tab.state?.originalVariant as PanelVariant) ||
      (tab.id === container.id ? container.variant : 'standard');
    const isOrientationLocked = variant === 'core' || variant === 'window';
    const headerVariant =
      tab.headerVariant ||
      tab.state?.headerVariant ||
      container.headerVariant;
    return {
      id: tab.id,
      title: tab.title,
      type: tab.type || container.type,
      variant,
      headerVariant,
      zone: 'floating',
      component: (tab as any).component || (tab.id === container.id ? container.component : undefined),
      floatingPos: container.floatingPos
        ? {
            x: container.floatingPos.x + 20,
            y: container.floatingPos.y + 20,
            width: Math.max(260, container.floatingPos.width),
            height: Math.max(180, container.floatingPos.height),
            zIndex: (container.floatingPos.zIndex || 10) + 1,
          }
        : undefined,
      state: {
        ...(tab.state || {}),
        isTab: false,
        tabs: undefined,
        orientation: isOrientationLocked ? 'col' : (tab.state?.orientation || 'col'),
        handleLocation: isOrientationLocked && (tab.state?.handleLocation === 'left' || tab.state?.handleLocation === 'right')
          ? 'top'
          : tab.state?.handleLocation,
        tabPosition: isOrientationLocked && (tab.state?.tabPosition === 'left' || tab.state?.tabPosition === 'right')
          ? 'top'
          : tab.state?.tabPosition,
        peeledFrom: {
          containerId: container.id,
          tabId: tab.id,
        },
      },
    };
  }

  /**
   * Finalizes a stack after a tab has been peeled out and docked elsewhere.
   * - If remaining tabs > 1: stays a tabbed stack.
   * - If remaining tabs === 1:
   *   - If created manually by user (stackSource === 'manual'): stays a tabbed panel in all cases.
   *   - If created automatically (isAutoStack):
   *     - If floating: auto-resolves immediately to a regular standard panel (hiding tab strip).
   *     - If docked: remains a tabbed panel while docked, marked with pendingAutoResolveOnFloat.
   */
  public static finalizePeeledStack(container: Panel, peeledTabId: string): Panel {
    const currentTabs = this.getTabs(container);
    const remaining = currentTabs.filter((t) => t.id !== peeledTabId);

    if (remaining.length === 0) {
      // Degenerate case: stack empty, revert to standard panel
      return {
        ...container,
        state: {
          ...container.state,
          isTab: false,
          tabs: undefined,
          activeTabId: undefined,
          stackSource: undefined,
          isAutoStack: undefined,
        },
      };
    }

    const nextActiveTabId =
      container.state?.activeTabId === peeledTabId
        ? remaining[0]?.id || container.id
        : container.state?.activeTabId || remaining[0]?.id;

    if (remaining.length === 1) {
      const isManual = container.state?.stackSource === 'manual';
      const isFloating = container.zone === 'floating' || Boolean(container.floatingPos);

      // Auto-stacks that are floating resolve back to a regular panel
      if (!isManual && isFloating) {
        const remainingTab = remaining[0];
        const remainingVariant: PanelVariant =
          remainingTab.variant ||
          (remainingTab.state?.originalVariant as PanelVariant) ||
          container.variant;
        const remainingHeader =
          remainingTab.headerVariant ||
          remainingTab.state?.headerVariant ||
          container.headerVariant;
        return {
          ...container,
          title: remainingTab.title || container.title,
          type: remainingTab.type || container.type,
          variant: remainingVariant,
          headerVariant: remainingHeader,
          component: (remainingTab as any).component || container.component,
          state: {
            ...container.state,
            ...(remainingTab.state || {}),
            isTab: false,
            tabs: undefined,
            activeTabId: undefined,
            stackSource: undefined,
            isAutoStack: undefined,
            autoPromotedTabStrip: undefined,
            pendingAutoResolveOnFloat: undefined,
            orientation: (remainingVariant === 'core' || remainingVariant === 'window') ? 'col' : remainingTab.state?.orientation,
          },
        };
      }

      // Auto-stacks that are docked remain a tabbed panel until undocked/floating
      if (!isManual && !isFloating) {
        return {
          ...container,
          state: {
            ...container.state,
            isTab: true,
            tabs: remaining,
            activeTabId: nextActiveTabId,
            pendingAutoResolveOnFloat: true,
          },
        };
      }

      // Manual stack retains tabbed structure
      return {
        ...container,
        state: {
          ...container.state,
          isTab: true,
          tabs: remaining,
          activeTabId: nextActiveTabId,
        },
      };
    }

    // Multiple tabs still remain
    return {
      ...container,
      state: {
        ...container.state,
        tabs: remaining,
        activeTabId: nextActiveTabId,
      },
    };
  }

  /**
   * Resolves a docked 1-tab auto-stack to a regular panel when it transitions to floating.
   */
  public static resolveSingleTabStackIfFloating(panel: Panel): Panel {
    const isManual = panel.state?.stackSource === 'manual';
    const tabs = this.getTabs(panel);

    if (
      !isManual &&
      (panel.state?.pendingAutoResolveOnFloat ||
        ((panel.state?.autoPromotedTabStrip || panel.state?.isAutoStack) && tabs.length <= 1))
    ) {
      const singleTab = tabs[0];
      const resolvedVariant: PanelVariant =
        singleTab?.variant ||
        (singleTab?.state?.originalVariant as PanelVariant) ||
        panel.variant;
      const resolvedHeader =
        singleTab?.headerVariant ||
        singleTab?.state?.headerVariant ||
        panel.headerVariant;
      return {
        ...panel,
        title: singleTab?.title || panel.title,
        type: singleTab?.type || panel.type,
        variant: resolvedVariant,
        headerVariant: resolvedHeader,
        component: (singleTab as any)?.component || panel.component,
        state: {
          ...panel.state,
          ...(singleTab?.state || {}),
          isTab: false,
          tabs: undefined,
          activeTabId: undefined,
          stackSource: undefined,
          isAutoStack: undefined,
          autoPromotedTabStrip: undefined,
          pendingAutoResolveOnFloat: undefined,
          orientation: (resolvedVariant === 'core' || resolvedVariant === 'window') ? 'col' : singleTab?.state?.orientation,
        },
      };
    }

    return panel;
  }

  /**
   * Unstacks a tab from a stacked panel, detaching it to a floating panel.
   */
  public static unstackTab(
    parentPanel: Panel,
    tabId: string,
    onUndock?: (id: string, x?: number, y?: number, width?: number, height?: number) => void,
    onUpdate?: (panelId: string, updates: Partial<Panel>) => void
  ) {
    const tabs = this.getTabs(parentPanel);
    const tabToDetach = tabs.find(t => t.id === tabId);
    if (!tabToDetach) return;

    this.closeTab(parentPanel, tabId, onUpdate);

    if (onUndock) {
      onUndock(tabId, 250, 180, 320, 260);
    }
  }
}

