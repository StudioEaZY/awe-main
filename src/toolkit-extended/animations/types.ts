export type AnimationSpeed = 'instant' | 'snappy' | 'smooth' | 'relaxed';

export type AnimationEasing = 'standard' | 'snappy' | 'spring' | 'linear';

export interface AnimationConfig {
  /** Master animation toggle */
  enabled: boolean;
  /** Speed preset */
  speed: AnimationSpeed;
  /** Optional custom duration in milliseconds */
  customDurationMs?: number;
  /** Easing curve preset or cubic-bezier string */
  easing: AnimationEasing | (string & {});
  /** Docking entrance scale (default 0.98) */
  dockScale?: number;
}

export type AnimationListener = (config: AnimationConfig) => void;
