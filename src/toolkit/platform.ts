/**
 * @file platform.ts
 * @description Pure platform detection, contracts, and observable platform registry.
 * 
 * ZIG-FIRST DESIGN PRINCIPLES:
 * 1. Zero Hidden Allocations: Plain object literals, fixed string literals.
 * 2. Explicit Control Flow: No hidden sniffing or mutated globals.
 * 3. Transparent Configuration: All platform decisions resolve to a static PlatformConfig.
 */

export type PlatformType = 'macos' | 'windows' | 'linux' | 'auto';

export type WindowControlsPosition = 'left' | 'right';
export type MenuBarMode = 'global' | 'in-window' | 'hidden';

/**
 * Host desktop/web shell runtime identifier.
 * Open-string union so custom native shells can register without modifying Core.
 */
export type HostShellKind = 'web' | 'tauri' | 'electron' | 'cef-winit' | (string & {});

/**
 * Native OS window drag delegation strategy:
 * - 'attribute': Emits `data-tauri-drag-region` (Tauri webview default).
 * - 'css-region': Applies `-webkit-app-region: drag` / `no-drag` via `[data-awe-css-drag-region="true"]`
 *   (Electron and CEF `CefDragHandler::OnDraggableRegionsChanged`).
 * - 'ipc': Invokes `bridge.startWindowDrag()` on primary pointerDown
 *   (CEF + winit `Window::drag_window()`, WebView2, custom native shells).
 * - 'hybrid': Emits both `data-tauri-drag-region` + CSS drag region attributes and IPC fallback.
 */
export type HostDragMode = 'attribute' | 'css-region' | 'ipc' | 'hybrid';

export type HostResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

/**
 * Host OS window bridge contract.
 * Decouples AWE's AppFrame and titlebar primitives from any single desktop wrapper
 * (Tauri, CEF + winit, Electron, WebView2, or pure browser).
 */
export interface HostWindowBridge {
  readonly kind: HostShellKind;
  readonly dragMode: HostDragMode;
  readonly startWindowDrag?: () => void;
  readonly startWindowResize?: (direction: HostResizeDirection) => void;
  readonly minimize?: () => void;
  readonly toggleMaximize?: () => void;
  readonly close?: () => void;
}

export interface CefWinitBridgeOptions {
  /** Defaults to 'ipc' when `startWindowDrag` is provided, otherwise 'css-region'. */
  readonly dragMode?: 'ipc' | 'css-region' | 'hybrid';
  readonly startWindowDrag?: () => void;
  readonly startWindowResize?: (direction: HostResizeDirection) => void;
  readonly minimize?: () => void;
  readonly toggleMaximize?: () => void;
  readonly close?: () => void;
}

export interface HostDragRegionAttributes {
  readonly 'data-awe-drag-region'?: 'true';
  readonly 'data-tauri-drag-region'?: 'true';
  readonly 'data-awe-css-drag-region'?: 'true';
}

/** Default bridge preserving Tauri `data-tauri-drag-region` compatibility. */
export const DEFAULT_TAURI_HOST_BRIDGE: HostWindowBridge = {
  kind: 'tauri',
  dragMode: 'attribute',
};

/** Preset bridge for Electron / Chromium `-webkit-app-region` shells. */
export const ELECTRON_HOST_BRIDGE: HostWindowBridge = {
  kind: 'electron',
  dragMode: 'css-region',
};

/**
 * Factory for CEF + winit host shells.
 * Supports both JS->Rust IPC (`winit::window::Window::drag_window()`) and
 * CEF `CefDragHandler::OnDraggableRegionsChanged` (`-webkit-app-region`).
 */
export function createCefWinitBridge(options: CefWinitBridgeOptions = {}): HostWindowBridge {
  const dragMode = options.dragMode ?? (options.startWindowDrag ? 'ipc' : 'css-region');
  return {
    kind: 'cef-winit',
    dragMode,
    startWindowDrag: options.startWindowDrag,
    startWindowResize: options.startWindowResize,
    minimize: options.minimize,
    toggleMaximize: options.toggleMaximize,
    close: options.close,
  };
}

const HOST_DRAG_EXCLUDED_SELECTOR =
  '[data-awe-no-drag="true"], .window-control-btn, .panel-header-btn, [data-dock-handle="true"], button, a, input, select, textarea, [role="button"], [contenteditable="true"]';

/**
 * Returns true if the event target is an interactive or explicitly excluded element
 * that must not initiate a native OS window drag or titlebar maximize toggle.
 */
export function isHostDragExcludedTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as { closest?: unknown }).closest !== 'function') {
    return false;
  }
  return Boolean((target as Element).closest(HOST_DRAG_EXCLUDED_SELECTOR));
}

const EMPTY_DRAG_ATTRIBUTES: HostDragRegionAttributes = {};
const ATTRIBUTE_DRAG_PROPS: HostDragRegionAttributes = {
  'data-awe-drag-region': 'true',
  'data-tauri-drag-region': 'true',
};
const CSS_REGION_DRAG_PROPS: HostDragRegionAttributes = {
  'data-awe-drag-region': 'true',
  'data-awe-css-drag-region': 'true',
};
const IPC_DRAG_PROPS: HostDragRegionAttributes = {
  'data-awe-drag-region': 'true',
};
const HYBRID_DRAG_PROPS: HostDragRegionAttributes = {
  'data-awe-drag-region': 'true',
  'data-tauri-drag-region': 'true',
  'data-awe-css-drag-region': 'true',
};

/**
 * Resolves static, zero-allocation DOM attributes for a host window drag region
 * based on the active HostWindowBridge.
 */
export function getHostDragRegionAttributes(
  enabled: boolean,
  bridge: HostWindowBridge = globalPlatformRegistry.getHostBridge()
): HostDragRegionAttributes {
  if (!enabled) return EMPTY_DRAG_ATTRIBUTES;
  switch (bridge.dragMode) {
    case 'attribute':
      return ATTRIBUTE_DRAG_PROPS;
    case 'css-region':
      return CSS_REGION_DRAG_PROPS;
    case 'ipc':
      return IPC_DRAG_PROPS;
    case 'hybrid':
      return HYBRID_DRAG_PROPS;
  }
}

/**
 * Triggers native host window dragging on primary pointerDown when the active bridge
 * uses 'ipc' or 'hybrid' drag mode (e.g. CEF + winit `Window::drag_window()`).
 * Returns true if the host bridge handled the drag.
 */
export function handleHostDragPointerDown(
  e: { readonly button?: number; readonly target: EventTarget | null },
  bridge: HostWindowBridge = globalPlatformRegistry.getHostBridge()
): boolean {
  if (bridge.dragMode !== 'ipc' && bridge.dragMode !== 'hybrid') return false;
  if (!bridge.startWindowDrag) return false;
  if (e.button !== undefined && e.button !== 0) return false;
  if (isHostDragExcludedTarget(e.target)) return false;
  bridge.startWindowDrag();
  return true;
}

/**
 * Triggers native host window maximize/restore on titlebar double-click when the
 * active bridge provides `toggleMaximize`.
 * Returns true if the host bridge handled the action.
 */
export function handleHostDragDoubleClick(
  e: { readonly target: EventTarget | null },
  bridge: HostWindowBridge = globalPlatformRegistry.getHostBridge()
): boolean {
  if (!bridge.toggleMaximize) return false;
  if (isHostDragExcludedTarget(e.target)) return false;
  bridge.toggleMaximize();
  return true;
}

/**
 * Open-string union for accent color tokens.
 * Allows core to define standard OS & branding presets ('sky', 'blue', 'indigo', 'purple',
 * 'pink', 'emerald', 'amber', 'rose', 'slate', 'system') while fully allowing custom hex,
 * rgb, or CSS variable strings without type friction or engine bloat.
 */
export type AccentColor = 
  | 'sky' 
  | 'blue' 
  | 'indigo' 
  | 'purple' 
  | 'pink' 
  | 'emerald' 
  | 'amber' 
  | 'rose' 
  | 'slate' 
  | 'system' 
  | (string & {});

export interface PlatformConfig {
  /** Target OS flavor */
  readonly platform: 'macos' | 'windows' | 'linux';
  /** Where window minimize/maximize/close controls live */
  readonly controlsPosition: WindowControlsPosition;
  /** Whether controls render as macOS traffic lights or Windows/Linux buttons */
  readonly useTrafficLights: boolean;
  /** Whether the menu bar lives at the top of the screen or inside the window */
  readonly menuBarMode: MenuBarMode;
  /** Title alignment inside the window titlebar */
  readonly titleAlignment: 'left' | 'center';
  /** Active accent color token, hex code, or CSS variable */
  readonly accentColor: AccentColor;
}

/**
 * Detects the host platform from userAgent / navigator without external dependencies.
 * Deterministic and synchronous.
 */
export function detectHostPlatform(): 'macos' | 'windows' | 'linux' {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent.toLowerCase();
  const platform = (navigator as unknown as { userAgentData?: { platform?: string }; platform?: string }).userAgentData?.platform?.toLowerCase() 
    || navigator.platform?.toLowerCase() 
    || '';

  if (platform.includes('mac') || ua.includes('macintosh') || ua.includes('mac os')) {
    return 'macos';
  }
  if (platform.includes('linux') || ua.includes('linux') || ua.includes('x11')) {
    return 'linux';
  }
  return 'windows';
}

/**
 * Pre-computed, immutable platform presets.
 */
export const PLATFORM_PRESETS: Record<'macos' | 'windows' | 'linux', PlatformConfig> = {
  macos: {
    platform: 'macos',
    controlsPosition: 'left',
    useTrafficLights: true,
    menuBarMode: 'global',
    titleAlignment: 'center',
    accentColor: 'blue',
  },
  windows: {
    platform: 'windows',
    controlsPosition: 'right',
    useTrafficLights: false,
    menuBarMode: 'in-window',
    titleAlignment: 'left',
    accentColor: 'sky',
  },
  linux: {
    platform: 'linux',
    controlsPosition: 'right',
    useTrafficLights: false,
    menuBarMode: 'in-window',
    titleAlignment: 'left',
    accentColor: 'emerald',
  },
};

export class PlatformRegistry {
  private overrideMode: PlatformType = 'auto';
  private accentColorOverride: AccentColor | null = null;
  private hostBridge: HostWindowBridge = DEFAULT_TAURI_HOST_BRIDGE;
  private readonly listeners = new Set<(config: PlatformConfig, mode: PlatformType) => void>();

  /**
   * Gets the currently registered native/web host window bridge.
   */
  public getHostBridge(): HostWindowBridge {
    return this.hostBridge;
  }

  /**
   * Registers a host window bridge (e.g. CEF + winit, Tauri, Electron, custom shell).
   * Emits an update so mounted AppFrame/titlebar surfaces refresh their drag attributes.
   */
  public setHostBridge(bridge: HostWindowBridge): void {
    if (this.hostBridge === bridge) return;
    this.hostBridge = bridge;
    this.notifyListeners();
  }

  /**
   * Gets the currently active platform configuration.
   */
  public getConfig(): PlatformConfig {
    const effectivePlatform = this.overrideMode === 'auto' ? detectHostPlatform() : this.overrideMode;
    const basePreset = PLATFORM_PRESETS[effectivePlatform];
    if (this.accentColorOverride) {
      return {
        ...basePreset,
        accentColor: this.accentColorOverride,
      };
    }
    return basePreset;
  }

  /**
   * Gets the configured mode ('auto' | 'macos' | 'windows' | 'linux').
   */
  public getMode(): PlatformType {
    return this.overrideMode;
  }

  /**
   * Gets the active accent color token or custom value.
   */
  public getAccentColor(): AccentColor {
    return this.getConfig().accentColor;
  }

  /**
   * Sets the active platform mode. Emits updates to all subscribers.
   */
  public setMode(mode: PlatformType): void {
    if (this.overrideMode === mode) return;
    this.overrideMode = mode;
    this.notifyListeners();
  }

  /**
   * Sets an explicit accent color override, or null to restore the platform default.
   */
  public setAccentColor(color: AccentColor | null): void {
    if (this.accentColorOverride === color) return;
    this.accentColorOverride = color;
    this.notifyListeners();
  }

  /**
   * Subscribes to platform configuration changes.
   * Returns a cleanup unsubscription function.
   */
  public subscribe(listener: (config: PlatformConfig, mode: PlatformType) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    const config = this.getConfig();
    for (const listener of this.listeners) {
      try {
        listener(config, this.overrideMode);
      } catch (err) {
        console.error('[PlatformRegistry] Listener error:', err);
      }
    }
  }
}

/** Global singleton platform registry */
export const globalPlatformRegistry = new PlatformRegistry();
