import React, { useState, useEffect } from 'react';
import { useTouchMode } from '../../touch-mode';
import { TOUCH_SLOP } from '../../../../toolkit/touchSlop';

/**
 * TouchSimulatorOverlay (Toolkit Extended Labs - Dev Suite Tool)
 * Simulates a mobile/tablet touch environment on desktop pointer displays:
 * - Floating simulated touch pointer circle indicating finger contact area (~38px).
 * - Live Touch Slop boundary indicator (8px dotted radius).
 * - Real-time Armed Docking state telemetry (Tap Grip to Arm, Move Window, Dock Drag).
 * - Zero gate timers: instantaneous touch response with WCAG 2.5.7 compliance.
 */
export const TouchSimulatorOverlay: React.FC = () => {
  const { isSimulatedTouch } = useTouchMode();
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [isDown, setIsDown] = useState(false);
  const [downPos, setDownPos] = useState({ x: 0, y: 0 });
  const [isArmed, setIsArmed] = useState(false);

  useEffect(() => {
    if (!isSimulatedTouch) return;

    const onPointerMove = (e: PointerEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
    };

    const onPointerDown = (e: PointerEvent) => {
      setIsDown(true);
      setDownPos({ x: e.clientX, y: e.clientY });
    };

    const onPointerUp = () => {
      setIsDown(false);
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

  // Synchronize armed state with DOM attribute
  useEffect(() => {
    if (!isSimulatedTouch) return;

    const checkArmed = () => {
      const isDraggingEl = document.querySelector('[data-awe-dragging="true"]');
      setIsArmed(Boolean(isDraggingEl));
    };

    const interval = setInterval(checkArmed, 100);
    checkArmed();
    return () => clearInterval(interval);
  }, [isSimulatedTouch]);

  if (!isSimulatedTouch) return null;

  const distance = isDown ? Math.hypot(pos.x - downPos.x, pos.y - downPos.y) : 0;
  const isMoved = isDown && distance >= TOUCH_SLOP.touch;

  return (
    <div className="pointer-events-none fixed inset-0 z-[890] overflow-hidden select-none">
      {/* 1. Touch Target Fingerprint Circle */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-75"
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          width: '38px',
          height: '38px',
          backgroundColor: isDown
            ? isArmed
              ? 'rgba(56, 189, 248, 0.35)'
              : isMoved
              ? 'rgba(16, 185, 129, 0.25)'
              : 'rgba(56, 189, 248, 0.2)'
            : 'rgba(255, 255, 255, 0.08)',
          border: isDown
            ? isArmed
              ? '2px solid rgba(56, 189, 248, 0.9)'
              : isMoved
              ? '2px solid rgba(16, 185, 129, 0.8)'
              : '2px solid rgba(56, 189, 248, 0.8)'
            : '1px solid rgba(255, 255, 255, 0.3)',
          boxShadow: isDown ? '0 0 16px rgba(56, 189, 248, 0.4)' : 'none',
          transform: `translate(-50%, -50%) scale(${isDown ? 0.92 : 1})`,
        }}
      />

      {/* 2. Dotted Touch Slop Boundary (Visualized around down position while pressed) */}
      {isDown && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-amber-400/50"
          style={{
            left: `${downPos.x}px`,
            top: `${downPos.y}px`,
            width: `${TOUCH_SLOP.touch * 2}px`,
            height: `${TOUCH_SLOP.touch * 2}px`,
          }}
        />
      )}

      {/* 3. Mini Telemetry HUD badge */}
      <div
        className="absolute bottom-4 left-4 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-neutral-900/90 border border-neutral-700/80 text-[11px] font-mono text-neutral-300 backdrop-blur-md shadow-xl"
      >
        <span className={`w-2 h-2 rounded-full ${isArmed ? 'bg-sky-400 animate-ping' : 'bg-emerald-400 animate-pulse'}`} />
        <span className="font-semibold text-sky-400">TOUCH SIMULATOR</span>
        <span className="text-neutral-500">|</span>
        <span className={isArmed ? 'text-sky-300 font-bold' : ''}>
          {isArmed
            ? isMoved ? 'ARMED: DOCK DRAGGING' : 'ARMED: TAP ZONE OR DRAG'
            : isMoved ? 'DRAGGING (MOVE WINDOW)' : isDown ? 'TOUCH DOWN (TAP GRIP)' : 'TAP GRIP TO ARM'}
        </span>
        <span className="text-neutral-500">|</span>
        <span>SLOP: {TOUCH_SLOP.touch}px</span>
      </div>
    </div>
  );
};
