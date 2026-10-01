import React, { useState, useRef, useEffect } from 'react';
import { 
  Move, 
  Crop, 
  Wand, 
  Pipette, 
  Brush, 
  Copy, 
  History, 
  Eraser, 
  PaintBucket, 
  Droplet, 
  Sun, 
  Type, 
  MousePointer, 
  Hand, 
  ZoomIn,
  ChevronsRight,
  ChevronsLeft,
  Settings,
  Pencil,
  PenTool,
  Square,
  Circle,
  Triangle,
  Lasso,
  GripHorizontal
} from 'lucide-react';
import { usePanelContext } from '../toolkit/WorkspaceContext';
import { registerOrientationBodyResponder } from '../toolkit-extended/lab_learn/systems/system1-unified/orientationHandshake';

interface ToolItem {
  id: string;
  name: string;
  icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
  subTools?: ToolItem[];
}

const TOOLS: ToolItem[] = [
  { id: 'move', name: 'Move Tool', icon: Move },
  { 
    id: 'selectGroup', 
    name: 'Selection Tools', 
    icon: MousePointer,
    subTools: [
      { id: 'select', name: 'Rectangular Marquee', icon: MousePointer },
      { id: 'lasso', name: 'Lasso Tool', icon: Lasso },
      { id: 'magic', name: 'Magic Wand', icon: Wand },
    ]
  },
  { id: 'crop', name: 'Crop Tool', icon: Crop },
  { id: 'picker', name: 'Eyedropper', icon: Pipette },
  { 
    id: 'brushGroup', 
    name: 'Brush Tools', 
    icon: Brush,
    subTools: [
      { id: 'brush', name: 'Brush Tool', icon: Brush },
      { id: 'pencil', name: 'Pencil Tool', icon: Pencil },
    ]
  },
  { id: 'stamp', name: 'Clone Stamp', icon: Copy },
  { id: 'history', name: 'History Brush', icon: History },
  { id: 'eraser', name: 'Eraser', icon: Eraser },
  { id: 'paint', name: 'Paint Bucket', icon: PaintBucket },
  { id: 'blur', name: 'Blur Tool', icon: Droplet },
  { id: 'dodge', name: 'Dodge Tool', icon: Sun },
  { id: 'type', name: 'Type Tool', icon: Type },
  { id: 'pen', name: 'Pen Tool', icon: PenTool },
  { 
    id: 'shapes', 
    name: 'Shape Tools', 
    icon: Square,
    subTools: [
      { id: 'rect', name: 'Rectangle', icon: Square },
      { id: 'circle', name: 'Ellipse', icon: Circle },
      { id: 'triangle', name: 'Triangle', icon: Triangle },
    ]
  },
  { id: 'hand', name: 'Hand Tool', icon: Hand },
  { id: 'zoom', name: 'Zoom Tool', icon: ZoomIn },
];

export default function GraphicToolsPanel() {
  const [activeTool, setActiveTool] = useState<string>('move');
  const [isDoubleColumn, setIsDoubleColumn] = useState<boolean>(false);
  const [openSubMenu, setOpenSubMenu] = useState<string | null>(null);
  
  // Track selected sub-tools for groups so the parent icon shows the active one
  const [groupSelections, setGroupSelections] = useState<Record<string, string>>({
    selectGroup: 'select',
    brushGroup: 'brush',
    shapes: 'rect'
  });

  const panelCtx = usePanelContext();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const isHorizontal = panelCtx?.panel?.state?.orientation === 'row';

  // Zig-style orientation responder: replies with measured layout metrics
  useEffect(() => {
    if (!panelCtx?.panel?.id) return;
    const unsubscribe = registerOrientationBodyResponder(panelCtx.panel.id, (target) => {
      const isRow = target === 'row';
      if (isRow) {
        return {
          width: Math.max(420, TOOLS.length * 36 + 40),
          height: 72,
        };
      }
      return {
        width: isDoubleColumn ? 80 : 48,
        height: Math.max(380, TOOLS.length * 36 + 60),
      };
    });
    return () => unsubscribe();
  }, [panelCtx?.panel?.id, isDoubleColumn]);

  useEffect(() => {
    // When resizing or toggling column mode, update window size if floating
    if (panelCtx?.updateWindowSize) {
      if (isHorizontal) {
        panelCtx.updateWindowSize(Math.max(400, TOOLS.length * 36 + 20), 46);
      } else {
        if (isDoubleColumn) {
          panelCtx.updateWindowSize(80, Math.max(400, (TOOLS.length / 2) * 36 + 50)); // 2 columns width
        } else {
          panelCtx.updateWindowSize(46, Math.max(400, TOOLS.length * 36 + 50)); // 1 column width
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDoubleColumn, isHorizontal]);

  // Click outside to close submenus
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpenSubMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToolClick = (tool: ToolItem) => {
    if (tool.subTools && tool.subTools.length > 0) {
      if (openSubMenu === tool.id) {
        setOpenSubMenu(null);
        // Also activate the currently selected sub-tool
        setActiveTool(groupSelections[tool.id]);
      } else {
        setOpenSubMenu(tool.id);
        setActiveTool(groupSelections[tool.id]);
      }
    } else {
      setActiveTool(tool.id);
      setOpenSubMenu(null);
    }
  };

  const handleSubToolClick = (groupId: string, subToolId: string) => {
    setGroupSelections(prev => ({ ...prev, [groupId]: subToolId }));
    setActiveTool(subToolId);
    setOpenSubMenu(null);
  };

  return (
    <div ref={wrapperRef} className={`w-full h-full flex ${isHorizontal ? 'flex-row items-center px-1' : 'flex-col'} bg-white dark:bg-[#151515] text-neutral-600 dark:text-neutral-400 p-1 relative font-sans`}>
      {/* Tools Grid */}
      <div className={`${isHorizontal ? 'flex flex-row gap-[2px]' : `grid gap-[2px] ${isDoubleColumn ? 'grid-cols-2' : 'grid-cols-1'}`}`}>
        {TOOLS.map((tool) => {
          // If it's a group, find the currently selected subtool to use as its icon
          let ActiveIcon = tool.icon;
          let isActiveGroup = activeTool === tool.id;
          
          if (tool.subTools) {
            const currentSubToolId = groupSelections[tool.id];
            const currentSubTool = tool.subTools.find(st => st.id === currentSubToolId);
            if (currentSubTool) {
              ActiveIcon = currentSubTool.icon;
            }
            isActiveGroup = tool.subTools.some(st => st.id === activeTool);
          }

          const hasSubmenu = tool.subTools !== undefined && tool.subTools.length > 0;
          const isMenuOpen = openSubMenu === tool.id;

          return (
            <div key={tool.id} className="relative group">
              <button
                onClick={() => handleToolClick(tool)}
                className={`w-[34px] h-[34px] rounded-sm flex flex-col items-center justify-center transition-all relative ${
                  isActiveGroup || isMenuOpen
                    ? 'bg-neutral-200 dark:bg-[#333] text-neutral-900 dark:text-neutral-100 shadow-inner' 
                    : 'hover:bg-neutral-100 dark:hover:bg-[#222] hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
                title={tool.name}
                onContextMenu={(e) => {
                  if (hasSubmenu) {
                    e.preventDefault();
                    setOpenSubMenu(tool.id);
                  }
                }}
              >
                <ActiveIcon size={16} strokeWidth={isActiveGroup ? 2 : 1.5} />
                
                {/* Tiny triangle indicator for sub-tools */}
                {hasSubmenu && (
                  <div className="absolute right-[2px] bottom-[2px] w-0 h-0 
                    border-l-[3.5px] border-l-transparent 
                    border-b-[3.5px] border-b-neutral-400 dark:border-b-neutral-500 
                    group-hover:border-b-neutral-600 dark:group-hover:border-b-neutral-300" 
                  />
                )}
              </button>

              {/* Stacked Popup Menu */}
              {isMenuOpen && hasSubmenu && (
                <div className={`absolute z-50 bg-neutral-100 dark:bg-[#222] border border-neutral-200 dark:border-neutral-700 rounded shadow-xl flex flex-col min-w-[140px] py-1 ${(isDoubleColumn ? 'left-[70px]' : 'left-[38px]')} top-0`}>
                  {tool.subTools!.map(st => {
                    const SubIcon = st.icon;
                    const isSubActive = activeTool === st.id;
                    return (
                      <button
                        key={st.id}
                        onClick={() => handleSubToolClick(tool.id, st.id)}
                        className={`px-3 py-1.5 flex items-center gap-2 text-xs transition-colors text-left ${
                          isSubActive 
                            ? 'bg-sky-500/10 text-sky-600 dark:bg-sky-500/20 dark:text-sky-400 font-medium' 
                            : 'hover:bg-neutral-200 dark:hover:bg-[#333] text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        <SubIcon size={14} strokeWidth={isSubActive ? 2 : 1.5} />
                        {st.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex-1" />

      {!isHorizontal && (
        <div className="flex justify-center items-center mt-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
          <button 
            onClick={() => setIsDoubleColumn(!isDoubleColumn)}
            className="w-full flex justify-center py-1 hover:bg-neutral-100 dark:hover:bg-[#222] rounded text-neutral-400 transition-colors"
            title="Toggle Column Layout"
          >
            {isDoubleColumn ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
          </button>
        </div>
      )}
    </div>
  );
}
