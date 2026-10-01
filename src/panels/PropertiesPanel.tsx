import React from 'react';
import { SceneElement } from '../types';
import { Settings, Sliders, Hash, Palette, Info, HelpCircle } from 'lucide-react';

interface PropertiesPanelProps {
  selectedId: string | null;
  elements: SceneElement[];
  onUpdateElement: (id: string, updates: Partial<SceneElement>) => void;
  panelsCount: number;
  layoutsCount: number;
}

export default function PropertiesPanel({
  selectedId,
  elements,
  onUpdateElement,
  panelsCount,
  layoutsCount,
}: PropertiesPanelProps) {
  const selectedElement = elements.find((el) => el.id === selectedId);

  const colors = [
    '#3b82f6', // blue
    '#ef4444', // red
    '#10b981', // green
    '#f59e0b', // amber
    '#8b5cf6', // purple
    '#ec4899', // pink
    '#14b8a6', // teal
    '#000000', // black
    '#64748b', // slate
  ];

  return (
    <div className="flex flex-col h-full w-full overflow-y-auto p-4 select-none text-xs">
      {selectedElement ? (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 border-b pb-2
            border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200"
          >
            <Sliders size={14} className="text-sky-500" />
            <h3 className="font-bold uppercase tracking-wider text-[11px]">
              Element Inspector
            </h3>
          </div>

          {/* Name Field */}
          <div className="space-y-1">
            <label className="block text-neutral-500 dark:text-neutral-400 font-medium">
              Layer Name
            </label>
            <input
              type="text"
              value={selectedElement.name}
              onChange={(e) => onUpdateElement(selectedElement.id, { name: e.target.value })}
              className="w-full px-2 py-1.5 rounded border outline-none font-sans font-medium transition-colors
                bg-white dark:bg-[#1a1a1a] border-neutral-300 dark:border-neutral-800
                text-neutral-900 dark:text-neutral-100 focus:border-sky-500 dark:focus:border-sky-500"
            />
          </div>

          {/* Geometry Section */}
          <div className="space-y-2">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-600">
              Transform / Geometry
            </span>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-[#1e1e1e] border border-neutral-300/40 dark:border-neutral-800/40 rounded px-2 py-1">
                <span className="font-mono text-neutral-500 text-[10px]">X:</span>
                <input
                  type="number"
                  value={selectedElement.x}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, { x: parseInt(e.target.value) || 0 })
                  }
                  className="w-full bg-transparent outline-none text-right font-mono text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-[#1e1e1e] border border-neutral-300/40 dark:border-neutral-800/40 rounded px-2 py-1">
                <span className="font-mono text-neutral-500 text-[10px]">Y:</span>
                <input
                  type="number"
                  value={selectedElement.y}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, { y: parseInt(e.target.value) || 0 })
                  }
                  className="w-full bg-transparent outline-none text-right font-mono text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-[#1e1e1e] border border-neutral-300/40 dark:border-neutral-800/40 rounded px-2 py-1">
                <span className="font-mono text-neutral-500 text-[10px]">W:</span>
                <input
                  type="number"
                  value={selectedElement.width}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, { width: parseInt(e.target.value) || 0 })
                  }
                  className="w-full bg-transparent outline-none text-right font-mono text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-[#1e1e1e] border border-neutral-300/40 dark:border-neutral-800/40 rounded px-2 py-1">
                <span className="font-mono text-neutral-500 text-[10px]">H:</span>
                <input
                  type="number"
                  value={selectedElement.height}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, { height: parseInt(e.target.value) || 0 })
                  }
                  className="w-full bg-transparent outline-none text-right font-mono text-neutral-900 dark:text-neutral-100"
                />
              </div>
            </div>
          </div>

          {/* Color Section */}
          {selectedElement.type !== 'triangle' && (
            <div className="space-y-1.5">
              <label className="block text-neutral-500 dark:text-neutral-400 font-medium">
                Splat Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={selectedElement.color}
                  onChange={(e) => onUpdateElement(selectedElement.id, { color: e.target.value })}
                  className="w-7 h-7 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent p-0 cursor-pointer overflow-hidden leading-none shrink-0"
                />
                <input
                  type="text"
                  value={selectedElement.color}
                  onChange={(e) => onUpdateElement(selectedElement.id, { color: e.target.value })}
                  className="w-full px-2 py-1 font-mono uppercase bg-white dark:bg-[#1a1a1a] border border-neutral-300 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 outline-none rounded"
                />
              </div>

              {/* Color Presets */}
              <div className="flex flex-wrap gap-1 pt-1">
                {colors.map((c) => (
                  <button
                    key={c}
                    onClick={() => onUpdateElement(selectedElement.id, { color: c })}
                    style={{ backgroundColor: c }}
                    className={`w-4 h-4 rounded-full border cursor-pointer hover:scale-110 transition-transform ${
                      selectedElement.color.toLowerCase() === c.toLowerCase()
                        ? 'border-neutral-800 dark:border-neutral-200 scale-105'
                        : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Opacity Slider */}
          <div className="space-y-1">
            <div className="flex justify-between">
              <label className="text-neutral-500 dark:text-neutral-400 font-medium">
                Opacity
              </label>
              <span className="font-mono text-sky-500">{Math.round(selectedElement.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1.0"
              step="0.05"
              value={selectedElement.opacity}
              onChange={(e) =>
                onUpdateElement(selectedElement.id, { opacity: parseFloat(e.target.value) })
              }
              className="w-full accent-sky-500 cursor-pointer"
            />
          </div>

          {/* Rotation Slider */}
          <div className="space-y-1">
            <div className="flex justify-between">
              <label className="text-neutral-500 dark:text-neutral-400 font-medium">
                Rotation
              </label>
              <span className="font-mono text-sky-500">{(selectedElement.rotation || 0)}°</span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              step="5"
              value={selectedElement.rotation || 0}
              onChange={(e) =>
                onUpdateElement(selectedElement.id, { rotation: parseInt(e.target.value) })
              }
              className="w-full accent-sky-500 cursor-pointer"
            />
          </div>

          {/* Custom Text input if element type is Text */}
          {selectedElement.type === 'text' && (
            <div className="space-y-1.5 pt-1">
              <label className="block text-neutral-500 dark:text-neutral-400 font-medium">
                Text Content
              </label>
              <textarea
                rows={3}
                value={selectedElement.text || ''}
                onChange={(e) => onUpdateElement(selectedElement.id, { text: e.target.value })}
                className="w-full px-2 py-1.5 rounded border border-neutral-300 dark:border-neutral-800
                  bg-white dark:bg-[#1a1a1a] text-neutral-900 dark:text-neutral-100 outline-none
                  font-sans focus:border-sky-500 dark:focus:border-sky-500"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 border-b pb-2
            border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200"
          >
            <Settings size={14} className="text-neutral-500" />
            <h3 className="font-bold uppercase tracking-wider text-[11px]">
              Workspace Status
            </h3>
          </div>

          <p className="text-neutral-500 dark:text-neutral-400 leading-relaxed">
            Select a layer in either the <strong className="font-semibold text-neutral-700 dark:text-neutral-300">Viewport</strong> or <strong className="font-semibold text-neutral-700 dark:text-neutral-300">Layers Panel</strong> to view, inspect, and edit its attributes.
          </p>

          <div className="space-y-3 pt-2">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-600">
              System Indicators
            </span>

            <div className="space-y-2">
              <div className="flex justify-between items-center py-1 border-b border-neutral-100 dark:border-neutral-900">
                <span className="text-neutral-500 font-medium">Desktop Engine</span>
                <span className="text-teal-600 dark:text-teal-400 font-mono font-bold">READY</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-neutral-100 dark:border-neutral-900">
                <span className="text-neutral-500 font-medium">Renderer Mode</span>
                <span className="text-neutral-700 dark:text-neutral-300 font-mono">HTML5 / SVG</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-neutral-100 dark:border-neutral-900">
                <span className="text-neutral-500 font-medium">Panels Mounted</span>
                <span className="text-neutral-700 dark:text-neutral-300 font-mono">{panelsCount}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-neutral-100 dark:border-neutral-900">
                <span className="text-neutral-500 font-medium">Layout Slots</span>
                <span className="text-neutral-700 dark:text-neutral-300 font-mono">{layoutsCount} loaded</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-neutral-500 font-medium">Local DB Storage</span>
                <span className="text-sky-600 dark:text-sky-400 font-mono">ACTIVE (LS)</span>
              </div>
            </div>
          </div>

          <div className="p-3 bg-neutral-50 dark:bg-[#1a1a1a] rounded border border-neutral-200/50 dark:border-neutral-800/50 text-[11px] text-neutral-500 dark:text-neutral-500 space-y-1.5 leading-normal">
            <div className="flex items-center gap-1 text-neutral-700 dark:text-neutral-300 font-semibold">
              <Info size={12} className="text-neutral-400 shrink-0" />
              <span>DND Docking Guide:</span>
            </div>
            <p>
              Grab a panel by its tab. Drag it around to undock into a standalone window, or drop it on the illuminated blue regions at the layout boundaries to dock it.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
