import React, { useState } from 'react';
import { Panel } from '../../toolkit/types';
import { CirclePanel, CircleRadialItem, CircleHeaderPlacement } from '../../toolkit-extended/circle-panel';
import { useWorkspace, usePanelContext } from '../../toolkit/WorkspaceContext';

export interface RadialPalettePanelProps {
  panel?: Panel;
}

const DEFAULT_RADIAL_ITEMS: CircleRadialItem[] = [
  { id: 'brush', label: 'Brush', icon: 'brush', shortcut: 'B' },
  { id: 'eraser', label: 'Eraser', icon: 'eraser', shortcut: 'E' },
  { id: 'undo', label: 'Undo', icon: 'undo', commandId: 'awe.workspace.undo', shortcut: 'Ctrl+Z' },
  { id: 'redo', label: 'Redo', icon: 'redo', commandId: 'awe.workspace.redo', shortcut: 'Ctrl+Y' },
  { id: 'color', label: 'Palette', icon: 'palette', shortcut: 'C' },
  { id: 'layers', label: 'Layers', icon: 'layers', shortcut: 'L' },
  { id: 'zoom', label: 'Zoom', icon: 'zoom-in', shortcut: 'Z' },
  { id: 'fill', label: 'Fill', icon: 'maximize', shortcut: 'G' },
];

const FALLBACK_RADIAL_PANEL: Panel = {
  id: 'radial-dial',
  title: 'Radial Dial',
  type: 'radial-palette',
  zone: 'floating',
  variant: 'standard',
  headerVariant: 'none',
  state: {
    shape: 'circle',
    isCircle: true,
    headerPlacement: 'center',
    touchMode: true,
  },
};

export const RadialPalettePanel: React.FC<RadialPalettePanelProps> = ({ panel: explicitPanel }) => {
  const { actions } = useWorkspace();
  const panelCtx = usePanelContext();
  const [activeItemId, setActiveItemId] = useState<string>('brush');

  const panel = explicitPanel || panelCtx?.panel || FALLBACK_RADIAL_PANEL;
  const onMoveDragStart = panelCtx?.onMoveDragStart;
  
  // Placement mode (defaults to panel state or 'center')
  const [headerPlacement, setHeaderPlacement] = useState<CircleHeaderPlacement>(
    panel.state?.headerPlacement || 'center'
  );

  // Touch mode (defaults to panel state or true)
  const [touchMode, setTouchMode] = useState<boolean>(
    panel.state?.touchMode !== undefined ? panel.state.touchMode : true
  );

  const items = (panel.state?.items || DEFAULT_RADIAL_ITEMS).map((item: CircleRadialItem) => ({
    ...item,
    isActive: item.id === activeItemId,
  }));

  const handleItemClick = (item: CircleRadialItem) => {
    setActiveItemId(item.id);
  };

  const isFloating = panel.zone === 'floating';

  const cycleLook = () => {
    if (headerPlacement === 'center') setHeaderPlacement('top');
    else if (headerPlacement === 'top') setHeaderPlacement('frameless');
    else setHeaderPlacement('center');
  };

  return (
    <div className="relative flex flex-col items-center justify-center w-full h-full">
      <CirclePanel
        panel={{
          ...panel,
          state: {
            ...panel.state,
            shape: 'circle',
            isCircle: true,
            headerPlacement,
            touchMode,
          },
        }}
        items={items}
        headerPlacement={headerPlacement}
        touchMode={touchMode}
        onItemClick={handleItemClick}
        onClose={actions.onClosePanel}
        onDockDragStart={actions.onPanelDragStart ? (e) => actions.onPanelDragStart(e, panel) : undefined}
        onMoveDragStart={onMoveDragStart}
        onContextMenu={actions.onPanelContextMenu}
      />

      {/* Floating mode quick controls for exploring all 3 looks (center, top, frameless) and touch mode */}
      {isFloating && (
        <div className="absolute -bottom-8 flex items-center gap-1 bg-neutral-900/90 border border-neutral-700/80 px-2 py-0.5 rounded-full text-[9px] text-neutral-400 select-none shadow-md backdrop-blur-xs pointer-events-auto">
          <button
            type="button"
            onClick={cycleLook}
            className="hover:text-sky-400 font-medium transition-colors cursor-pointer"
            title="Cycle between Center Hub, Top Satellite, and Frameless"
          >
            Look: <span className="text-neutral-200 uppercase">{headerPlacement}</span>
          </button>
          <span className="text-neutral-600">·</span>
          <button
            type="button"
            onClick={() => setTouchMode(!touchMode)}
            className={`transition-colors cursor-pointer ${touchMode ? 'text-emerald-400' : 'text-neutral-500'}`}
            title="Toggle Touch Mode 400ms hold gating"
          >
            Touch: {touchMode ? 'ON' : 'OFF'}
          </button>
        </div>
      )}
    </div>
  );
};

export default RadialPalettePanel;
