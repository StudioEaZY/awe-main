/**
 * @file PlatformWindowControls.tsx
 * @description Native-feeling window controls for macOS (traffic lights) and Windows/Linux.
 * 
 * ZIG-FIRST DESIGN PRINCIPLES:
 * 1. Zero Hidden Allocations: Static style strings, pure props interface.
 * 2. Explicit Visibility: Every glyph and color transition is readable at a glance.
 * 3. Transparent Delegation: Calls explicit callbacks without synthetic wrappers.
 */

import React, { useState } from 'react';
import { PlatformConfig } from '../../../toolkit/platform';

export interface PlatformWindowControlsProps {
  readonly config: PlatformConfig;
  readonly onClose?: () => void;
  readonly onMinimize?: () => void;
  readonly onMaximize?: () => void;
  readonly isMaximized?: boolean;
}

/**
 * Window controls component that adapts to macOS traffic lights or Windows/Linux buttons.
 */
export default function PlatformWindowControls({
  config,
  onClose,
  onMinimize,
  onMaximize,
  isMaximized = false,
}: PlatformWindowControlsProps) {
  const [isHovered, setIsHovered] = useState(false);

  // ---------------------------------------------------------------------------
  // 1. macOS Traffic Lights (Close / Minimize / Zoom)
  // ---------------------------------------------------------------------------
  if (config.useTrafficLights) {
    return (
      <div 
        data-awe-no-drag="true"
        className="flex items-center gap-2 group/traffic py-1 select-none"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        role="group"
        aria-label="macOS Window Controls"
      >
        {/* Red: Close */}
        <button
          type="button"
          onClick={onClose}
          title="Close (Cmd+W)"
          aria-label="Close window"
          className="w-3 h-3 rounded-full bg-[#ff5f56] border border-[#e0443e] flex items-center justify-center text-[#4c0000] focus:outline-none transition-transform active:scale-90"
        >
          {isHovered && (
            <svg width="6" height="6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          )}
        </button>

        {/* Amber: Minimize */}
        <button
          type="button"
          onClick={onMinimize}
          title="Minimize (Cmd+M)"
          aria-label="Minimize window"
          className="w-3 h-3 rounded-full bg-[#ffbd2e] border border-[#dea123] flex items-center justify-center text-[#5c3e00] focus:outline-none transition-transform active:scale-90"
        >
          {isHovered && (
            <svg width="6" height="6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          )}
        </button>

        {/* Green: Zoom / Fullscreen */}
        <button
          type="button"
          onClick={onMaximize}
          title={isMaximized ? "Exit Fullscreen" : "Zoom / Fullscreen (Ctrl+Cmd+F)"}
          aria-label={isMaximized ? "Exit Fullscreen" : "Zoom Fullscreen"}
          className="w-3 h-3 rounded-full bg-[#27c93f] border border-[#1aab29] flex items-center justify-center text-[#004d00] focus:outline-none transition-transform active:scale-90"
        >
          {isHovered && (
            <svg width="6" height="6" viewBox="0 0 24 24" fill="currentColor">
              <path d="M4 4h7v2H6v5H4V4zm16 16h-7v-2h5v-5h2v7z" />
            </svg>
          )}
        </button>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. Windows / Linux Window Controls (Minimize / Maximize / Close)
  // ---------------------------------------------------------------------------
  return (
    <div 
      data-awe-no-drag="true"
      className="flex items-stretch h-full select-none -my-2 -mr-3"
      role="group"
      aria-label="Window Controls"
    >
      {/* Minimize */}
      <button
        type="button"
        onClick={onMinimize}
        title="Minimize"
        aria-label="Minimize"
        className="w-10 h-8 flex items-center justify-center text-neutral-400 hover:text-neutral-100 hover:bg-neutral-300/40 dark:hover:bg-neutral-800 transition-colors focus:outline-none"
      >
        <svg width="10" height="1" viewBox="0 0 10 1" fill="currentColor">
          <rect width="10" height="1" />
        </svg>
      </button>

      {/* Maximize / Restore */}
      <button
        type="button"
        onClick={onMaximize}
        title={isMaximized ? "Restore Down" : "Maximize"}
        aria-label={isMaximized ? "Restore Down" : "Maximize"}
        className="w-10 h-8 flex items-center justify-center text-neutral-400 hover:text-neutral-100 hover:bg-neutral-300/40 dark:hover:bg-neutral-800 transition-colors focus:outline-none"
      >
        {isMaximized ? (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="2.5" y="0.5" width="7" height="7" />
            <rect x="0.5" y="2.5" width="7" height="7" fill="transparent" />
          </svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="0.5" y="0.5" width="9" height="9" />
          </svg>
        )}
      </button>

      {/* Close */}
      <button
        type="button"
        onClick={onClose}
        title="Close"
        aria-label="Close"
        className="w-11 h-8 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-red-600 transition-colors focus:outline-none"
      >
        <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
          <line x1="1" y1="1" x2="11" y2="11" />
          <line x1="11" y1="1" x2="1" y2="11" />
        </svg>
      </button>
    </div>
  );
}
