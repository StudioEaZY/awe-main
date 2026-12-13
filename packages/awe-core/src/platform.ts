/**
 * @file platform.ts
 * @description Pure platform detection, host window bridge contracts, and observable platform registry.
 */

export type PlatformType = 'macos' | 'windows' | 'linux' | 'auto';
export type WindowControlsPosition = 'left' | 'right';
export type MenuBarMode = 'global' | 'in-window' | 'hidden';

export type HostShellKind = 'web' | 'tauri' | 'electron' | 'cef-winit' | (string & {});
export type HostDragMode = 'attribute' | 'css-region' | 'ipc' | 'hybrid';
export type HostResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

/**
 * Window descriptor passed to `HostWindowBridge.openPopoutWindow` when detaching a panel.
 */
export interface PopoutWindowSpec {
  readonly panelId: string;
  /** Sanitized window label (e.g. `awe-popout-panel-1`). */
  readonly label: string;
  readonly title: string;
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly x?: number;
  readonly y?: number;
  readonly decorations?: boolean;
}

/**
 * Host OS window bridge contract.
 * Decouples AWE's AppFrame, titlebar, and popout primitives from any single desktop wrapper
 * (Tauri v2, CEF + winit, Electron, WebView2, or pure browser).
 */
export interface HostWindowBridge {
  readonly kind: HostShellKind;
  readonly dragMode: HostDragMode;
  readonly hasNativeWindowControls?: boolean;
  readonly startWindowDrag?: () => void;
  readonly startWindowResize?: (direction: HostResizeDirection) => void;
  readonly minimize?: () => void;
  readonly toggleMaximize?: () => void;
  readonly close?: () => void;
  readonly openPopoutWindow?: (spec: PopoutWindowSpec) => Promise<boolean> | boolean;
  readonly closePopoutWindow?: (panelId: string) => Promise<void> | void;
}

export interface CefWinitBridgeOptions {
  readonly dragMode?: 'ipc' | 'css-region' | 'hybrid';
  readonly startWindowDrag?: () => void;
  readonly startWindowResize?: (direction: HostResizeDirection) => void;
  readonly minimize?: () => void;
  readonly toggleMaximize?: () => void;
  readonly close?: () => void;
  readonly openPopoutWindow?: (spec: PopoutWindowSpec) => Promise<boolean> | boolean;
  readonly closePopoutWindow?: (panelId: string) => Promise<void> | void;
}

export interface TauriWindowLike {
  startDragging(): Promise<void> | void;
  minimize(): Promise<void> | void;
  toggleMaximize(): Promise<void> | void;
  close(): Promise<void> | void;
}

export interface TauriWebviewWindowInstanceLike {
  once?(event: string, handler: (event?: any) => void): Promise<unknown> | void;
  close?(): Promise<void> | void;
  setFocus?(): Promise<void> | void;
}

export type TauriWebviewWindowConstructorLike = new (
  label: string,
  options: Record<string, any>
) => TauriWebviewWindowInstanceLike;

export interface TauriBridgeOptions {
  /** Pass `getCurrentWindow` from `@tauri-apps/api/window` (or a lazy window handle getter). */
  readonly getCurrentWindow: () => TauriWindowLike;
  /** Optional `WebviewWindow` constructor from `@tauri-apps/api/webviewWindow` for native OS popouts. */
  readonly WebviewWindow?: TauriWebviewWindowConstructorLike;
  /** Optional `getByLabel` helper (e.g. `WebviewWindow.getByLabel`) to close/focus existing popouts cleanly. */
  readonly getWindowByLabel?: (label: string) => Promise<TauriWindowLike | null> | TauriWindowLike | null;
  /** Drag mode (`'hybrid'` recommended on Tauri v2 for both `data-tauri-drag-region` and `startDragging()`). */
  readonly dragMode?: HostDragMode;
  /** Whether popout WebviewWindows should use native OS decorations (`false` recommended for custom shell). */
  readonly popoutDecorations?: boolean;
}

export interface HostDragRegionAttributes {
  readonly 'data-awe-drag-region'?: 'true';
  readonly 'data-tauri-drag-region'?: 'true';
  readonly 'data-awe-css-drag-region'?: 'true';
}

export function isTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return '__TAURI_INTERNALS__' in window || '__TAURI__' in window;
}

export function sanitizeWindowLabel(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || `win-${Date.now()}`;
}

export const DEFAULT_TAURI_HOST_BRIDGE: HostWindowBridge = {
  kind: 'tauri',
  dragMode: 'attribute',
};

export const ELECTRON_HOST_BRIDGE: HostWindowBridge = {
  kind: 'electron',
  dragMode: 'css-region',
};

export function createCefWinitBridge(options: CefWinitBridgeOptions = {}): HostWindowBridge {
  const dragMode = options.dragMode ?? (options.startWindowDrag ? 'ipc' : 'css-region');
  const hasControls = Boolean(options.minimize || options.toggleMaximize || options.close);
  return {
    kind: 'cef-winit',
    dragMode,
    hasNativeWindowControls: hasControls,
    startWindowDrag: options.startWindowDrag,
    startWindowResize: options.startWindowResize,
    minimize: options.minimize,
    toggleMaximize: options.toggleMaximize,
    close: options.close,
    openPopoutWindow: options.openPopoutWindow,
    closePopoutWindow: options.closePopoutWindow,
  };
}

/**
 * Creates a full Tauri v2 HostWindowBridge without introducing a hard dependency on `@tauri-apps/api`.
 */
export function createTauriHostBridge(options: TauriBridgeOptions): HostWindowBridge {
  const {
    getCurrentWindow,
    WebviewWindow,
    getWindowByLabel,
    dragMode = 'hybrid',
    popoutDecorations = false,
  } = options;

  const safeWin = (): TauriWindowLike | null => {
    try {
      return getCurrentWindow();
    } catch {
      return null;
    }
  };

  return {
    kind: 'tauri',
    dragMode,
    hasNativeWindowControls: true,
    startWindowDrag: () => {
      void safeWin()?.startDragging?.();
    },
    minimize: () => {
      void safeWin()?.minimize?.();
    },
    toggleMaximize: () => {
      void safeWin()?.toggleMaximize?.();
    },
    close: () => {
      void safeWin()?.close?.();
    },
    openPopoutWindow: WebviewWindow
      ? async (spec: PopoutWindowSpec) => {
          try {
            const webview = new WebviewWindow(spec.label, {
              url: spec.url,
              title: spec.title,
              width: spec.width,
              height: spec.height,
              x: spec.x,
              y: spec.y,
              decorations: spec.decorations ?? popoutDecorations,
              resizable: true,
              focus: true,
            });
            if (typeof webview.once === 'function') {
              return await new Promise<boolean>((resolve) => {
                let settled = false;
                const finish = (ok: boolean) => {
                  if (settled) return;
                  settled = true;
                  resolve(ok);
                };
                webview.once!('tauri://created', () => finish(true));
                webview.once!('tauri://error', (err: any) => {
                  console.error('[AWE Tauri Popout] Failed to create WebviewWindow:', err);
                  finish(false);
                });
                // Fallback resolve if Tauri v2 window already initialized before listener attached
                setTimeout(() => finish(true), 250);
              });
            }
            return true;
          } catch (err) {
            console.error('[AWE Tauri Popout] Error spawning WebviewWindow:', err);
            return false;
          }
        }
      : undefined,
    closePopoutWindow: async (panelId: string) => {
      const label = `awe-popout-${sanitizeWindowLabel(panelId)}`;
      if (getWindowByLabel) {
        try {
          const target = await getWindowByLabel(label);
          if (target) {
            await target.close();
            return;
          }
        } catch {
          // Fall back to closing current window
        }
      }
      await safeWin()?.close?.();
    },
  };
}

const HOST_DRAG_EXCLUDED_SELECTOR =
  '[data-awe-no-drag="true"], .window-control-btn, .panel-header-btn, .awe-window-btn, .awe-control-btn, [data-dock-handle="true"], button, a, input, select, textarea, [role="button"], [contenteditable="true"]';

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

export function handleHostDragDoubleClick(
  e: { readonly target: EventTarget | null },
  bridge: HostWindowBridge = globalPlatformRegistry.getHostBridge()
): boolean {
  if (!bridge.toggleMaximize) return false;
  if (isHostDragExcludedTarget(e.target)) return false;
  bridge.toggleMaximize();
  return true;
}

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
  readonly platform: 'macos' | 'windows' | 'linux';
  readonly controlsPosition: WindowControlsPosition;
  readonly useTrafficLights: boolean;
  readonly menuBarMode: MenuBarMode;
  readonly titleAlignment: 'left' | 'center';
  readonly accentColor: AccentColor;
}

export function detectHostPlatform(): 'macos' | 'windows' | 'linux' {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent.toLowerCase();
  const platform =
    (navigator as unknown as { userAgentData?: { platform?: string }; platform?: string }).userAgentData?.platform?.toLowerCase() ||
    navigator.platform?.toLowerCase() ||
    '';

  if (platform.includes('mac') || ua.includes('macintosh') || ua.includes('mac os')) {
    return 'macos';
  }
  if (platform.includes('linux') || ua.includes('linux') || ua.includes('x11')) {
    return 'linux';
  }
  return 'windows';
}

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

  public getHostBridge(): HostWindowBridge {
    return this.hostBridge;
  }

  public setHostBridge(bridge: HostWindowBridge): void {
    if (this.hostBridge === bridge) return;
    this.hostBridge = bridge;
    this.notifyListeners();
  }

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

  public getMode(): PlatformType {
    return this.overrideMode;
  }

  public getAccentColor(): AccentColor {
    return this.getConfig().accentColor;
  }

  public setMode(mode: PlatformType): void {
    if (this.overrideMode === mode) return;
    this.overrideMode = mode;
    this.notifyListeners();
  }

  public setAccentColor(color: AccentColor | null): void {
    if (this.accentColorOverride === color) return;
    this.accentColorOverride = color;
    this.notifyListeners();
  }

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

export const globalPlatformRegistry = new PlatformRegistry();
