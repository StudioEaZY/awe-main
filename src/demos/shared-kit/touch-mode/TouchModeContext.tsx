import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  TouchFeedbackEvent,
  dispatchHapticFeedback,
  emitTouchFeedbackEvent,
  VIBRATION_PATTERNS,
} from './touchFeedback';

export interface TouchHoldRingState {
  x: number;
  y: number;
  durationMs: number;
  startTime: number;
  isReady: boolean;
}

export interface TouchModeContextValue {
  isTouchMode: boolean;
  isSimulatedTouch: boolean;
  holdDurationMs: number;
  activeHoldRing: TouchHoldRingState | null;
  notificationMessage: string | null;
  toggleTouchMode: (forceState?: boolean) => void;
  toggleSimulatedTouch: (forceState?: boolean) => void;
  setHoldDurationMs: (ms: number) => void;
  startHoldRing: (x: number, y: number, durationMs?: number) => void;
  completeHoldRing: () => void;
  cancelHoldRing: () => void;
  triggerHaptic: (pattern?: number | number[]) => void;
  triggerNotification: (msg: string, duration?: number, detail?: Partial<TouchFeedbackEvent>) => void;
}

const TouchModeContext = createContext<TouchModeContextValue | null>(null);

/**
 * Checks if the current hardware/browser supports touch points.
 */
export function detectTouchCapability(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    // @ts-ignore - legacy vendor prefix
    (navigator.msMaxTouchPoints && navigator.msMaxTouchPoints > 0)
  );
}

export interface TouchModeProviderProps {
  children: React.ReactNode;
  defaultTouchMode?: boolean;
  defaultSimulatedTouch?: boolean;
  defaultHoldDurationMs?: number;
  /**
   * Custom haptic dispatcher override. Allows developers to plug in native bridge calls
   * (e.g., Capacitor, React Native, Tauri) or sound synthesizers without touching engine code.
   */
  customHapticHandler?: (pattern: number | number[]) => void;
  /**
   * Global callback fired whenever touch mode emits feedback (dock_engaged, hold_start, etc.).
   */
  onFeedback?: (event: TouchFeedbackEvent) => void;
}

/**
 * TouchModeProvider (Toolkit Extended)
 * Provides global Touch Mode orchestration, 400ms press-and-hold gating state,
 * pluggable haptic vibration dispatches, and radial feedback rendering.
 */
export const TouchModeProvider: React.FC<TouchModeProviderProps> = ({
  children,
  defaultTouchMode = false,
  defaultSimulatedTouch = false,
  defaultHoldDurationMs = 400,
  customHapticHandler,
  onFeedback,
}) => {
  // Developer manual toggle with persistent localStorage backup
  const [isTouchMode, setIsTouchMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return defaultTouchMode;
    const stored = localStorage.getItem('awe_touch_mode');
    return stored !== null ? stored === 'true' : defaultTouchMode;
  });

  const [isSimulatedTouch, setIsSimulatedTouch] = useState<boolean>(() => {
    if (typeof window === 'undefined') return defaultSimulatedTouch;
    const stored = localStorage.getItem('awe_simulated_touch');
    if (stored !== null) return stored === 'true';
    const touchStored = localStorage.getItem('awe_touch_mode');
    const touchActive = touchStored !== null ? touchStored === 'true' : defaultTouchMode;
    if (touchActive && !detectTouchCapability()) return true;
    return defaultSimulatedTouch;
  });

  const [holdDurationMs, setHoldDurationMs] = useState<number>(defaultHoldDurationMs);
  const [activeHoldRing, setActiveHoldRing] = useState<TouchHoldRingState | null>(null);
  const [notificationMessage, setNotificationMessage] = useState<string | null>(null);

  const toggleTouchMode = useCallback((forceState?: boolean) => {
    setIsTouchMode((prev) => {
      const next = typeof forceState === 'boolean' ? forceState : !prev;
      localStorage.setItem('awe_touch_mode', String(next));
      // Auto-synchronize simulated touch overlay on desktop displays without hardware touch
      if (!detectTouchCapability()) {
        setIsSimulatedTouch(next);
        localStorage.setItem('awe_simulated_touch', String(next));
      }
      return next;
    });
  }, []);

  const toggleSimulatedTouch = useCallback((forceState?: boolean) => {
    setIsSimulatedTouch((prev) => {
      const next = typeof forceState === 'boolean' ? forceState : !prev;
      localStorage.setItem('awe_simulated_touch', String(next));
      return next;
    });
  }, []);

  const startHoldRing = useCallback((x: number, y: number, durationMs = holdDurationMs) => {
    setActiveHoldRing({
      x,
      y,
      durationMs,
      startTime: Date.now(),
      isReady: false,
    });
  }, [holdDurationMs]);

  const completeHoldRing = useCallback(() => {
    setActiveHoldRing((prev) => (prev ? { ...prev, isReady: true } : null));
    // Auto-dismiss ring 250ms after completion
    setTimeout(() => {
      setActiveHoldRing(null);
    }, 250);
  }, []);

  const cancelHoldRing = useCallback(() => {
    setActiveHoldRing(null);
  }, []);

  const triggerHaptic = useCallback(
    (pattern: number | number[] = VIBRATION_PATTERNS.mediumPulse) => {
      if (customHapticHandler) {
        customHapticHandler(pattern);
        return;
      }
      dispatchHapticFeedback(pattern);
    },
    [customHapticHandler]
  );

  const triggerNotification = useCallback(
    (msg: string, duration = 2500, detail?: Partial<TouchFeedbackEvent>) => {
      setNotificationMessage(msg);
      const feedbackEv: TouchFeedbackEvent = {
        type: detail?.type || 'dock_engaged',
        panelId: detail?.panelId,
        panelTitle: detail?.panelTitle,
        message: msg,
        timestamp: Date.now(),
      };

      emitTouchFeedbackEvent(feedbackEv);

      if (onFeedback) {
        onFeedback(feedbackEv);
      }

      setTimeout(() => {
        setNotificationMessage((current) => (current === msg ? null : current));
      }, duration);
    },
    [onFeedback]
  );

  // Sync state to body/html attribute for global touch styling and detection hooks
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const isAnyTouch = isTouchMode || isSimulatedTouch;
      if (isAnyTouch) {
        document.documentElement.setAttribute('data-awe-touch-mode', 'true');
      } else {
        document.documentElement.removeAttribute('data-awe-touch-mode');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('awe:touch-mode-disabled'));
        }
      }

      if (isSimulatedTouch) {
        document.documentElement.setAttribute('data-awe-simulated-touch', 'true');
      } else {
        document.documentElement.removeAttribute('data-awe-simulated-touch');
      }
    }
  }, [isTouchMode, isSimulatedTouch]);

  const value = useMemo<TouchModeContextValue>(
    () => ({
      isTouchMode,
      isSimulatedTouch,
      holdDurationMs,
      activeHoldRing,
      notificationMessage,
      toggleTouchMode,
      toggleSimulatedTouch,
      setHoldDurationMs,
      startHoldRing,
      completeHoldRing,
      cancelHoldRing,
      triggerHaptic,
      triggerNotification,
    }),
    [
      isTouchMode,
      isSimulatedTouch,
      holdDurationMs,
      activeHoldRing,
      notificationMessage,
      toggleTouchMode,
      toggleSimulatedTouch,
      startHoldRing,
      completeHoldRing,
      cancelHoldRing,
      triggerHaptic,
      triggerNotification,
    ]
  );

  return <TouchModeContext.Provider value={value}>{children}</TouchModeContext.Provider>;
};

/**
 * Access the Touch Mode state and gesture helpers.
 * Gracefully provides inert fallbacks if called outside TouchModeProvider.
 */
export function useTouchMode(): TouchModeContextValue {
  const ctx = useContext(TouchModeContext);
  if (!ctx) {
    return {
      isTouchMode: false,
      isSimulatedTouch: false,
      holdDurationMs: 400,
      activeHoldRing: null,
      notificationMessage: null,
      toggleTouchMode: () => {},
      toggleSimulatedTouch: () => {},
      setHoldDurationMs: () => {},
      startHoldRing: () => {},
      completeHoldRing: () => {},
      cancelHoldRing: () => {},
      triggerHaptic: () => {},
      triggerNotification: () => {},
    };
  }
  return ctx;
}
