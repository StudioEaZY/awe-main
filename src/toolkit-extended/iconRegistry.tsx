import React from 'react';
import {
  AppWindow,
  Anchor,
  Maximize,
  ExternalLink,
  Minimize2,
  Maximize2,
  X,
  LayoutPanelTop,
  LayoutPanelLeft,
  Plus,
  Layers,
  FolderOpen,
  Save,
  Copy,
  Clipboard,
  Trash2,
  Type,
  FolderKanban,
  Lock,
  Unlock,
  Sliders,
  Grid,
  Search,
  ChevronRight,
  HelpCircle,
  Terminal,
  Eye,
  Check,
  Sparkles,
  GripHorizontal,
  RefreshCw,
  RotateCcw,
  Wrench,
  Tag,
  Box,
  FileCode,
  SlidersHorizontal,
  Play,
  Filter,
  Folder,
  MousePointer,
  MousePointer2,
  Minus,
  Crosshair,
  Image,
  Package,
  Undo,
  Redo,
  ZoomIn,
  Compass,
  Activity,
  Settings,
  Menu,
  MoreHorizontal,
} from 'lucide-react';

export type IconComponent = React.ComponentType<{
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}>;

// Internal override store for custom application & domain icons
const iconOverrides = new Map<string, IconComponent>();

/**
 * 1-3 Line Codebase-Wide Override:
 * Call `setIconOverride('undock', MyCustomIconComponent)` anywhere in your app
 * to override or register an icon across the entire workspace engine.
 */
export function setIconOverride(name: string, component: IconComponent): void {
  iconOverrides.set(name.toLowerCase(), component);
}

/**
 * Clear custom overrides
 */
export function clearIconOverrides(): void {
  iconOverrides.clear();
}

/**
 * Built-in default windowing & workspace engine icons.
 * Strictly domain-neutral: contains layout, navigation, windowing, and generic operator icons.
 */
const defaultIcons: Record<string, IconComponent> = {
  undock: AppWindow,
  dock: Anchor,
  fullscreen: Maximize,
  popout: ExternalLink,
  minimize: Minimize2,
  maximize: Maximize2,
  fold: Minimize2,
  unfold: Maximize2,
  close: X,
  x: X,
  times: X,
  cancel: X,
  layoutTop: LayoutPanelTop,
  layoutLeft: LayoutPanelLeft,
  plus: Plus,
  minus: Minus,
  group: Layers,
  folder: Folder,
  folderOpen: FolderOpen,
  save: Save,
  copy: Copy,
  paste: Clipboard,
  clear: Trash2,
  rename: Type,
  tabs: FolderKanban,
  lock: Lock,
  unlock: Unlock,
  sliders: Sliders,
  grid: Grid,
  search: Search,
  chevron: ChevronRight,
  help: HelpCircle,
  terminal: Terminal,
  eye: Eye,
  check: Check,
  sparkles: Sparkles,
  grip: GripHorizontal,
  orientation: RefreshCw,
  reset: RotateCcw,
  tool: Wrench,
  tag: Tag,
  object: Box,
  script: FileCode,
  play: Play,
  filter: Filter,
  slidersHorizontal: SlidersHorizontal,
  pointer: MousePointer,
  move: MousePointer,
  cursor: MousePointer2,
  select: MousePointer2,
  separator: Minus,
  crosshair: Crosshair,
  image: Image,
  package: Package,
  undo: Undo,
  redo: Redo,
  zoom: ZoomIn,
  'zoom-in': ZoomIn,
  layers: Layers,
  compass: Compass,
  activity: Activity,
  settings: Settings,
  menu: Menu,
  more: MoreHorizontal,
};

export interface IconProps {
  name: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Single Source of Truth Icon Component.
 * Supports custom overrides, standard defaults, and graceful fallbacks.
 */
export const Icon: React.FC<IconProps> = ({
  name,
  size = 13,
  className = '',
  style,
}) => {
  const normalizedKey = name.toLowerCase();

  // 1. Check custom overrides first
  if (iconOverrides.has(normalizedKey)) {
    const CustomComponent = iconOverrides.get(normalizedKey)!;
    return <CustomComponent size={size} className={className} style={style} />;
  }

  // 2. Check default built-in icons
  const DefaultComponent = defaultIcons[normalizedKey] || defaultIcons[name];
  if (DefaultComponent) {
    return <DefaultComponent size={size} className={className} style={style} />;
  }

  // 3. Fallback: if close/cancel/x requested, return X; otherwise fallback icon
  if (normalizedKey === 'x' || normalizedKey === 'close' || normalizedKey === 'times' || normalizedKey === 'cancel') {
    return <X size={size} className={className} style={style} />;
  }

  return <Sparkles size={size} className={className} style={style} />;
};

export default Icon;
