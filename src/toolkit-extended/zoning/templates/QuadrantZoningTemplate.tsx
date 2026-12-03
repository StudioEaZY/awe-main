import React from 'react';
import { Panel } from '../../../toolkit/types';
import PanelWrapper from '../../../toolkit/PanelWrapper';
import { useWorkspace } from '../../../toolkit/WorkspaceContext';
import { ZoningComponentProps } from '../types';
import { LayoutGrid } from 'lucide-react';

function isDockedPanel(p: Panel): boolean {
  return p.zone !== 'floating' && !p.parentId;
}

/**
 * QuadrantZoningTemplate: 2x2 Grid Split Layout Recipe.
 * 
 * Symmetric 4-quadrant layout with NW, NE, SW, and SE drop targets.
 * Suitable for multi-view workspaces, comparison displays, or 4-way dashboard monitoring.
 */
export default function QuadrantZoningTemplate(props: ZoningComponentProps) {
  const { actions } = useWorkspace();
  const dockedPanels = props.panels.filter(isDockedPanel);

  const q1 = dockedPanels[0]; // Top-Left (NW)
  const q2 = dockedPanels[1]; // Top-Right (NE)
  const q3 = dockedPanels[2]; // Bottom-Left (SW)
  const q4 = dockedPanels[3]; // Bottom-Right (SE)

  const onClosePanel = props.onClosePanel ?? actions.onClosePanel;
  const onUndockPanel = props.onUndockPanel ?? actions.onUndockPanel;
  const onPopout = props.onPopout ?? actions.onPopout;
  const onToggleFullScreen = props.onToggleFullScreen ?? actions.onToggleFullScreen;
  const onToggleCollapse = props.onToggleCollapse ?? actions.onToggleCollapse;
  const onPanelDragStart = props.onPanelDragStart ?? actions.onPanelDragStart;

  const renderQuadrant = (panel: Panel | undefined, quadrantName: string, label: string) => {
    if (!panel) {
      return (
        <div className="flex-1 w-full h-full flex flex-col items-center justify-center p-4 bg-neutral-100/50 dark:bg-[#161616] text-neutral-400 border border-dashed border-neutral-300 dark:border-neutral-800 m-1 rounded">
          <LayoutGrid size={20} className="opacity-30 mb-1 text-sky-500" />
          <span className="text-[11px] font-semibold tracking-wider text-neutral-500">{label}</span>
          <span className="text-[9px] text-neutral-400">Empty Quadrant</span>
        </div>
      );
    }

    return (
      <div className="flex-1 w-full h-full relative min-h-0 min-w-0">
        <PanelWrapper
          panel={panel}
          onClose={onClosePanel}
          onUndock={onUndockPanel}
          onPopout={onPopout}
          onDragStart={onPanelDragStart}
          onToggleFullScreen={onToggleFullScreen}
          onToggleCollapse={onToggleCollapse}
        />
      </div>
    );
  };

  return (
    <div className="flex-1 w-full h-full flex flex-col bg-neutral-200 dark:bg-[#101010] p-1 gap-1 min-h-0 min-w-0">
      {/* Top Row (NW & NE) */}
      <div className="flex-1 flex gap-1 min-h-0 min-w-0">
        <div className="flex-1 min-h-0 min-w-0 flex">{renderQuadrant(q1, 'nw', 'QUADRANT 1 (TOP-LEFT)')}</div>
        <div className="flex-1 min-h-0 min-w-0 flex">{renderQuadrant(q2, 'ne', 'QUADRANT 2 (TOP-RIGHT)')}</div>
      </div>

      {/* Bottom Row (SW & SE) */}
      <div className="flex-1 flex gap-1 min-h-0 min-w-0">
        <div className="flex-1 min-h-0 min-w-0 flex">{renderQuadrant(q3, 'sw', 'QUADRANT 3 (BOTTOM-LEFT)')}</div>
        <div className="flex-1 min-h-0 min-w-0 flex">{renderQuadrant(q4, 'se', 'QUADRANT 4 (BOTTOM-RIGHT)')}</div>
      </div>
    </div>
  );
}
