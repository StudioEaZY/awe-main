import React, { useRef, useState } from 'react';
import { SceneElement } from '../types';
import { Maximize2, Minimize2, Move, Plus, Type, Square, Circle as CircleIcon, Trash2, LayoutGrid } from 'lucide-react';
import { useActionTarget, globalActiveContextStore, globalTransactionHistoryStore } from '../toolkit-extended';

interface ViewportPanelProps {
  elements: SceneElement[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdateElement: (id: string, updates: Partial<SceneElement>) => void;
  onAddElement: (type: 'rectangle' | 'circle' | 'text' | 'triangle') => void;
  onDeleteElement: (id: string) => void;
  theme: 'light' | 'dark';
}

export default function ViewportPanel({
  elements,
  selectedId,
  onSelect,
  onUpdateElement,
  onAddElement,
  onDeleteElement,
  theme,
}: ViewportPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [elementStartPos, setElementStartPos] = useState({ x: 0, y: 0 });
  const [gridSnap, setGridSnap] = useState(true);

  // Register action target for Delete/Duplicate/SelectAll with document transaction history
  useActionTarget('viewport', {
    canDelete: () => Boolean(selectedId),
    delete: () => {
      if (selectedId) {
        const targetEl = elements.find((e) => e.id === selectedId);
        if (targetEl) {
          globalTransactionHistoryStore.push({
            id: `del-${targetEl.id}-${Date.now()}`,
            panelId: 'viewport',
            description: `Delete ${targetEl.name || targetEl.type}`,
            undo: () => onAddElement(targetEl.type),
            redo: () => onDeleteElement(targetEl.id),
          });
        }
        onDeleteElement(selectedId);
      }
    },
    canDuplicate: () => Boolean(selectedId),
    duplicate: () => {
      const el = elements.find((e) => e.id === selectedId);
      if (el) onAddElement(el.type);
    },
    canSelectAll: () => elements.length > 0,
    selectAll: () => {
      if (elements.length > 0) onSelect(elements[0].id);
    },
  });

  const activateViewportContext = () => {
    globalActiveContextStore.fromViewport({
      id: 'viewport-main',
      kind: 'vector',
    });
  };

  const selectedElement = elements.find((el) => el.id === selectedId);

  // Handle dragging element directly in viewport
  const handleMouseDown = (e: React.MouseEvent, el: SceneElement) => {
    e.stopPropagation();
    onSelect(el.id);
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    setElementStartPos({ x: el.x, y: el.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !selectedId || !selectedElement) return;

    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;

    let newX = elementStartPos.x + dx;
    let newY = elementStartPos.y + dy;

    if (gridSnap) {
      newX = Math.round(newX / 20) * 20;
      newY = Math.round(newY / 20) * 20;
    }

    // Keep within reasonable boundaries
    newX = Math.max(0, Math.min(600, newX));
    newY = Math.max(0, Math.min(400, newY));

    onUpdateElement(selectedId, { x: newX, y: newY });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  return (
    <div
      ref={containerRef}
      data-panel-id="viewport"
      onPointerDown={activateViewportContext}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onClick={() => {
        activateViewportContext();
        onSelect(null);
      }}
      className="flex flex-col h-full w-full overflow-hidden select-none"
    >
      {/* Viewport Toolbar */}
      <div className="flex items-center justify-between p-2 border-b shrink-0 text-xs gap-2
        bg-neutral-50 dark:bg-[#1a1a1a] border-neutral-200 dark:border-neutral-800"
      >
        <div className="flex items-center gap-1.5">
          <span className="font-mono px-1.5 py-0.5 rounded text-[10px] bg-sky-100 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-bold uppercase">
            Viewport 2D
          </span>
          <span className="text-neutral-400 dark:text-neutral-500">|</span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setGridSnap(!gridSnap);
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer ${
              gridSnap
                ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-medium'
                : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900'
            }`}
          >
            <LayoutGrid size={12} />
            <span>Snap 20px</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddElement('rectangle');
            }}
            title="Add Rectangle"
            className="p-1 px-1.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Square size={12} />
            <span className="text-[10px] hidden md:inline">Rect</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddElement('circle');
            }}
            title="Add Circle"
            className="p-1 px-1.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <CircleIcon size={12} />
            <span className="text-[10px] hidden md:inline">Circle</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddElement('text');
            }}
            title="Add Text Layer"
            className="p-1 px-1.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Type size={12} />
            <span className="text-[10px] hidden md:inline">Text</span>
          </button>
          {selectedId && (
            <>
              <span className="text-neutral-400 dark:text-neutral-500">|</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteElement(selectedId);
                }}
                className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 cursor-pointer"
                title="Delete Selected"
              >
                <Trash2 size={13} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Viewport Area */}
      <div className="relative flex-1 overflow-auto bg-neutral-100 dark:bg-[#121212] p-6 flex items-center justify-center">
        {/* Infinite Grid Background */}
        <div
          className="absolute inset-0 opacity-15 dark:opacity-[0.06]"
          style={{
            backgroundImage: `
              radial-gradient(circle, currentColor 1px, transparent 1px)
            `,
            backgroundSize: '20px 20px',
            color: theme === 'dark' ? '#ffffff' : '#000000',
          }}
        />

        {/* Artboard Canvas Container */}
        <div
          id="scene-canvas"
          className="relative w-[600px] h-[400px] border shadow-md shrink-0 transition-shadow bg-white dark:bg-[#181818] border-neutral-300 dark:border-neutral-800 rounded-lg overflow-hidden"
        >
          {/* Internal Artboard Grid Lines */}
          {gridSnap && (
            <div className="absolute inset-0 opacity-[0.04] dark:opacity-[0.02] pointer-events-none"
              style={{
                backgroundImage: 'linear-gradient(to right, #000 1px, transparent 1px), linear-gradient(to bottom, #000 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            />
          )}

          {/* Artboard Meta Labels */}
          <div className="absolute top-2 left-2 text-[10px] font-mono select-none pointer-events-none text-neutral-400 dark:text-neutral-600">
            Artboard [600 x 400]
          </div>

          {/* Render Elements */}
          {elements.map((el) => {
            const isSel = el.id === selectedId;
            return (
              <div
                key={el.id}
                onMouseDown={(e) => handleMouseDown(e, el)}
                style={{
                  position: 'absolute',
                  left: `${el.x}px`,
                  top: `${el.y}px`,
                  width: `${el.width}px`,
                  height: `${el.height}px`,
                  opacity: el.opacity,
                  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                  zIndex: isSel ? 10 : 1,
                }}
                className={`group cursor-grab active:cursor-grabbing select-none transition-shadow ${
                  isSel ? 'ring-2 ring-sky-500' : 'hover:ring-1 hover:ring-neutral-400 dark:hover:ring-neutral-600'
                }`}
              >
                {/* Element Render Body */}
                {el.type === 'rectangle' && (
                  <div
                    style={{ backgroundColor: el.color }}
                    className="w-full h-full rounded shadow-sm border border-black/10 dark:border-white/10"
                  />
                )}

                {el.type === 'circle' && (
                  <div
                    style={{ backgroundColor: el.color }}
                    className="w-full h-full rounded-full shadow-sm border border-black/10 dark:border-white/10"
                  />
                )}

                {el.type === 'triangle' && (
                  <div
                    style={{
                      width: '0',
                      height: '0',
                      borderLeft: `${el.width / 2}px solid transparent`,
                      borderRight: `${el.width / 2}px solid transparent`,
                      borderBottom: `${el.height}px solid ${el.color}`,
                    }}
                    className="w-full h-full object-contain"
                  />
                )}

                {el.type === 'text' && (
                  <div
                    style={{ color: el.color }}
                    className="w-full h-full flex items-center justify-center font-semibold text-center select-none leading-tight py-1 break-words"
                  >
                    {el.text || 'Sample Text'}
                  </div>
                )}

                {/* Selected Sizing Guides */}
                {isSel && (
                  <>
                    <div className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-white border-2 border-sky-500 rounded-sm pointer-events-none" />
                    <div className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-white border-2 border-sky-500 rounded-sm pointer-events-none" />
                    <div className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-white border-2 border-sky-500 rounded-sm pointer-events-none" />
                    <div className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-white border-2 border-sky-500 rounded-sm pointer-events-none" />
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-sky-600 text-white font-mono text-[9px] px-1 py-0.5 rounded shadow pointer-events-none whitespace-nowrap">
                      X: {el.x} Y: {el.y}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Instructions Overlay hint */}
      <div className="p-1 px-3 border-t shrink-0 text-[10px] font-mono text-neutral-400 dark:text-neutral-500 bg-neutral-50 dark:bg-[#1a1a1a] border-neutral-200 dark:border-neutral-800">
        Drag elements to position. Properties panel synchronizes.
      </div>
    </div>
  );
}
