import React, { useLayoutEffect, useRef, useState } from 'react';
import { Layers } from 'lucide-react';
import type { ContextualTabTarget, Rect } from '../../../toolkit/engine/types';

const VIEWPORT_MARGIN = 12;

export interface ClampedFloatingBadgeProps {
  readonly anchorRect: Rect;
  readonly text: string;
  readonly tone?: 'default' | 'blocked' | 'tab';
}

/**
 * Viewport-clamped floating pill (z-890) shared by visualizers so helper text
 * is always readable on top and never clipped by narrow boxes or screen edges.
 */
export const ClampedFloatingBadge: React.FC<ClampedFloatingBadgeProps> = ({
  anchorRect,
  text,
  tone = 'default',
}) => {
  const pillRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>(() => ({
    left: Math.round(anchorRect.x + anchorRect.width / 2),
    top: Math.round(anchorRect.y + anchorRect.height / 2),
  }));

  useLayoutEffect(() => {
    const el = pillRef.current;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const pillW = el ? el.offsetWidth : 0;
    const pillH = el ? el.offsetHeight : 0;

    const anchorX = anchorRect.x + anchorRect.width / 2;
    const anchorY = anchorRect.y + anchorRect.height / 2;
    const minLeft = VIEWPORT_MARGIN + pillW / 2;
    const maxLeft = Math.max(minLeft, vw - VIEWPORT_MARGIN - pillW / 2);
    const minTop = VIEWPORT_MARGIN + pillH / 2;
    const maxTop = Math.max(minTop, vh - VIEWPORT_MARGIN - pillH / 2);

    const nextLeft = Math.round(Math.min(maxLeft, Math.max(minLeft, anchorX)));
    const nextTop = Math.round(Math.min(maxTop, Math.max(minTop, anchorY)));

    setPos((prev) =>
      prev.left === nextLeft && prev.top === nextTop ? prev : { left: nextLeft, top: nextTop }
    );
  }, [anchorRect.x, anchorRect.y, anchorRect.width, anchorRect.height, text]);

  const toneClass =
    tone === 'blocked'
      ? 'bg-amber-950/95 border-amber-400 text-amber-200'
      : tone === 'tab'
        ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
        : 'bg-neutral-950/95 border-neutral-500 text-white';

  return (
    <div
      ref={pillRef}
      data-seam-helper-pill="true"
      style={{
        position: 'fixed',
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        transform: 'translate(-50%, -50%)',
        width: 'max-content',
      }}
      className={`z-[890] pointer-events-none px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold shadow-2xl border max-w-[calc(100vw-24px)] whitespace-normal break-words text-center leading-snug ${toneClass}`}
    >
      {text}
    </div>
  );
};

export interface ContextualTabOverlayProps {
  readonly target: ContextualTabTarget;
}

/**
 * Shared contextual Header Tab-Strip / Panel-Handle tab stacking preview.
 * Takes strict priority over split bands so center space stays clean for auto-floating.
 */
export const ContextualTabOverlay: React.FC<ContextualTabOverlayProps> = ({ target }) => {
  const { hotspotRect, panelRect, panelTitle, hotspotKind, isAlreadyTabbed } = target;
  const hotspotLabel = hotspotKind === 'tab-strip' ? 'Tab Strip' : 'Panel Handle';
  const badgeText = isAlreadyTabbed
    ? `Stack Tab into "${panelTitle}" (${hotspotLabel})`
    : `Convert "${panelTitle}" to Tab Stack (${hotspotLabel})`;

  return (
    <div data-awe-contextual-tab-overlay="true" className="fixed inset-0 pointer-events-none z-[880]">
      {/* Panel body outline */}
      <div
        style={{
          position: 'fixed',
          left: `${Math.round(panelRect.x)}px`,
          top: `${Math.round(panelRect.y)}px`,
          width: `${Math.round(panelRect.width)}px`,
          height: `${Math.round(panelRect.height)}px`,
        }}
        className="rounded-lg border-2 border-emerald-400/90 bg-emerald-500/12 shadow-[inset_0_0_24px_rgba(16,185,129,0.22)] transition-all duration-75"
      />

      {/* Glowing hotspot strip/handle bar */}
      <div
        style={{
          position: 'fixed',
          left: `${Math.round(hotspotRect.x - 4)}px`,
          top: `${Math.round(hotspotRect.y - 4)}px`,
          width: `${Math.max(24, Math.round(hotspotRect.width + 8))}px`,
          height: `${Math.max(20, Math.round(hotspotRect.height + 8))}px`,
        }}
        className="rounded-md border-2 border-emerald-300 bg-emerald-400/30 shadow-[0_0_16px_rgba(52,211,153,0.75)] flex items-center justify-center"
      >
        <Layers size={12} className="text-emerald-100 drop-shadow" />
      </div>

      <ClampedFloatingBadge
        anchorRect={{
          x: hotspotRect.x,
          y: hotspotRect.y + hotspotRect.height + 24,
          width: Math.max(hotspotRect.width, panelRect.width),
          height: 28,
        }}
        text={badgeText}
        tone="tab"
      />
    </div>
  );
};

export default ContextualTabOverlay;
