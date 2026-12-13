import React, { useEffect, useState } from 'react';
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
import {
  globalIconRegistry,
  IconPack,
  IconRenderProps,
  IconRenderer,
  IconTier,
} from '../../toolkit/IconRegistry';

export type IconComponent = IconRenderer;

/**
 * Tiered Lucide Icon Pack (Zero-Cost Opt-Out Default for Toolkit Extended).
 * Updating or overriding an icon in `globalIconRegistry` updates every consumer reactively.
 */
export const DEFAULT_ICON_PACK: IconPack = {
  controls: {
    undock: AppWindow,
    dock: Anchor,
    fullscreen: Maximize,
    unfullscreen: Minimize2,
    popout: ExternalLink,
    minimize: Minimize2,
    collapse: Minimize2,
    maximize: Maximize2,
    expand: Maximize2,
    fold: Minimize2,
    unfold: Maximize2,
    close: X,
    x: X,
    times: X,
    cancel: X,
  },
  chrome: {
    grip: GripHorizontal,
    chevron: ChevronRight,
    separator: Minus,
    menu: Menu,
    more: MoreHorizontal,
    tabs: FolderKanban,
    plus: Plus,
    minus: Minus,
    check: Check,
    lock: Lock,
    unlock: Unlock,
  },
  workspace: {
    layoutTop: LayoutPanelTop,
    layoutLeft: LayoutPanelLeft,
    group: Layers,
    layers: Layers,
    orientation: RefreshCw,
    reset: RotateCcw,
    undo: Undo,
    redo: Redo,
    compass: Compass,
    sliders: Sliders,
    slidersHorizontal: SlidersHorizontal,
    grid: Grid,
    search: Search,
    copy: Copy,
    paste: Clipboard,
    clear: Trash2,
    rename: Type,
    save: Save,
    folder: Folder,
    folderOpen: FolderOpen,
    settings: Settings,
    eye: Eye,
  },
  app: {
    tool: Wrench,
    tag: Tag,
    object: Box,
    script: FileCode,
    play: Play,
    filter: Filter,
    pointer: MousePointer,
    move: MousePointer,
    cursor: MousePointer2,
    select: MousePointer2,
    crosshair: Crosshair,
    image: Image,
    package: Package,
    zoom: ZoomIn,
    'zoom-in': ZoomIn,
    sparkles: Sparkles,
    help: HelpCircle,
  },
  dev: {
    terminal: Terminal,
    activity: Activity,
  },
};

let packRegistered = false;

export function registerDefaultIconPack(force = false): void {
  if (packRegistered && !force) return;
  globalIconRegistry.registerPack(DEFAULT_ICON_PACK);
  packRegistered = true;
}

// Populate Core's globalIconRegistry when Extended iconRegistry is imported
registerDefaultIconPack();

/**
 * Override any icon globally across Core, Extended, and Application chrome.
 */
export function setIconOverride(
  nameOrTier: string,
  componentOrId: IconComponent | string,
  maybeComponent?: IconComponent
): void {
  if (typeof componentOrId === 'string' && maybeComponent) {
    globalIconRegistry.override(nameOrTier as IconTier, componentOrId, maybeComponent);
    return;
  }
  if (typeof componentOrId === 'function') {
    globalIconRegistry.override(nameOrTier, componentOrId);
  }
}

export function clearIconOverrides(): void {
  globalIconRegistry.clearOverrides();
}

export interface IconProps extends IconRenderProps {
  name: string;
  tier?: IconTier;
}

/**
 * Single Source of Truth Reactive Icon Component.
 * Subscribes to `globalIconRegistry` so centralized updates reflect everywhere immediately.
 */
export const Icon: React.FC<IconProps> = ({
  name,
  tier,
  size = 13,
  className = '',
  style,
}) => {
  const [, setTick] = useState(() => globalIconRegistry.getVersion());

  useEffect(() => {
    registerDefaultIconPack();
    return globalIconRegistry.subscribe(() => {
      setTick(globalIconRegistry.getVersion());
    });
  }, []);

  const Comp =
    (tier ? globalIconRegistry.resolve(tier, name) : null) ??
    globalIconRegistry.resolveAny(name) ??
    Sparkles;

  return <Comp size={size} className={className} style={style} />;
};

export default Icon;
