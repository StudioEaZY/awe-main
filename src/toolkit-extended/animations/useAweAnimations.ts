import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  globalAnimationController, 
  SPEED_DURATIONS, 
  EASING_PRESETS 
} from './AnimationController';
import { AnimationConfig, AnimationSpeed, AnimationEasing } from './types';

export interface UseAweAnimationsResult {
  config: AnimationConfig;
  durationMs: number;
  easing: string;
  isAnimated: boolean;
  setSpeed: (speed: AnimationSpeed) => void;
  setEasing: (easing: AnimationEasing | string) => void;
  setEnabled: (enabled: boolean) => void;
  toggleEnabled: () => void;
  setCustomDuration: (ms?: number) => void;
  resetDefaults: () => void;
  speedDurations: Record<AnimationSpeed, number>;
  easingPresets: Record<AnimationEasing, string>;
}

/**
 * useAweAnimations Hook (Toolkit Extended)
 * 
 * Provides reactive access to global spatial animation speed and easing controls.
 */
export function useAweAnimations(): UseAweAnimationsResult {
  const [config, setConfigState] = useState<AnimationConfig>(() => globalAnimationController.getConfig());

  useEffect(() => {
    return globalAnimationController.subscribe((nextConfig) => {
      setConfigState(nextConfig);
    });
  }, []);

  const setSpeed = useCallback((speed: AnimationSpeed) => {
    globalAnimationController.setSpeed(speed);
  }, []);

  const setEasing = useCallback((easing: AnimationEasing | string) => {
    globalAnimationController.setEasing(easing);
  }, []);

  const setEnabled = useCallback((enabled: boolean) => {
    globalAnimationController.setEnabled(enabled);
  }, []);

  const toggleEnabled = useCallback(() => {
    globalAnimationController.toggleEnabled();
  }, []);

  const setCustomDuration = useCallback((ms?: number) => {
    globalAnimationController.setConfig({ customDurationMs: ms });
  }, []);

  const resetDefaults = useCallback(() => {
    globalAnimationController.resetToDefaults();
  }, []);

  const durationMs = useMemo(() => globalAnimationController.getEffectiveDurationMs(), [config]);
  const easing = useMemo(() => globalAnimationController.getEffectiveEasing(), [config]);
  const isAnimated = config.enabled && durationMs > 0;

  return {
    config,
    durationMs,
    easing,
    isAnimated,
    setSpeed,
    setEasing,
    setEnabled,
    toggleEnabled,
    setCustomDuration,
    resetDefaults,
    speedDurations: SPEED_DURATIONS,
    easingPresets: EASING_PRESETS,
  };
}
