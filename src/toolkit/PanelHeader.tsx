import React, { useState, useRef } from "react";
import { Panel } from "./types";
import { CoreIcon } from "./IconRegistry";
import { TabManager, TabItem } from "./TabManager";
import { PanelDragEvent, getTouchSlop, hasExceededTouchSlop, isPrimaryPointer } from "./touchSlop";

export interface PanelHeaderProps {
  panel: Panel;
  isActive?: boolean;
  isTab?: boolean;
  tabs?: TabItem[];
  activeTabId?: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
  onClick?: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: PanelDragEvent) => void;
  onClose?: (id: string) => void;
  onSelectTab?: (tabId: string) => void;
  onCloseTab?: (tabId: string) => void;
  onReorderTabs?: (fromIndex: number, toIndex: number) => void;
  onDragStart?: (e: PanelDragEvent) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  doublesAsHandle?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Baremetal PanelHeader Primitive (Primitive 2)
 * Acts strictly as the Tab (Single Tab or Tab Strip).
 * Hidden when untabbed; visible when tabbed or stacked.
 * Supports configurable positions (top, left, right, bottom)
 * and left/right/up/down drag reordering without full-page re-renders.
 * Fully supports mouse, touch, and pen pointertypes with Android Touch Slop recognition.
 */
export const PanelHeader: React.FC<PanelHeaderProps> = ({
  panel,
  isActive = true,
  isTab = false,
  tabs: explicitTabs,
  activeTabId: explicitActiveTabId,
  position: explicitPosition,
  onClick,
  onDoubleClick,
  onClose,
  onSelectTab,
  onCloseTab,
  onReorderTabs,
  onDragStart,
  onContextMenu,
  doublesAsHandle = false,
  className = "",
  children,
}) => {
  // Resolve tabs collection from props or panel state
  const tabs = explicitTabs || TabManager.getTabs(panel);
  const activeTabId = explicitActiveTabId || TabManager.getActiveTabId(panel);
  const position = explicitPosition || panel.state?.tabPosition || "top";
  const isVertical = position === "left" || position === "right";

  // Drag-and-drop reordering state
  const [draggingTabIndex, setDraggingTabIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });

  const handleSelect = (tabId: string, e?: React.SyntheticEvent) => {
    if (e) {
      e.stopPropagation();
    }
    if (onSelectTab) {
      onSelectTab(tabId);
    } else {
      TabManager.setActiveTab(panel, tabId);
    }
  };

  // Android-style double-tap detection for touch/pen
  const handlePointerUpSingle = (e: React.PointerEvent) => {
    if (!onDoubleClick) return;
    const now = Date.now();
    const prev = lastTapRef.current;
    const dt = now - prev.time;
    const dx = Math.abs(e.clientX - prev.x);
    const dy = Math.abs(e.clientY - prev.y);
    const slop = getTouchSlop(e);

    if (dt > 40 && dt < 350 && dx <= slop && dy <= slop) {
      onDoubleClick(e);
      lastTapRef.current = { time: 0, x: 0, y: 0 };
    } else {
      lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
    }
  };

  // Single tab fallback (if no multi-tab collection exists)
  if (tabs.length <= 1 && !panel.state?.tabs) {
    const singleBorderClass = isVertical
      ? position === "left"
        ? "border-r border-b border-neutral-200 dark:border-neutral-800"
        : "border-l border-b border-neutral-200 dark:border-neutral-800"
      : "border-r border-neutral-200 dark:border-neutral-800";

    const singleActiveClass = isTab
      ? isActive
        ? isVertical
          ? position === "left"
            ? "bg-white dark:bg-[#151515] text-neutral-900 dark:text-neutral-100 font-medium border-l-2 border-l-sky-500"
            : "bg-white dark:bg-[#151515] text-neutral-900 dark:text-neutral-100 font-medium border-r-2 border-r-sky-500"
          : "bg-white dark:bg-[#151515] text-neutral-900 dark:text-neutral-100 font-medium border-t-2 border-t-sky-500"
        : "bg-neutral-100 dark:bg-[#1a1a1a] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-[#222]"
      : "bg-neutral-100 dark:bg-[#1c1c1c] text-neutral-700 dark:text-neutral-200";

    return (
      <div
        data-awe-tab-strip-hotspot={isTab ? panel.id : undefined}
        onClick={onClick}
        onPointerUp={handlePointerUpSingle}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => {
          if (onContextMenu) {
            e.preventDefault();
            e.stopPropagation();
            onContextMenu(e);
          }
        }}
        onPointerDown={doublesAsHandle && onDragStart ? onDragStart : undefined}
        onMouseDown={doublesAsHandle && onDragStart ? onDragStart : undefined}
        className={`${
          isVertical
            ? "flex flex-col items-center justify-between py-2 px-1 w-[28px] shrink-0"
            : "inline-flex items-center gap-1.5 px-3 py-1 text-xs"
        } select-none transition-colors ${singleBorderClass} ${singleActiveClass} ${
          doublesAsHandle && onDragStart ? "cursor-grab active:cursor-grabbing touch-none" : "cursor-pointer"
        } ${className}`}
        title={panel.title}
      >
        <span
          className="truncate pointer-events-none select-none text-[11px] tracking-wide"
          style={
            isVertical
              ? {
                  writingMode: "vertical-rl",
                  transform: "rotate(180deg)",
                  whiteSpace: "nowrap",
                }
              : undefined
          }
        >
          {panel.title}
        </span>
        {children}
        {onClose && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onClose(panel.id);
            }}
            className={`p-0.5 rounded hover:bg-red-500 hover:text-white text-neutral-400 transition-colors cursor-pointer ${
              isVertical ? "mt-1.5" : ""
            }`}
            title="Close tab"
          >
            <CoreIcon tier="controls" name="close" size={10} />
          </button>
        )}
      </div>
    );
  }

  // Multi-tab Strip Rendering with imperative 120Hz transform-based reordering.
  // Same pattern as Splitter: direct pointer capture + DOM manipulation during
  // gesture, single atomic state commit on drop. Zero React state churn during drag.
  const handleTabPointerDown = (index: number, e: React.PointerEvent) => {
    if (!isPrimaryPointer(e)) return;
    e.stopPropagation(); // prevent parent window drag capture

    const tab = tabs[index];
    if (!tab) return;

    // Instant switch on initial pointer down (0ms latency, single-click response)
    handleSelect(tab.id);

    const slop = getTouchSlop(e);
    const startX = e.clientX;
    const startY = e.clientY;
    let isSlopExceeded = false;

    // Cached tab geometry: measured once on drag start, reused every pointermove.
    // Avoids layout thrashing from repeated getBoundingClientRect calls during gesture.
    let tabRects: DOMRect[] = [];
    let tabElements: HTMLElement[] = [];
    let currentTargetIndex = index;

    const measureTabs = () => {
      if (!stripRef.current) return;
      tabElements = Array.from(stripRef.current.querySelectorAll('[role="tab"]'));
      tabRects = tabElements.map(el => el.getBoundingClientRect());
    };

    // Imperatively apply CSS transforms to shift sibling tabs around the dragged tab.
    // This runs at pointer frequency (120Hz) without any React setState calls.
    const applyTransforms = (targetIdx: number) => {
      if (targetIdx === currentTargetIndex) return;
      currentTargetIndex = targetIdx;

      const draggedRect = tabRects[index];
      if (!draggedRect) return;

      for (let i = 0; i < tabElements.length; i++) {
        if (i === index) {
          // The dragged tab itself: visual feedback only
          continue;
        }

        const el = tabElements[i];
        let offset = 0;

        if (index < targetIdx) {
          // Dragging right/down: tabs between (index, targetIdx] shift left/up
          if (i > index && i <= targetIdx) {
            offset = isVertical
              ? -(draggedRect.height)
              : -(draggedRect.width);
          }
        } else {
          // Dragging left/up: tabs between [targetIdx, index) shift right/down
          if (i >= targetIdx && i < index) {
            offset = isVertical
              ? draggedRect.height
              : draggedRect.width;
          }
        }

        const axis = isVertical ? `0, ${offset}px, 0` : `${offset}px, 0, 0`;
        el.style.transform = offset !== 0 ? `translate3d(${axis})` : '';
        el.style.transition = 'transform 150ms cubic-bezier(0.2, 0, 0, 1)';
      }
    };

    // Clear all imperative styles from tab elements
    const clearTransforms = () => {
      for (const el of tabElements) {
        el.style.transform = '';
        el.style.transition = '';
      }
    };

    const onPointerMove = (moveEv: PointerEvent) => {
      const dx = moveEv.clientX - startX;
      const dy = moveEv.clientY - startY;

      if (!isSlopExceeded) {
        if (hasExceededTouchSlop(dx, dy, slop)) {
          isSlopExceeded = true;
          measureTabs();
          setDraggingTabIndex(index);
        }
      }

      if (isSlopExceeded && tabRects.length > 0) {
        // Calculate target index from cursor position relative to tab midpoints
        const cursor = isVertical ? moveEv.clientY : moveEv.clientX;
        let newTarget = index;

        for (let i = 0; i < tabRects.length; i++) {
          if (i === index) continue;
          const rect = tabRects[i];
          const mid = isVertical
            ? rect.top + rect.height / 2
            : rect.left + rect.width / 2;

          if (index < i && cursor > mid) {
            newTarget = i;
          } else if (index > i && cursor < mid) {
            newTarget = Math.min(newTarget, i);
          }
        }

        applyTransforms(newTarget);
      }
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };

    const onPointerUp = () => {
      cleanup();
      clearTransforms();

      const finalTarget = currentTargetIndex;
      if (isSlopExceeded && finalTarget !== index) {
        // Single atomic commit of the final reordered index
        if (onReorderTabs) {
          onReorderTabs(index, finalTarget);
        } else {
          TabManager.reorder(panel, index, finalTarget);
        }
      }

      setDraggingTabIndex(null);
      setDragOverIndex(null);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  return (
    <div
      ref={stripRef}
      data-awe-tab-strip-hotspot={panel.id}
      role="tablist"
      aria-orientation={isVertical ? "vertical" : "horizontal"}
      aria-label="Panel tabs"
      onContextMenu={(e) => {
        if (onContextMenu) {
          e.preventDefault();
          e.stopPropagation();
          onContextMenu(e);
        }
      }}
      className={`flex touch-none ${
        isVertical ? "flex-col w-[28px] h-full hide-scrollbar-y shrink-0" : "flex-row items-center hide-scrollbar-x w-full"
      } select-none ${className}`}
    >
      {tabs.map((tab, idx) => {
        const isCurrentActive = tab.id === activeTabId;
        const isBeingDragged = draggingTabIndex === idx;
        const isTargeted = dragOverIndex === idx && draggingTabIndex !== idx;

        const activeBorderClass = isVertical
          ? position === "left"
            ? "border-l-2 border-l-sky-500 z-10"
            : "border-r-2 border-r-sky-500 z-10"
          : "border-t-2 border-t-sky-500 z-10";

        const separatorBorderClass = isVertical
          ? "border-b border-neutral-200 dark:border-neutral-800"
          : "border-r border-neutral-200 dark:border-neutral-800";

        return (
          <div
            key={tab.id}
            role="tab"
            aria-selected={isCurrentActive}
            onPointerDown={(e) => handleTabPointerDown(idx, e)}
            onClick={(e) => handleSelect(tab.id, e)}
            onContextMenu={(e) => {
              if (onContextMenu) {
                e.preventDefault();
                e.stopPropagation();
                onContextMenu(e);
              }
            }}
            className={`group touch-none ${
              isVertical
                ? "flex flex-col items-center justify-between py-2 px-1 w-[28px] shrink-0"
                : "inline-flex items-center justify-between gap-1.5 px-3 py-1.5 text-xs"
            } select-none transition-all ${separatorBorderClass} relative cursor-pointer ${
              isCurrentActive
                ? `bg-white dark:bg-[#151515] text-neutral-900 dark:text-neutral-100 font-medium ${activeBorderClass}`
                : "bg-neutral-100 dark:bg-[#1a1a1a] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-[#222]"
            } ${isBeingDragged ? "opacity-40 scale-95 cursor-grabbing" : ""} ${
              isTargeted ? (isVertical ? "border-t-2 border-t-sky-400 bg-sky-500/10" : "border-l-2 border-l-sky-400 bg-sky-500/10") : ""
            }`}
            title={tab.title}
          >
            <span
              className="truncate pointer-events-none select-none text-[11px] tracking-wide max-h-[140px]"
              style={
                isVertical
                  ? {
                      writingMode: "vertical-rl",
                      transform: "rotate(180deg)",
                      whiteSpace: "nowrap",
                    }
                  : undefined
              }
            >
              {tab.title}
            </span>
            {tab.closable !== false && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onCloseTab) {
                    onCloseTab(tab.id);
                  } else {
                    TabManager.closeTab(panel, tab.id);
                  }
                }}
                className={`p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-red-500 hover:text-white text-neutral-400 transition-all cursor-pointer ${
                  isVertical ? "mt-1.5" : ""
                }`}
                title={`Close ${tab.title}`}
              >
                <CoreIcon tier="controls" name="close" size={10} />
              </button>
            )}
          </div>
        );
      })}
      {children}
    </div>
  );
};

export default PanelHeader;
