import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, GripVertical, Wrench, Smartphone } from 'lucide-react';
import { useTouchMode } from '../toolkit-extended/touch-mode';

interface DevPillProps {
  onOpenMenu: () => void;
  onOpenDocs: () => void;
}

export default function DevPill({ onOpenMenu, onOpenDocs }: DevPillProps) {
  const { isTouchMode, toggleTouchMode } = useTouchMode();

  // Restore position from localStorage or default to bottom-right
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    const saved = localStorage.getItem('AWE_DEV_DOCS_PILL_POS');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // ignore
      }
    }
    return { x: Math.max(20, window.innerWidth - 300), y: Math.max(20, window.innerHeight - 60) };
  });

  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; startX: number; startY: number }>({
    mouseX: 0,
    mouseY: 0,
    startX: 0,
    startY: 0,
  });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartRef.current.mouseX;
      const dy = e.clientY - dragStartRef.current.mouseY;

      const newX = Math.max(10, Math.min(window.innerWidth - 300, dragStartRef.current.startX + dx));
      const newY = Math.max(10, Math.min(window.innerHeight - 50, dragStartRef.current.startY + dy));

      setPos({ x: newX, y: newY });
    };

    const handleMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
        localStorage.setItem('AWE_DEV_DOCS_PILL_POS', JSON.stringify(pos));
      }
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, pos]);

  const handleMouseDown = (e: React.MouseEvent) => {
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      startX: pos.x,
      startY: pos.y,
    };
    setIsDragging(true);
  };

  return (
    <div
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      className="fixed z-[1001] flex items-center select-none shadow-2xl border border-sky-500/40 bg-neutral-900/95 hover:bg-neutral-900 text-white rounded-full px-3 py-1.5 backdrop-blur-md transition-shadow group cursor-default"
    >
      {/* Drag handle */}
      <div
        onMouseDown={handleMouseDown}
        className="cursor-grab active:cursor-grabbing p-0.5 text-neutral-400 hover:text-sky-400 mr-1.5"
        title="Drag pill anywhere"
      >
        <GripVertical size={14} />
      </div>

      {/* Dev Menu button */}
      <button
        type="button"
        onClick={onOpenMenu}
        className="cursor-pointer flex items-center gap-1.5 text-xs font-semibold text-neutral-200 hover:text-white transition-colors pr-2 border-r border-neutral-700/80"
        title="Open Dev Suite (Alt + Shift + M)"
      >
        <Wrench size={13} className="text-sky-400" />
        <span>Dev Hub</span>
      </button>

      {/* 1-click Touch Mode toggle */}
      <button
        type="button"
        onClick={() => toggleTouchMode()}
        className={`cursor-pointer flex items-center gap-1 px-2 text-xs font-semibold rounded transition-colors pr-2 border-r border-neutral-700/80 ${
          isTouchMode
            ? 'text-emerald-400 hover:text-emerald-300'
            : 'text-neutral-400 hover:text-neutral-200'
        }`}
        title={`Toggle Touch Mode (${isTouchMode ? 'ON: Armed Docking active (tap grip to arm)' : 'OFF: Desktop pointer'})`}
      >
        <Smartphone size={12} className={isTouchMode ? 'text-emerald-400 animate-pulse' : 'text-neutral-500'} />
        <span>{isTouchMode ? 'Touch ON' : 'Touch'}</span>
      </button>

      {/* Docs shortcut button */}
      <button
        type="button"
        onClick={onOpenDocs}
        className="cursor-pointer flex items-center gap-1 pl-2 text-xs font-medium text-neutral-400 hover:text-sky-300 transition-colors"
        title="Open Architecture Docs (Alt + Shift + H)"
      >
        <BookOpen size={13} />
        <span>Docs</span>
      </button>
    </div>
  );
}
