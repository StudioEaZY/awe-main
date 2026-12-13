/**
 * Touch Mode Feedback Examples & Recipes (Toolkit Extended)
 *
 * This file provides developer-facing recipes and pre-configured patterns for:
 * 1. Haptic vibration sequences (mobile & tablet hardware).
 * 2. Non-hardware audio blip fallbacks (laptops and desktops).
 * 3. Micro-notification dispatchers (toasts & status bar telemetry).
 * 4. Pluggable custom feedback handlers that can be injected into TouchModeProvider
 *    without modifying Toolkit Core or Toolkit Extended source files.
 */

// ============================================================================
// 1. STANDARD VIBRATION PROFILES (navigator.vibrate)
// ============================================================================

export const VIBRATION_PATTERNS = {
  /**
   * Subtle single tick (15ms).
   * Ideal for button taps, tab selection, or minor boundary graze.
   */
  subtleTap: 15,

  /**
   * Medium single pulse (40ms).
   * Standard gesture confirmation.
   */
  mediumPulse: 40,

  /**
   * Double pulse sequence ([20ms pulse, 40ms gap, 20ms pulse]).
   * Dispatched when 400ms press-and-hold timer completes and dock mode engages.
   */
  dockEngaged: [20, 40, 20],

  /**
   * Triple crescendo pulse ([30ms, 50ms gap, 40ms, 30ms gap, 60ms]).
   * Dispatched when a panel successfully drops and locks into a docking slot.
   */
  dockSuccess: [30, 50, 40, 30, 60],

  /**
   * Warning / Slop Lockout pulse ([50ms, 100ms gap, 50ms]).
   * Dispatched if a gesture moves too early or attempts an illegal zone drop.
   */
  warningAlert: [50, 100, 50],

  /**
   * Dock Cancelled pulse ([15ms, 30ms gap, 15ms]).
   * Dispatched when user presses Escape, right-clicks, or releases on self to abort docking.
   */
  dockCancelled: [15, 30, 15],

  /**
   * Escalating ramp-up pulse ([10ms, 30ms gap, 20ms, 30ms gap, 40ms]).
   * Useful for progressive countdowns.
   */
  rampUp: [10, 30, 20, 30, 40],
} as const;

export type VibrationProfileName = keyof typeof VIBRATION_PATTERNS;

// ============================================================================
// 2. HARDWARE-SAFE VIBRATION DISPATCHER
// ============================================================================

/**
 * Safely dispatches a vibration pattern to the browser.
 * If the device lacks physical vibration hardware or blocks vibration permissions,
 * it silently no-ops without throwing errors, allowing visual feedback to take over.
 */
export function dispatchHapticFeedback(pattern: number | readonly number[] | number[]): boolean {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator && typeof navigator.vibrate === 'function') {
    try {
      return navigator.vibrate(pattern as any);
    } catch {
      return false;
    }
  }
  return false;
}

// ============================================================================
// 3. SYNTHETIC AUDIO FEEDBACK (Laptop & Desktop Fallback)
// ============================================================================

let sharedAudioCtx: AudioContext | null = null;

/**
 * Generates a clean, subtle audio pip using the Web Audio API.
 * Ideal for laptop/desktop workstations without physical vibration motors.
 */
export function playSyntheticAudioPip(frequency = 520, durationSeconds = 0.04, gainLevel = 0.08): void {
  if (typeof window === 'undefined') return;

  try {
    const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtxClass) return;

    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtxClass();
    }

    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume();
    }

    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, sharedAudioCtx.currentTime);

    gain.gain.setValueAtTime(gainLevel, sharedAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, sharedAudioCtx.currentTime + durationSeconds);

    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);

    osc.start();
    osc.stop(sharedAudioCtx.currentTime + durationSeconds);
  } catch {
    // Silent fallback if audio context is blocked by user gesture policy
  }
}

// ============================================================================
// 4. MICRO-NOTIFICATION & TOAST EVENT DISPATCHERS
// ============================================================================

export interface TouchFeedbackEvent {
  type: 'hold_start' | 'dock_engaged' | 'hold_cancelled' | 'dock_cancelled' | 'dock_success' | 'close_tapped';
  panelId?: string;
  panelTitle?: string;
  message?: string;
  timestamp: number;
}

/**
 * Dispatches custom workspace-level feedback events onto the global window.
 * Applications can listen to `awe:touch-feedback` to trigger custom toast components,
 * status bar text, or analytics.
 */
export function emitTouchFeedbackEvent(detail: TouchFeedbackEvent): void {
  if (typeof window !== 'undefined') {
    const event = new CustomEvent('awe:touch-feedback', { detail });
    window.dispatchEvent(event);
  }
}

// ============================================================================
// 5. DEVELOPER USAGE RECIPES & INTEGRATION EXAMPLES
// ============================================================================

/**
 * EXAMPLE 1: Custom Feedback Handler without modifying Core or Extended
 *
 * ```tsx
 * import React from 'react';
 * import { TouchModeProvider } from '@/toolkit-extended/touch-mode';
 * import {
 *   VIBRATION_PATTERNS,
 *   dispatchHapticFeedback,
 *   playSyntheticAudioPip
 * } from '@/toolkit-extended/touch-mode/examples';
 *
 * export function CustomApp() {
 *   const handleCustomFeedback = (event) => {
 *     if (event.type === 'dock_engaged') {
 *       // 1. Physical vibration if supported
 *       const didVibrate = dispatchHapticFeedback(VIBRATION_PATTERNS.dockEngaged);
 *
 *       // 2. Audio pip fallback on desktop/laptop
 *       if (!didVibrate) {
 *         playSyntheticAudioPip(640, 0.05);
 *       }
 *
 *       // 3. Custom toast
 *       console.log(`[Dock Feedback]: ${event.message}`);
 *     }
 *   };
 *
 *   return (
 *     <TouchModeProvider
 *       defaultTouchMode={true}
 *       onFeedback={handleCustomFeedback}
 *     >
 *       <MyWorkspaceView />
 *     </TouchModeProvider>
 *   );
 * }
 * ```
 */

/**
 * EXAMPLE 2: Listening to Touch Feedback from any React Component
 *
 * ```tsx
 * import { useEffect, useState } from 'react';
 *
 * export function StatusBarFeedbackWidget() {
 *   const [statusText, setStatusText] = useState('Workspace Ready');
 *
 *   useEffect(() => {
 *     const listener = (e: CustomEvent) => {
 *       if (e.detail?.message) {
 *         setStatusText(e.detail.message);
 *       }
 *     };
 *     window.addEventListener('awe:touch-feedback' as any, listener);
 *     return () => window.removeEventListener('awe:touch-feedback' as any, listener);
 *   }, []);
 *
 *   return <div className="text-xs font-mono text-sky-400">{statusText}</div>;
 * }
 * ```
 */

/**
 * EXAMPLE 3: Creating a Custom Developer Cancellation Trigger (Zero Engine Changes)
 *
 * Developers can define custom cancellation triggers using the exact same first-class
 * `(context) => teardown` contract used by Core defaults:
 *
 * ```tsx
 * import { useWorkspaceState, DockCancellationTrigger } from '@/toolkit';
 *
 * // Example: Cancel dock drag if the user presses 'q' or 'c'
 * const createKeyShortcutCancelTrigger = (keyToWatch = 'q'): DockCancellationTrigger => {
 *   return ({ cancel }) => {
 *     const handler = (e: KeyboardEvent) => {
 *       if (e.key.toLowerCase() === keyToWatch.toLowerCase()) {
 *         e.preventDefault();
 *         cancel(`custom-key-${keyToWatch}`);
 *       }
 *     };
 *     window.addEventListener('keydown', handler, true);
 *     return () => window.removeEventListener('keydown', handler, true);
 *   };
 * };
 *
 * export function CustomWorkspace() {
 *   const workspace = useWorkspaceState({
 *     systemLayouts: MY_LAYOUTS,
 *     dockCancellationConfig: {
 *       cancelOnEscape: true,
 *       cancelOnRightClick: true,
 *       cancelOnSelfDrop: true,
 *       cancelOnMultiTouch: false, // optional multi-touch cancel
 *       customTriggers: [createKeyShortcutCancelTrigger('q')],
 *     },
 *   });
 *
 *   return <WorkspaceLayout {...workspace} onCancelDock={workspace.handleCancelDock} />;
 * }
 * ```
 */
