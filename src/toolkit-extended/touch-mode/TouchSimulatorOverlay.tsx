import React, { useState, useEffect } from 'react';
import { useTouchMode } from './TouchModeContext';
import { TOUCH_SLOP } from '../../toolkit/touchSlop';

/**
 * TouchSimulatorOverlay (Toolkit Extended - Dev Suite Tool)
 * Simulates a mobile/tablet touch environment on desktop pointer displays:
 * - Floating simulated touch pointer circle indicating finger contact area (~36px).
 * - Live Touch Slop boundary indicator (8px dotted radius).
 * - Live 400ms press-and-hold timer feedback when clicking and holding on handles.
 * - Mini floating HUD displaying current gesture state (Idle, Holding, Dragging, Docking).
 */
export const TouchSimulatorOverlay: React.FC = () => {
  const { isTouchMode, isSimulatedTouch, holdDurationMs } = useTouchMode();
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [isDown, setIsDown] = useState(false);
  const [downPos, setDownPos] = useState({ x: 0, y: 0 });
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!isSimulatedTouch) return;

    const onPointerMove = (e: PointerEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
    };

    const onPointerDown = (e: PointerEvent) => {
      setIsDown(true);
      setDownPos({ x: e.clientX, y: e.clientY });
      setElapsedMs(0);
    };

    const onPointerUp = () => {
      setIsDown(false);
      setElapsedMs(0);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [isSimulatedTouch]);

  // Timer loop when held down
  useEffect(() => {
    if (!isDown || !isSimulatedTouch) return;

    const interval = setInterval(() => {
      setElapsedMs((prev) => Math.min(holdDurationMs, prev + 20));
    }, 20);

    return () => clearInterval(interval);
  }, [isDown, isSimulatedTouch, holdDurationMs]);

  if (!isSimulatedTouch) return null;

  const dx = pos.x - downPos.x;
  const dy = pos.y - downPos.y;
  const dist = Math.hypot(dx, dy);
  const slop = TOUCH_SLOP.touch;
  const isSlopExceeded = isDown && dist >= slop;
  const isHoldComplete = isDown && !isSlopExceeded && elapsedMs >= holdDurationMs;

  return (
    <>
      {/* Floating Simulated Touch Contact Point */}
      <div
        className="fixed pointer-events-none z-[99998] transition-transform duration-75"
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          transform: 'translate(-50%, -50%)',
        }}
      >
        {/* Contact footprint (32px) */}
        <div
          className={`w-8 h-8 rounded-full border border-sky-400/50 bg-sky-400/20 backdrop-blur-xs flex items-center justify-center transition-all ${
            isDown ? 'scale-90 bg-sky-500/40 ring-2 ring-sky-400' : 'opacity-70'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
        </div>

        {/* Origin slop boundary when pointer is pressed */}
        {isDown && (
          <div
            className="fixed pointer-events-none"
            style={{
              left: `${downPos.x}px`,
              top: `${downPos.y}px`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            {/* 8px touch slop threshold circle */}
            <div
              className={`rounded-full border border-dashed transition-colors ${
                isSlopExceeded ? 'border-amber-400 bg-amber-400/10' : 'border-sky-400/60 bg-sky-400/5'
              }`}
              style={{
                width: `${(slop + 16) * 2}px`,
                height: `${(slop + 16) * 2}px`,
                margin: `-${slop + 16}px 0 0 -${slop + 16}px`,
              }}
              title="Touch slop threshold (8px)"
            />
          </div>
        )}
      </div>

      {/* Floating Touch HUD Widget */}
      <div className="fixed bottom-3 right-3 z-[99997] bg-neutral-900/90 dark:bg-black/90 border border-neutral-700/80 rounded-lg p-2.5 shadow-xl text-neutral-200 text-[11px] font-mono pointer-events-auto flex flex-col gap-1 min-w-[200px] select-none backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-neutral-700/60 pb-1 mb-1">
          <span className="font-semibold text-sky-400 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
            Touch Simulator
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold ${
              isTouchMode ? 'bg-emerald-500/20 text-emerald-400' : 'bg-neutral-800 text-neutral-400'
            }`}
          >
            {isTouchMode ? 'Touch Mode ON' : 'Touch Mode OFF'}
          </span>
        </div>

        <div className="flex justify-between text-neutral-400">
          <span>Slop Threshold:</span>
          <span className="text-neutral-200">{slop}px (Android)</span>
        </div>

        <div className="flex justify-between text-neutral-400">
          <span>Hold Threshold:</span>
          <span className="text-neutral-200">{holdDurationMs}ms</span>
        </div>

        <div className="flex justify-between text-neutral-400">
          <span>Gesture State:</span>
          <span
            className={`font-semibold ${
              isHoldComplete
                ? 'text-emerald-400'
                : isSlopExceeded
                  ? 'text-amber-400'
                  : isDown
                    ? 'text-sky-400'
                    : 'text-neutral-400'
            }`}
          >
            {isHoldComplete
              ? 'DOCK READY'
              : isSlopExceeded
                ? 'FLOAT DRAG'
                : isDown
                  ? `HOLDING (${elapsedMs}ms)`
                  : 'IDLE'}
          </span>
        </div>

        {/* Live hold progress bar */}
        {isDown && !isSlopExceeded && (
          <div className="w-full bg-neutral-800 h-1.5 rounded-full overflow-hidden mt-1">
            <div
              className={`h-full transition-all duration-75 ${
                isHoldComplete ? 'bg-emerald-400' : 'bg-sky-400'
              }`}
              style={{ width: `${(elapsedMs / holdDurationMs) * 100}%` }}
            />
          </div>
        )}
      </div>
    </>
  );
};

export default TouchSimulatorOverlay;
