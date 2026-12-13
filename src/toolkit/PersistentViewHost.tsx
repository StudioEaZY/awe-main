import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Panel } from './types';
import { SettledSize, ViewSlotRecord } from './engine/types';
import { TabItem, TabManager } from './TabManager';
import { globalPanelRegistry } from './PanelRegistry';
import { PanelContext, PanelContextValue, useWorkspace } from './WorkspaceContext';
import { globalShapeRegistry } from './ShapeRegistry';

interface LiveViewEntry {
  readonly viewId: string;
  readonly ownerPanel: Panel;
  readonly tabItem: TabItem | null;
  readonly viewType: string;
  readonly customComponent?: React.ComponentType<any> | React.ReactNode;
}

export function isPersistentViewEligible(panel: Panel): boolean {
  if (panel.variant === 'app-frame' || panel.type === 'app-frame') return false;
  if (panel.state?.isSeamCluster) return false;
  if (globalShapeRegistry.resolve(panel).disablePersistentLifetime) return false;
  if (panel.state?.disablePersistentLifetime) return false;
  return true;
}

function collectLiveViews(panels: readonly Panel[]): LiveViewEntry[] {
  const seen = new Set<string>();
  const entries: LiveViewEntry[] = [];

  for (let i = 0; i < panels.length; i++) {
    const panel = panels[i];
    if (!isPersistentViewEligible(panel)) continue;

    const tabs = TabManager.getTabs(panel);
    if (tabs.length > 0) {
      for (let t = 0; t < tabs.length; t++) {
        const tab = tabs[t];
        if (seen.has(tab.id)) continue;
        seen.add(tab.id);
        const customComp =
          (tab as { component?: React.ComponentType<any> | React.ReactNode }).component ??
          tab.state?.component;
        entries.push({
          viewId: tab.id,
          ownerPanel: panel,
          tabItem: tab,
          viewType: tab.type || panel.type,
          customComponent: customComp,
        });
      }
    } else {
      if (seen.has(panel.id)) continue;
      seen.add(panel.id);
      entries.push({
        viewId: panel.id,
        ownerPanel: panel,
        tabItem: null,
        viewType: panel.type,
        customComponent: panel.component,
      });
    }
  }

  return entries;
}

interface PersistentViewItemProps {
  readonly entry: LiveViewEntry;
  readonly slot: ViewSlotRecord | undefined;
  readonly mode: 'geometry-overlay' | 'portal-pool';
}

const PersistentViewItem: React.FC<PersistentViewItemProps> = React.memo(({ entry, slot, mode }) => {
  const { eventBus, focusPanel, focusedPanelId, actions, viewLifetimeManager, draggedPanel } = useWorkspace();
  const { viewId, ownerPanel, tabItem, viewType, customComponent } = entry;
  const isFocused = focusedPanelId === ownerPanel.id;
  const isAnyDragActive = Boolean(draggedPanel);
  const isOwnedByDragged = Boolean(draggedPanel && draggedPanel.id === ownerPanel.id);
  const [settledSize, setSettledSize] = useState<SettledSize | undefined>(() =>
    viewLifetimeManager?.getSettledSize(viewId)
  );

  useEffect(() => {
    if (!viewLifetimeManager) return;
    setSettledSize(viewLifetimeManager.getSettledSize(viewId));
    return viewLifetimeManager.subscribeSettledResize(viewId, (nextSize) => {
      setSettledSize(nextSize);
    });
  }, [viewLifetimeManager, viewId]);

  const panelContextValue = useMemo<PanelContextValue>(
    () => ({
      panelId: ownerPanel.id,
      panelType: viewType,
      panel: ownerPanel,
      orientation: (
        ownerPanel.variant === 'core' || ownerPanel.variant === 'window'
          ? 'vertical'
          : ownerPanel.state?.orientation === 'row' ||
              ownerPanel.state?.orientation === 'horizontal' ||
              ownerPanel.zone === 'bottom' ||
              ownerPanel.zone === 'center'
            ? 'horizontal'
            : 'vertical'
      ) as 'vertical' | 'horizontal',
      suggestedOrientation: slot?.suggestedOrientation,
      settledSize,
      publish: (type: string, payload?: any) => {
        eventBus.publish({ type, payload, sourcePanelId: ownerPanel.id });
      },
      subscribe: (type: string, handler: (payload: any) => void) => {
        return eventBus.subscribe(type, (e) => handler(e.payload));
      },
      isFocused,
      isCollapsed: ownerPanel.isCollapsed,
      focus: () => focusPanel(ownerPanel.id),
      toggleCollapse: () => actions.onToggleCollapse?.(ownerPanel.id),
      updateWindowSize: (width?: number, height?: number) => {
        if (ownerPanel.zone !== 'floating' && ownerPanel.variant === 'standard' && width !== undefined && height !== undefined) {
          actions.onSetDockedPanelSize?.(ownerPanel.id, width, height);
        }
      },
    }),
    [ownerPanel, viewType, slot?.suggestedOrientation, settledSize, eventBus, isFocused, focusPanel, actions]
  );

  const renderBodyContent = () => {
    if (customComponent) {
      if (React.isValidElement(customComponent)) return customComponent;
      const Comp = customComponent as React.ComponentType<any>;
      return <Comp panel={ownerPanel} />;
    }

    const RegistryComponent = globalPanelRegistry.get(viewType);
    if (RegistryComponent) {
      return <RegistryComponent panel={ownerPanel} />;
    }

    if (ownerPanel.customContent) {
      return (
        <div className="p-4 text-xs font-mono whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">
          {ownerPanel.customContent}
        </div>
      );
    }

    return (
      <div className="p-4 text-xs text-neutral-400">
        {tabItem ? `Tab "${tabItem.title}" (${viewType})` : `Unregistered panel type: ${viewType}`}
      </div>
    );
  };

  const wrappedContent = (
    <PanelContext.Provider value={panelContextValue}>
      <div
        className="w-full h-full min-w-0 min-h-0 flex flex-col overflow-hidden"
        onPointerDownCapture={() => focusPanel(ownerPanel.id)}
      >
        {renderBodyContent()}
      </div>
    </PanelContext.Provider>
  );

  if (mode === 'portal-pool') {
    if (slot?.element && slot.visible) {
      return createPortal(wrappedContent, slot.element);
    }
    return (
      <div
        data-persistent-view={viewId}
        style={{ display: 'none' }}
        aria-hidden="true"
      >
        {wrappedContent}
      </div>
    );
  }

  // Geometry-Overlay Mode (Default): static DOM node never reparented across dock/float/tab moves
  const isVisible = Boolean(
    slot && slot.visible && slot.rect.width > 0.5 && slot.rect.height > 0.5 && !ownerPanel.isCollapsed
  );

  const style: React.CSSProperties = isVisible && slot
    ? {
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate3d(${Math.round(slot.rect.x)}px, ${Math.round(slot.rect.y)}px, 0)`,
        width: `${Math.round(slot.rect.width)}px`,
        height: `${Math.round(slot.rect.height)}px`,
        zIndex: slot.zIndex,
        visibility: 'visible',
        opacity: isOwnedByDragged ? 0.75 : 1,
        pointerEvents: isAnyDragActive ? 'none' : 'auto',
        overflow: 'hidden',
      }
    : {
        position: 'absolute',
        left: 0,
        top: 0,
        width: '1px',
        height: '1px',
        visibility: 'hidden',
        pointerEvents: 'none',
        contain: 'strict',
        overflow: 'hidden',
      };

  return (
    <div
      data-persistent-view={viewId}
      data-panel-view-owner={ownerPanel.id}
      style={style}
    >
      {wrappedContent}
    </div>
  );
});

/**
 * PersistentViewHost
 * Mounts every panel and tab body once by `viewId` at the workspace root so docking,
 * floating, inward splitting, and tab switching never unmount React/Canvas/WebGL/iframe views.
 */
export const PersistentViewHost: React.FC = () => {
  const { panels, viewLifetimeManager, lifetimeMode = 'geometry-overlay' } = useWorkspace();
  const [, setSyncTick] = useState(0);

  useEffect(() => {
    if (!viewLifetimeManager) return;
    return viewLifetimeManager.subscribe(() => {
      setSyncTick((t) => (t + 1) % 1_000_000);
    });
  }, [viewLifetimeManager]);

  const liveViews = useMemo(() => collectLiveViews(panels), [panels]);

  if (!viewLifetimeManager) return null;

  const slots = viewLifetimeManager.getAllSlots();
  const activeMode = viewLifetimeManager.getMode() || lifetimeMode;

  return (
    <div
      data-awe-persistent-host="true"
      data-lifetime-mode={activeMode}
      className="pointer-events-none absolute inset-0"
    >
      {liveViews.map((entry) => (
        <PersistentViewItem
          key={entry.viewId}
          entry={entry}
          slot={slots.get(entry.viewId)}
          mode={activeMode}
        />
      ))}
    </div>
  );
};

export default PersistentViewHost;
