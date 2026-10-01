import React, { useEffect, useState } from 'react';
import { useTouchMode } from './TouchModeContext';

/**
 * RadialHoldIndicator (Toolkit Extended)
 * Renders an animated SVG progress ring directly around the user's touch/stylus contact point
 * during a 400ms press-and-hold docking gesture.
 * When the 400ms threshold is reached, triggers a visual pulse ring signifying dock-drop readiness.
 */
export const RadialHoldIndicator: React.FC = () => {
  const { activeHoldRing } = useTouchMode();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!activeHoldRing) {
      setProgress(0);
      return;
    }

    const { startTime, durationMs } = activeHoldRing;
    let animFrame: number;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(1, elapsed / durationMs);
      setProgress(pct);

      if (pct < 1) {
        animFrame = requestAnimationFrame(tick);
      }
    };

    animFrame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animFrame);
  }, [activeHoldRing]);

  if (!activeHoldRing) return null;

  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progress * circumference;
  const isComplete = activeHoldRing.isReady || progress >= 1;

  return (
    <div
      className="fixed pointer-events-none z-[9999] select-none"
      style={{
        left: `${activeHoldRing.x}px`,
        top: `${activeHoldRing.y}px`,
        transform: 'translate(-50%, -50%)',
      }}
    >
      <div className="relative flex items-center justify-center">
        {/* Ambient background blur disk */}
        <div
          className={`absolute rounded-full transition-all duration-200 ${
            isComplete
              ? 'w-14 h-14 bg-sky-500/25 ring-2 ring-sky-400 scale-110 animate-pulse'
              : 'w-12 h-12 bg-neutral-900/60 dark:bg-black/70 backdrop-blur-xs'
          }`}
        />

        {/* SVG Circular Progress Meter */}
        <svg
          width={56}
          height={56}
          viewBox="0 0 56 56"
          className="relative -rotate-90 transform drop-shadow-md"
        >
          {/* Background track */}
          <circle
            cx={28}
            cy={28}
            r={radius}
            fill="transparent"
            stroke="currentColor"
            strokeWidth={3}
            className="text-white/20 dark:text-white/10"
          />

          {/* Progress fill stroke */}
          <circle
            cx={28}
            cy={28}
            r={radius}
            fill="transparent"
            stroke="currentColor"
            strokeWidth={3.5}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className={`transition-colors duration-150 ${
              isComplete ? 'text-emerald-400 stroke-emerald-400' : 'text-sky-400 stroke-sky-400'
            }`}
          />
        </svg>

        {/* Center icon / status pip */}
        <div className="absolute flex flex-col items-center justify-center pointer-events-none">
          {isComplete ? (
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-ping" />
          )}
        </div>
      </div>
    </div>
  );
};

export default RadialHoldIndicator;
