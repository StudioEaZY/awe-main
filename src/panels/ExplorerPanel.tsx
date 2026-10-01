import React, { useState } from 'react';
import { Folder, FolderOpen, FileJson, FileText, FileCode, Search, Terminal, ChevronRight, ChevronDown } from 'lucide-react';

interface FileTreeItem {
  name: string;
  type: 'file' | 'folder';
  fileType?: 'json' | 'md' | 'ts' | 'css';
  children?: FileTreeItem[];
  content?: string;
}

interface ExplorerPanelProps {
  onOpenFile: (name: string, content: string) => void;
}

export default function ExplorerPanel({ onOpenFile }: ExplorerPanelProps) {
  const [search, setSearch] = useState('');
  const [collapsedDirs, setCollapsedDirs] = useState<Record<string, boolean>>({
    'src': false,
    'assets': false,
    'configs': false,
  });

  const files: FileTreeItem[] = [
    {
      name: 'configs',
      type: 'folder',
      children: [
        {
          name: 'workspace_docking.json',
          type: 'file',
          fileType: 'json',
          content: '{\n  "version": "1.0.0",\n  "gridSnap": true,\n  "gridSize": 20,\n  "dockingZones": ["left", "right", "bottom", "center"],\n  "floatingWindowsEnabled": true\n}',
        },
        {
          name: 'preset_developer.json',
          type: 'file',
          fileType: 'json',
          content: '{\n  "layoutsName": "Developer Mode",\n  "panels": [\n    {"id": "viewport", "zone": "center"},\n    {"id": "layers", "zone": "left"},\n    {"id": "properties", "zone": "right"},\n    {"id": "console", "zone": "bottom"}\n  ]\n}',
        },
      ],
    },
    {
      name: 'src',
      type: 'folder',
      children: [
        {
          name: 'App.tsx',
          type: 'file',
          fileType: 'ts',
          content: 'import React from "react";\nimport DockWorkspace from "./components/Workspace";\n\nexport default function App() {\n  return <DockWorkspace theme="dark" />;\n}',
        },
        {
          name: 'types.ts',
          type: 'file',
          fileType: 'ts',
          content: 'export type PanelType = "properties" | "layers" | "explorer" | "console";',
        },
        {
          name: 'index.css',
          type: 'file',
          fileType: 'css',
          content: '@import "tailwindcss";\n\n/* Desktop environment scrollbars */\n::-webkit-scrollbar {\n  width: 6px;\n}',
        },
      ],
    },
    {
      name: 'assets',
      type: 'folder',
      children: [
        {
          name: 'brand_vector.svg',
          type: 'file',
          fileType: 'md',
          content: '<svg viewBox="0 0 100 100">\n  <circle cx="50" cy="50" r="40" fill="indigo"/>\n</svg>',
        },
      ],
    },
    {
      name: 'README.md',
      type: 'file',
      fileType: 'md',
      content: '# Desktop Layout Studio\n\nWelcome back to the native-grade browser IDE concept! This application lets you drag and drop, resize, dock, and undock panels on the fly.\n\n### Interactive Hotkeys\n- Double-click file to load content\n- Drag headings to undock into windows\n- Use theme controls in structural header to switch light/dark views.',
    },
  ];

  const toggleDir = (dir: string) => {
    setCollapsedDirs((prev) => ({
      ...prev,
      [dir]: !prev[dir],
    }));
  };

  const getFileIcon = (item: FileTreeItem) => {
    if (item.type === 'folder') {
      return null; // Handle separately with Chevron
    }
    switch (item.fileType) {
      case 'json':
        return <FileJson size={13} className="text-amber-500" />;
      case 'md':
        return <FileText size={13} className="text-sky-500" />;
      case 'ts':
        return <FileCode size={13} className="text-blue-500" />;
      case 'css':
        return <FileCode size={13} className="text-pink-500" />;
      default:
        return <FileText size={13} className="text-neutral-500" />;
    }
  };

  const renderTree = (items: FileTreeItem[], path = '') => {
    return items
      .filter((item) => {
        if (!search) return true;
        return item.name.toLowerCase().includes(search.toLowerCase());
      })
      .map((item) => {
        const fullPath = path ? `${path}/${item.name}` : item.name;

        if (item.type === 'folder') {
          const isCollapsed = collapsedDirs[item.name] ?? false;
          return (
            <div key={fullPath} className="space-y-0.5">
              <button
                onClick={() => toggleDir(item.name)}
                className="w-full flex items-center gap-1.5 py-1 px-1.5 rounded text-left hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-700 dark:text-neutral-300 transition-colors cursor-pointer"
              >
                <span className="text-neutral-400">
                  {isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                </span>
                <span className="text-yellow-600 dark:text-yellow-500 shrink-0">
                  {isCollapsed ? <Folder size={13} /> : <FolderOpen size={13} />}
                </span>
                <span className="truncate font-medium">{item.name}</span>
              </button>
              {!isCollapsed && item.children && (
                <div className="pl-4 border-l border-neutral-200/50 dark:border-neutral-800/50 ml-2.5">
                  {renderTree(item.children, fullPath)}
                </div>
              )}
            </div>
          );
        }

        return (
          <button
            key={fullPath}
            onDoubleClick={() => onOpenFile(item.name, item.content || '')}
            title="Double click to load in Console"
            className="w-full flex items-center gap-1.5 py-1 px-1.5 rounded text-left hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-600 dark:text-neutral-400 group transition-colors cursor-pointer"
          >
            <span className="w-3" /> {/* Spacer */}
            <span className="shrink-0">{getFileIcon(item)}</span>
            <span className="truncate group-hover:text-neutral-900 dark:group-hover:text-neutral-100 font-sans">
              {item.name}
            </span>
          </button>
        );
      });
  };

  return (
    <div className="flex flex-col h-full w-full select-none text-xs text-neutral-800 dark:text-neutral-200">
      {/* Search Input Bar */}
      <div className="p-2 border-b shrink-0 bg-neutral-50 dark:bg-[#1a1a1a] border-neutral-200 dark:border-neutral-800">
        <div className="relative flex items-center">
          <Search size={12} className="absolute left-2 text-neutral-400" />
          <input
            type="text"
            placeholder="Search files..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-7 pr-2 py-1 rounded border outline-none font-sans font-medium transition-colors
              bg-white dark:bg-[#121212] border-neutral-300 dark:border-neutral-800
              text-neutral-900 dark:text-neutral-100 focus:border-sky-500 dark:focus:border-sky-500 placeholder:text-neutral-400"
          />
        </div>
      </div>

      {/* Directory Browser View */}
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        <div className="flex items-center gap-1 px-1.5 py-1 text-[10px] font-mono text-neutral-400 dark:text-[#666] font-bold uppercase">
          PROJECT EXPLORER
        </div>
        {renderTree(files)}
      </div>

      {/* Help tooltip footer */}
      <div className="p-2 border-t shrink-0 text-[10px] font-mono text-neutral-400 dark:text-neutral-500 bg-neutral-50 dark:bg-[#1a1a1a] border-neutral-200 dark:border-neutral-800 flex items-center gap-1.5 leading-normal">
        <Terminal size={11} className="text-sky-500" />
        <span>Double-click a file to print content in the console.</span>
      </div>
    </div>
  );
}
