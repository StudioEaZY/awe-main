import { AnimationConfig, AnimationSpeed, AnimationEasing, AnimationListener } from './types';

export const SPEED_DURATIONS: Record<AnimationSpeed, number> = {
  instant: 0,
  snappy: 150,
  smooth: 220,
  relaxed: 350,
};

export const EASING_PRESETS: Record<AnimationEasing, string> = {
  standard: 'cubic-bezier(0.16, 1, 0.3, 1)',
  snappy: 'cubic-bezier(0.2, 0, 0, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  linear: 'linear',
};

const DEFAULT_CONFIG: AnimationConfig = {
  enabled: true,
  speed: 'smooth',
  easing: 'standard',
  dockScale: 0.98,
};

/**
 * AnimationController (Toolkit Extended)
 * 
 * Manages spatial transition speeds, easing curves, and DOM CSS variables
 * for zoning-agnostic fluid docking, resizing, and dragging animations.
 */
export class AnimationController {
  private config: AnimationConfig = { ...DEFAULT_CONFIG };
  private listeners = new Set<AnimationListener>();

  constructor() {
    this.applyToDOM();
  }

  public getConfig(): AnimationConfig {
    return { ...this.config };
  }

  public setConfig(patch: Partial<AnimationConfig>): void {
    this.config = { ...this.config, ...patch };
    this.applyToDOM();
    this.notify();
  }

  public setSpeed(speed: AnimationSpeed): void {
    this.setConfig({ speed });
  }

  public setEasing(easing: AnimationEasing | string): void {
    this.setConfig({ easing });
  }

  public setEnabled(enabled: boolean): void {
    this.setConfig({ enabled });
  }

  public toggleEnabled(): boolean {
    const next = !this.config.enabled;
    this.setEnabled(next);
    return next;
  }

  public getEffectiveDurationMs(): number {
    if (!this.config.enabled || this.config.speed === 'instant') {
      return 0;
    }
    if (this.config.customDurationMs !== undefined) {
      return Math.max(0, this.config.customDurationMs);
    }
    return SPEED_DURATIONS[this.config.speed] ?? SPEED_DURATIONS.smooth;
  }

  public getEffectiveEasing(): string {
    const easing = this.config.easing;
    if (easing in EASING_PRESETS) {
      return EASING_PRESETS[easing as AnimationEasing];
    }
    return easing || EASING_PRESETS.standard;
  }

  public subscribe(listener: AnimationListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public resetToDefaults(): void {
    this.config = { ...DEFAULT_CONFIG };
    this.applyToDOM();
    this.notify();
  }

  private applyToDOM(): void {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;
    const durationMs = this.getEffectiveDurationMs();
    const easing = this.getEffectiveEasing();
    const scale = this.config.dockScale ?? 0.98;

    root.style.setProperty('--awe-transition-duration', `${durationMs}ms`);
    root.style.setProperty('--awe-transition-easing', easing);
    root.style.setProperty('--awe-dock-scale', `${scale}`);

    if (!this.config.enabled || durationMs === 0) {
      root.setAttribute('data-awe-animated', 'false');
    } else {
      root.setAttribute('data-awe-animated', 'true');
    }
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.getConfig());
      } catch (err) {
        console.error('[AnimationController] Listener error:', err);
      }
    }
  }
}

export const globalAnimationController = new AnimationController();
