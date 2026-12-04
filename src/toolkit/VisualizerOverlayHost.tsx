import React, { useEffect, useState } from 'react';
import { DEFAULT_SEAM_DROP_POLICY } from './engine/types';
import type {
  ContextualTabTarget,
  SeamDropPolicy,
  SeamZone,
  VisualizerDescriptor,
  VisualizerDropResolution,
} from './engine/types';
import type { HoveredPanelTarget } from './engine/layoutEngineAdapter';
import { globalVisualizerRegistry } from './engine/visualizerRegistry';
import { Panel } from './types';
import { useWorkspace } from './WorkspaceContext';

export interface VisualizerRenderProps {
  readonly draggedPanel: Panel;
  readonly zones: readonly SeamZone[];
  readonly activeZone: SeamZone | null;
  readonly dropPolicy: SeamDropPolicy;
  readonly hoveredPanelTarget?: HoveredPanelTarget | null;
  readonly contextualTabTarget?: ContextualTabTarget | null;
  readonly visualizerDropResolution?: VisualizerDropResolution | null;
  readonly pointerPos?: { x: number; y: number } | null;
  readonly onCommitZone: (zone: SeamZone) => void;
  readonly onCommitTabStack?: (targetPanelId: string) => void;
  readonly onCancelDock: (reason?: string) => void;
}

export interface VisualizerFrameTelemetry {
  readonly timestamp: number;
  readonly isDragging: boolean;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly engineId: string;
  readonly engineName: string;
  readonly activeProfileId: string;
  readonly activeVisualizers: readonly { readonly id: string; readonly name: string; readonly priority: number }[];
  readonly draggedPanel: { readonly id: string; readonly title: string; readonly role: string; readonly zone: string } | null;
  readonly pointerPos: { readonly x: number; readonly y: number } | null;
  readonly hoveredPanelTarget: HoveredPanelTarget | null;
  readonly dropPolicy: SeamDropPolicy;
  readonly activeZone: SeamZone | null;
  readonly zones: readonly SeamZone[];
  readonly panelCount: number;
}

/**
 * VisualizerOverlayHost
 * Thin Tier-1 host that renders all currently active pluggable visualizers from
 * `globalVisualizerRegistry` inside Tier 6 (Drag HUD: z-820) when a dock drag is active.
 */
export const VisualizerOverlayHost: React.FC = () => {
  const {
    layoutEngine,
    activeProfileId,
    panels,
    draggedPanel,
    computedSeamZones,
    activeSeamZone,
    hoveredPanelTarget,
    contextualTabTarget,
    visualizerDropResolution,
    pointerPos,
    dropPolicy,
    actions,
  } = useWorkspace();

  const [activeVisualizers, setActiveVisualizers] = useState<VisualizerDescriptor[]>(() =>
    globalVisualizerRegistry.getActive()
  );

  useEffect(() => {
    const update = () => {
      setActiveVisualizers(globalVisualizerRegistry.getActive());
    };
    update();
    return globalVisualizerRegistry.subscribe(update);
  }, []);

  // Broadcast decoupled frame telemetry ONLY when an external diagnostic listener opts in
  // (zero allocations / zero event dispatches during normal drags). Also answers one-shot queries (e.g. F8).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const emitFrame = () => {
      const effectivePolicy = dropPolicy ?? DEFAULT_SEAM_DROP_POLICY;
      const detail: VisualizerFrameTelemetry = {
        timestamp: Date.now(),
        isDragging: Boolean(draggedPanel),
        viewport: { width: window.innerWidth, height: window.innerHeight },
        engineId: layoutEngine?.id ?? 'unknown',
        engineName: layoutEngine?.name ?? 'Unknown Engine',
        activeProfileId: activeProfileId ?? effectivePolicy.profileId ?? 'seam-mosaic',
        activeVisualizers: activeVisualizers.map((v) => ({
          id: v.id,
          name: v.name,
          priority: v.priority ?? 0,
        })),
        draggedPanel: draggedPanel
          ? {
              id: draggedPanel.id,
              title: draggedPanel.title,
              role: draggedPanel.variant ?? 'standard',
              zone: draggedPanel.zone,
            }
          : null,
        pointerPos: pointerPos ?? null,
        hoveredPanelTarget: hoveredPanelTarget ?? null,
        dropPolicy: effectivePolicy,
        activeZone: activeSeamZone ?? null,
        zones: computedSeamZones ?? [],
        panelCount: panels.length,
      };
      window.dispatchEvent(new CustomEvent<VisualizerFrameTelemetry>('awe:visualizer-frame', { detail }));
    };

    if ((window as unknown as Record<string, unknown>).__AWE_VIZ_TELEMETRY_ENABLED__ === true) {
      emitFrame();
    }
    window.addEventListener('awe:visualizer-frame-query', emitFrame);
    return () => {
      window.removeEventListener('awe:visualizer-frame-query', emitFrame);
    };
  }, [
    layoutEngine,
    activeProfileId,
    panels.length,
    draggedPanel,
    computedSeamZones,
    activeSeamZone,
    hoveredPanelTarget,
    pointerPos,
    dropPolicy,
    activeVisualizers,
  ]);

  if (!draggedPanel || activeVisualizers.length === 0) return null;

  const handleCommit = (zone: SeamZone) => {
    actions.onCommitSeamZone?.(zone);
  };

  const handleCommitTabStack = (targetPanelId: string) => {
    actions.onCommitTabStack?.(targetPanelId);
  };

  const handleCancel = (reason?: string) => {
    actions.onCancelDock?.(reason);
  };

  return (
    <div
      data-awe-visualizer-host="true"
      className="fixed inset-0 pointer-events-none z-[820] select-none"
    >
      {activeVisualizers.map((viz) => {
        const Renderer = viz.renderer as React.ComponentType<VisualizerRenderProps>;
        if (!Renderer) return null;
        return (
          <Renderer
            key={viz.id}
            draggedPanel={draggedPanel}
            zones={computedSeamZones ?? []}
            activeZone={activeSeamZone ?? null}
            dropPolicy={dropPolicy ?? DEFAULT_SEAM_DROP_POLICY}
            hoveredPanelTarget={hoveredPanelTarget ?? null}
            contextualTabTarget={contextualTabTarget ?? null}
            visualizerDropResolution={visualizerDropResolution ?? null}
            pointerPos={pointerPos ?? null}
            onCommitZone={handleCommit}
            onCommitTabStack={handleCommitTabStack}
            onCancelDock={handleCancel}
          />
        );
      })}
    </div>
  );
};

export default VisualizerOverlayHost;
