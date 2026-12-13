import React, { useEffect, useState } from 'react';
import type { CorePanelDescriptor, SeamDropPolicy, SeamZone, ViewLifetimeMode } from '../../../toolkit/engine/types';
import type { LayoutContainerRenderProps, LayoutEngineAdapter } from '../../../toolkit/engine/layoutEngineAdapter';
import { createSeamLayoutEngine } from '../../../toolkit/seamEngineAdapter';
import type { Panel } from '../../../toolkit/types';
import { PanelHeader } from '../../../toolkit/PanelHeader';
import PanelWrapper from '../../../toolkit/PanelWrapper';
import { TabManager } from '../../../toolkit/TabManager';

export interface TabbedStackEngineOptions {
  readonly initialPanels?: readonly CorePanelDescriptor[];
  readonly lifetimeMode?: ViewLifetimeMode;
  readonly dropPolicy?: Partial<SeamDropPolicy>;
  readonly appFrameHasSubheader?: boolean;
  readonly tabPosition?: 'top' | 'bottom' | 'left' | 'right';
}

interface TabbedStackDeckProps {
  readonly containerId: string;
  readonly dockedPanels: readonly Panel[];
  readonly tabPosition: 'top' | 'bottom' | 'left' | 'right';
  readonly callbacks: LayoutContainerRenderProps['callbacks'];
  readonly focusTabSignal: { readonly id: string; readonly nonce: number } | null;
}

const TabbedStackDeck: React.FC<TabbedStackDeckProps> = ({
  containerId,
  dockedPanels,
  tabPosition,
  callbacks,
  focusTabSignal,
}) => {
  const [selectedId, setSelectedId] = useState<string>(() => dockedPanels[0]?.id || '');
  const [tabOrder, setTabOrder] = useState<string[]>(() => dockedPanels.map((p) => p.id));

  useEffect(() => {
    if (focusTabSignal?.id && dockedPanels.some((p) => p.id === focusTabSignal.id)) {
      setSelectedId(focusTabSignal.id);
    }
  }, [focusTabSignal, dockedPanels]);

  useEffect(() => {
    setTabOrder((prev) => {
      const present = dockedPanels.map((p) => p.id);
      const retained = prev.filter((id) => present.includes(id));
      const added = present.filter((id) => !retained.includes(id));
      if (retained.length === prev.length && added.length === 0) return prev;
      return [...retained, ...added];
    });
  }, [dockedPanels]);

  const panelMap = new Map(dockedPanels.map((p) => [p.id, p]));
  const orderedPanels = tabOrder.map((id) => panelMap.get(id)).filter((p): p is Panel => Boolean(p));
  const validActiveId = panelMap.has(selectedId) ? selectedId : orderedPanels[0]?.id || '';
  const activePanel = panelMap.get(validActiveId) ?? orderedPanels[0];

  const tabs = orderedPanels.map((p) => ({
    id: p.id,
    title: p.title || p.type,
    type: p.type,
    closable: p.state?.closable !== false && p.state?.canClose !== false,
  }));

  const isVertical = tabPosition === 'left' || tabPosition === 'right';
  const flexDir =
    tabPosition === 'bottom'
      ? 'flex-col-reverse'
      : tabPosition === 'left'
        ? 'flex-row'
        : tabPosition === 'right'
          ? 'flex-row-reverse'
          : 'flex-col';

  return (
    <div
      data-role="tabbed-stack-shell"
      data-panel-id={containerId}
      className={`flex-1 w-full h-full min-w-0 min-h-0 flex ${flexDir} bg-neutral-100 dark:bg-[#121212]`}
    >
      <div
        className={`bg-neutral-200 dark:bg-[#1e1e1e] border-neutral-300 dark:border-neutral-800 flex items-center shrink-0 ${
          isVertical ? 'flex-col border-r w-auto' : 'flex-row border-b w-full'
        }`}
      >
        {orderedPanels.length > 0 && activePanel ? (
          <PanelHeader
            panel={activePanel}
            isTab={true}
            isActive={true}
            tabs={tabs}
            activeTabId={validActiveId}
            position={tabPosition}
            onSelectTab={(tabId) => setSelectedId(tabId)}
            onCloseTab={(tabId) => callbacks.onClose(tabId)}
            onReorderTabs={(fromIndex, toIndex) => {
              const reordered = TabManager.reorder(activePanel, fromIndex, toIndex);
              if (reordered.length > 0) {
                setTabOrder(reordered.map((t) => t.id));
              }
            }}
            className="flex-1 min-w-0"
          />
        ) : (
          <div className="h-7 px-3 flex items-center text-[11px] font-mono text-neutral-500 select-none">
            STACK · Drop panels here
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0 min-h-0 relative flex overflow-hidden">
        {activePanel ? (
          <PanelWrapper
            key={activePanel.id}
            panel={activePanel}
            onClose={callbacks.onClose}
            onUndock={callbacks.onUndock}
            onToggleFullScreen={callbacks.onToggleFullScreen}
            onToggleCollapse={callbacks.onToggleCollapse}
            onPopout={callbacks.onPopout}
            onDragStart={callbacks.onDragStart}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-neutral-500 font-mono select-none">
            Drop any panel to stack
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * TabbedStack Layout Engine (`awe.engine.tabbed-stack`)
 * Built on SeamGrid's 2D track-grid primitives (`createSeamLayoutEngine`) with a
 * tab-first single-deck host surface so docked panels organize into an addressable tab stack.
 */
export function createTabbedStackEngine(
  options: TabbedStackEngineOptions = {}
): LayoutEngineAdapter {
  const base = createSeamLayoutEngine({
    initialPanels: options.initialPanels,
    lifetimeMode: options.lifetimeMode,
    profileId: 'strict-guillotine',
    appFrameHasSubheader: options.appFrameHasSubheader,
    dropPolicy: {
      tabStackTrigger: 'both',
      allowFloatingClusters: false,
      emptySpaceBehavior: 'auto-float',
      ...options.dropPolicy,
    },
  });

  let focusTabSignal: { readonly id: string; readonly nonce: number } | null = null;
  let signalSeq = 1;

  return {
    ...base,
    id: 'awe.engine.tabbed-stack',
    name: 'TabbedStack (SeamGrid Tab-First Deck)',
    defaultVisualizerIds: ['awe.viz.flex-split'],

    getActiveProfileId() {
      return 'tabbed-stack';
    },

    computeDropTargets(params) {
      const zones = base.computeDropTargets(params);
      return zones.filter((z) => z.isFullEdge || z.isBoundary);
    },

    dockIntoTarget(draggedPanel, target: SeamZone, currentPanels) {
      const res = base.dockIntoTarget(draggedPanel, target, currentPanels);
      if (res) {
        focusTabSignal = { id: draggedPanel.id, nonce: signalSeq++ };
      }
      return res;
    },

    renderRoot(props: LayoutContainerRenderProps) {
      const docked = (props.panels as Panel[]).filter(
        (p) => p.zone !== 'floating' && p.variant !== 'app-frame' && p.type !== 'app-frame'
      );
      return (
        <TabbedStackDeck
          containerId={props.containerId}
          dockedPanels={docked}
          tabPosition={options.tabPosition ?? 'top'}
          callbacks={props.callbacks}
          focusTabSignal={focusTabSignal}
        />
      );
    },

    renderContainer(props: LayoutContainerRenderProps) {
      if (props.panel.variant === 'app-frame' || props.panel.type === 'app-frame') {
        const docked = (props.childPanels as Panel[]).filter((p) => p.zone !== 'floating');
        return (
          <TabbedStackDeck
            containerId={props.containerId}
            dockedPanels={docked}
            tabPosition={options.tabPosition ?? 'top'}
            callbacks={props.callbacks}
            focusTabSignal={focusTabSignal}
          />
        );
      }
      return base.renderContainer?.(props) ?? null;
    },
  };
}
