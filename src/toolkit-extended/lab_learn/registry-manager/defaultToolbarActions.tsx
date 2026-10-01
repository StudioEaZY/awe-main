import React from 'react';
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  ArrowUp,
  ArrowDown,
  Minus,
  Columns,
  Eye,
  Crosshair,
  Grid,
  Layers,
  Copy,
  SlidersHorizontal,
  Settings2,
  Plus,
  Compass,
} from 'lucide-react';
import { ToolbarActionItemDef } from './types';

/**
 * getDefaultToolbarActions
 * Generates generic desktop toolbar action items for layout, alignment, view modes, and workspace settings.
 * Completely domain-agnostic: equally suitable for IDEs, financial terminals, simulation consoles, CAD, and HUDs.
 */
export function getDefaultToolbarActions(): ToolbarActionItemDef[] {
  return [
    {
      id: 'tb-group-add',
      title: 'Group & Cluster',
      category: 'Workspace',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 gap-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Create Group Container">
            <Plus size={14} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Stack Panels">
            <Layers size={14} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-view-mode',
      title: 'Workspace View Mode',
      category: 'View',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 gap-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Grid Layout">
            <Grid size={13} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Preview Mode">
            <Eye size={13} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Split Screen">
            <Columns size={13} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Focus Target">
            <Crosshair size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-align',
      title: 'Spatial Alignment',
      category: 'Layout',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 gap-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Left">
            <AlignLeft size={13} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Center">
            <AlignCenter size={13} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Right">
            <AlignRight size={13} />
          </button>
          <div className="w-[1px] h-3 bg-neutral-700 mx-0.5" />
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Top">
            <ArrowUp size={13} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Middle">
            <Minus size={13} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Bottom">
            <ArrowDown size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-align-left',
      title: 'Align Left Edges',
      category: 'Layout',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Left Edges">
            <AlignLeft size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-align-horiz',
      title: 'Align Horizontal Centers',
      category: 'Layout',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Horizontal Centers">
            <AlignCenter size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-align-right',
      title: 'Align Right Edges',
      category: 'Layout',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Right Edges">
            <AlignRight size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-align-top',
      title: 'Align Top Edges',
      category: 'Layout',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Top Edges">
            <ArrowUp size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-align-vert',
      title: 'Align Vertical Centers',
      category: 'Layout',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Vertical Centers">
            <Minus size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-align-bottom',
      title: 'Align Bottom Edges',
      category: 'Layout',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Align Bottom Edges">
            <ArrowDown size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-alignment-matrix',
      title: 'Alignment Matrix',
      category: 'Layout',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Open Alignment Matrix">
            <SlidersHorizontal size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-arrange-cluster',
      title: 'Z-Order & Layering',
      category: 'Layout',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 gap-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Bring to Front">
            <Layers size={13} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Bring Forward">
            <ArrowUp size={13} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Send Backward">
            <ArrowDown size={13} />
          </button>
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Send to Back">
            <Copy size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-navigation',
      title: 'Spatial Compass & Origin',
      category: 'Navigation',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Center Origin">
            <Compass size={13} />
          </button>
        </div>
      ),
    },
    {
      id: 'tb-settings',
      title: 'Configuration Settings',
      category: 'Settings',
      renderControls: () => (
        <div className="flex items-center bg-[#242424] border border-neutral-700/80 rounded p-1 shadow-xs">
          <button type="button" className="p-1 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded" title="Open Settings">
            <Settings2 size={13} />
          </button>
        </div>
      ),
    },
  ];
}
