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
  private readonly listeners = new Set<(config: PlatformConfig, mode: PlatformType) => void>();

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
