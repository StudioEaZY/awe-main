import React from 'react';
import { Panel } from '../../../toolkit/types';
import PanelWrapper from '../../../toolkit/PanelWrapper';
import { useWorkspace } from '../../../toolkit/WorkspaceContext';
import { ZoningComponentProps } from '../types';
import { AlignJustify, Film } from 'lucide-react';

function isDockedPanel(p: Panel): boolean {
  return p.zone !== 'floating' && !p.parentId;
}

/**
 * HorizontalStripZoningTemplate: Multi-Tier Horizontal Strip / Timeline Layout Recipe.
 * 
 * Perfect for Video Editors, Digital Audio Workstations (DAWs), and Animation Timelines.
 * Top tier hosts viewport/controls, while bottom tier stretches across full width for tracks/lanes.
 */
export default function HorizontalStripZoningTemplate(props: ZoningComponentProps) {
  const { actions } = useWorkspace();
  const dockedPanels = props.panels.filter(isDockedPanel);

  // Split panels: First panel (or primary) goes to top stage, remainder become horizontal tracks/strips
  const stagePanel = dockedPanels[0];
  const trackPanels = dockedPanels.slice(1);

  const onClosePanel = props.onClosePanel ?? actions.onClosePanel;
  const onUndockPanel = props.onUndockPanel ?? actions.onUndockPanel;
  const onPopout = props.onPopout ?? actions.onPopout;
  const onToggleFullScreen = props.onToggleFullScreen ?? actions.onToggleFullScreen;
  const onToggleCollapse = props.onToggleCollapse ?? actions.onToggleCollapse;
  const onPanelDragStart = props.onPanelDragStart ?? actions.onPanelDragStart;

  return (
    <div className="flex-1 w-full h-full flex flex-col bg-neutral-900 text-neutral-200 min-h-0 min-w-0">
      {/* Top Stage Area (e.g. Video Viewport / Canvas) */}
      <div className="h-3/5 w-full border-b border-neutral-800 relative min-h-0 flex">
        {stagePanel ? (
          <div className="flex-1 w-full h-full relative">
            <PanelWrapper
              panel={stagePanel}
              onClose={onClosePanel}
              onUndock={onUndockPanel}
              onPopout={onPopout}
              onDragStart={onPanelDragStart}
              onToggleFullScreen={onToggleFullScreen}
              onToggleCollapse={onToggleCollapse}
            />
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-neutral-500">
            <Film size={28} className="opacity-40 mb-2 text-sky-500" />
            <span className="text-xs font-semibold">Stage Viewport Vacant</span>
          </div>
        )}
      </div>

      {/* Bottom Timeline / Horizontal Strips */}
      <div className="h-2/5 w-full flex flex-col bg-neutral-950 overflow-y-auto divide-y divide-neutral-800">
        <div className="h-6 bg-neutral-900/80 px-3 flex items-center gap-2 text-[10px] font-bold tracking-wider text-neutral-400 shrink-0 select-none border-b border-neutral-800">
          <AlignJustify size={12} className="text-sky-400" />
          <span>HORIZONTAL TIMELINE TRACKS</span>
        </div>

        {trackPanels.length > 0 ? (
          trackPanels.map((panel) => (
            <div key={panel.id} className="min-h-[140px] max-h-[220px] flex-1 w-full relative">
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
          ))
        ) : (
          <div className="flex-1 flex items-center justify-center p-4 text-neutral-600 text-xs italic">
            Add additional docked panels to generate horizontal timeline tracks
          </div>
        )}
      </div>
    </div>
  );
}
