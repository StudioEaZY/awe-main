/**
 * @file engine/viewLifetimeManager.ts
 * @description Decouples view component lifetime from visual slot placement with TWO channels:
 *   1. Fast 60fps CSS Geometry Channel (`subscribe`): keeps outer overlay containers glued 1:1 to slots.
 *   2. Deferred Settled Resize Channel (`subscribeSettledResize` / `beginInteraction` / `endInteraction`):
 *      suppresses heavy inner view resize callbacks during active seam drags, window resizes, or animations
 *      and fires ONCE after interaction settles.
 * ZERO React or Zustand imports.
 */

import { Rect, SettledSize, SplitDirection, ViewLifetimeMode, ViewSlotRecord } from './types';

export interface ViewSlotMeta {
  readonly panelId: string;
  readonly visible: boolean;
  readonly zIndex: number;
  readonly isFloating: boolean;
  readonly depth: number;
  readonly suggestedOrientation?: SplitDirection;
}

export type ViewLifetimeListener = (slots: ReadonlyMap<string, ViewSlotRecord>) => void;
export type SettledResizeListener = (size: SettledSize) => void;
export type GlobalSettledResizeListener = (viewId: string, size: SettledSize) => void;

const ZERO_RECT: Rect = { x: 0, y: 0, width: 0, height: 0 };

function rectsEqual(a: Rect, b: Rect): boolean {
  return (
    Math.abs(a.x - b.x) < 0.5 &&
    Math.abs(a.y - b.y) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

function sizesEqual(a: SettledSize | undefined, b: SettledSize): boolean {
  if (!a) return false;
  return Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;
}

export class ViewLifetimeManager {
  private mode: ViewLifetimeMode;
  private readonly settleDelayMs: number;
  private rootElement: HTMLElement | null = null;
  private readonly slots = new Map<string, ViewSlotRecord>();
  private readonly elementToViewId = new Map<HTMLElement, string>();
  private readonly listeners = new Set<ViewLifetimeListener>();

  // Deferred Settled Resize state
  private readonly activeInteractions = new Set<string>();
  private readonly settledSizes = new Map<string, SettledSize>();
  private readonly settledListeners = new Map<string, Set<SettledResizeListener>>();
  private readonly globalSettledListeners = new Set<GlobalSettledResizeListener>();
  private settleTimer: ReturnType<typeof setTimeout> | null = null;

  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;
  private dirty = false;

  constructor(mode: ViewLifetimeMode = 'geometry-overlay', settleDelayMs = 120) {
    this.mode = mode;
    this.settleDelayMs = settleDelayMs;
    if (typeof window !== 'undefined' && 'ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(() => {
        this.scheduleSync();
      });
    }
  }

  public getMode(): ViewLifetimeMode {
    return this.mode;
  }

  public setMode(mode: ViewLifetimeMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.notify();
  }

  public isInteracting(): boolean {
    return this.activeInteractions.size > 0;
  }

  /**
   * Marks an active gesture (seam drag, floating move/resize, animation).
   * Suppresses deferred settled-resize callbacks until matching `endInteraction(token)` completes.
   */
  public beginInteraction(token = 'default'): void {
    this.activeInteractions.add(token);
    if (this.settleTimer !== null) {
      clearTimeout(this.settleTimer);
      this.settleTimer = null;
    }
  }

  /**
   * Ends an active gesture. When all active interactions complete, flushes final settled sizes once.
   */
  public endInteraction(token = 'default'): void {
    this.activeInteractions.delete(token);
    if (this.activeInteractions.size === 0) {
      this.syncAllRects();
      this.flushSettledResizes();
    }
  }

  public setRootElement(el: HTMLElement | null): void {
    if (this.rootElement === el) return;
    if (this.rootElement && this.resizeObserver) {
      this.resizeObserver.unobserve(this.rootElement);
    }
    this.rootElement = el;
    if (el && this.resizeObserver) {
      this.resizeObserver.observe(el);
    }
    this.scheduleSync();
  }

  public registerSlot(viewId: string, element: HTMLElement, meta: ViewSlotMeta): void {
    const existing = this.slots.get(viewId);
    if (existing && existing.element !== element) {
      this.resizeObserver?.unobserve(existing.element);
      this.elementToViewId.delete(existing.element);
    }

    const rect = this.measureRelativeRect(element);
    this.slots.set(viewId, {
      viewId,
      panelId: meta.panelId,
      element,
      rect,
      visible: meta.visible,
      zIndex: meta.zIndex,
      isFloating: meta.isFloating,
      depth: meta.depth,
      suggestedOrientation: meta.suggestedOrientation,
    });
    this.elementToViewId.set(element, viewId);
    this.resizeObserver?.observe(element);
    this.notify();

    if (!this.isInteracting() && rect.width > 0 && rect.height > 0) {
      this.emitSettledIfChanged(viewId, { width: Math.round(rect.width), height: Math.round(rect.height) });
    }
  }

  public updateSlotMeta(viewId: string, meta: Partial<ViewSlotMeta>): void {
    const current = this.slots.get(viewId);
    if (!current) return;

    const nextVisible = meta.visible ?? current.visible;
    const nextZ = meta.zIndex ?? current.zIndex;
    const nextFloating = meta.isFloating ?? current.isFloating;
    const nextDepth = meta.depth ?? current.depth;
    const nextOrientation =
      meta.suggestedOrientation !== undefined ? meta.suggestedOrientation : current.suggestedOrientation;
    const nextPanelId = meta.panelId ?? current.panelId;

    if (
      nextVisible === current.visible &&
      nextZ === current.zIndex &&
      nextFloating === current.isFloating &&
      nextDepth === current.depth &&
      nextOrientation === current.suggestedOrientation &&
      nextPanelId === current.panelId
    ) {
      return;
    }

    this.slots.set(viewId, {
      ...current,
      panelId: nextPanelId,
      visible: nextVisible,
      zIndex: nextZ,
      isFloating: nextFloating,
      depth: nextDepth,
      suggestedOrientation: nextOrientation,
    });
    this.scheduleSync();
  }

  public unregisterSlot(viewId: string, element?: HTMLElement): void {
    const current = this.slots.get(viewId);
    if (!current) return;
    if (element && current.element !== element) return;

    this.resizeObserver?.unobserve(current.element);
    this.elementToViewId.delete(current.element);
    this.slots.delete(viewId);
    this.notify();
  }

  public getSlot(viewId: string): ViewSlotRecord | undefined {
    return this.slots.get(viewId);
  }

  public getAllSlots(): ReadonlyMap<string, ViewSlotRecord> {
    return this.slots;
  }

  public getSettledSize(viewId: string): SettledSize | undefined {
    return this.settledSizes.get(viewId);
  }

  public subscribeSettledResize(viewId: string, listener: SettledResizeListener): () => void {
    let set = this.settledListeners.get(viewId);
    if (!set) {
      set = new Set();
      this.settledListeners.set(viewId, set);
    }
    set.add(listener);
    return () => {
      set?.delete(listener);
      if (set && set.size === 0) {
        this.settledListeners.delete(viewId);
      }
    };
  }

  public subscribeAllSettledResize(listener: GlobalSettledResizeListener): () => void {
    this.globalSettledListeners.add(listener);
    return () => {
      this.globalSettledListeners.delete(listener);
    };
  }

  public scheduleSync(): void {
    this.dirty = true;
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      this.syncAllRects();
      return;
    }
    if (this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      if (this.dirty) {
        this.dirty = false;
        this.syncAllRects();
      }
    });
  }

  public syncAllRects(): boolean {
    let changed = false;
    this.slots.forEach((slot, viewId) => {
      const nextRect = this.measureRelativeRect(slot.element);
      if (!rectsEqual(slot.rect, nextRect)) {
        this.slots.set(viewId, { ...slot, rect: nextRect });
        changed = true;
      }
    });
    if (changed) {
      this.notify();
      if (!this.isInteracting()) {
        this.scheduleSettleCheck();
      }
    }
    return changed;
  }

  public flushSettledResizes(): void {
    if (this.settleTimer !== null) {
      clearTimeout(this.settleTimer);
      this.settleTimer = null;
    }
    if (this.isInteracting()) return;

    this.slots.forEach((slot, viewId) => {
      if (!slot.visible || slot.rect.width <= 0 || slot.rect.height <= 0) return;
      this.emitSettledIfChanged(viewId, {
        width: Math.round(slot.rect.width),
        height: Math.round(slot.rect.height),
      });
    });
  }

  public subscribe(listener: ViewLifetimeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public dispose(): void {
    if (this.rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.settleTimer !== null) {
      clearTimeout(this.settleTimer);
      this.settleTimer = null;
    }
    this.resizeObserver?.disconnect();
    this.slots.clear();
    this.elementToViewId.clear();
    this.settledSizes.clear();
    this.settledListeners.clear();
    this.globalSettledListeners.clear();
    this.activeInteractions.clear();
    this.listeners.clear();
    this.rootElement = null;
  }

  /**
   * Vanilla DOM mount helper for framework-agnostic consumers (CEF/winit, vanilla JS, WebGL).
   */
  public attachVanillaView(
    viewId: string,
    container: HTMLElement,
    mountFn: (el: HTMLElement) => void | (() => void),
    onSettledResize?: SettledResizeListener
  ): () => void {
    const cleanupMount = mountFn(container);
    const applyRect = () => {
      const slot = this.slots.get(viewId);
      if (!slot || !slot.visible) {
        container.style.visibility = 'hidden';
        container.style.pointerEvents = 'none';
        return;
      }
      container.style.position = 'absolute';
      container.style.left = '0px';
      container.style.top = '0px';
      container.style.transform = `translate3d(${Math.round(slot.rect.x)}px, ${Math.round(slot.rect.y)}px, 0)`;
      container.style.width = `${Math.round(slot.rect.width)}px`;
      container.style.height = `${Math.round(slot.rect.height)}px`;
      container.style.zIndex = String(slot.zIndex);
      container.style.visibility = 'visible';
      container.style.pointerEvents = 'auto';
    };
    applyRect();
    const unsubGeom = this.subscribe(applyRect);
    const unsubSettled = onSettledResize ? this.subscribeSettledResize(viewId, onSettledResize) : null;
    return () => {
      unsubGeom();
      unsubSettled?.();
      if (typeof cleanupMount === 'function') cleanupMount();
    };
  }

  private scheduleSettleCheck(): void {
    if (this.settleDelayMs <= 0) {
      this.flushSettledResizes();
      return;
    }
    if (this.settleTimer !== null) {
      clearTimeout(this.settleTimer);
    }
    this.settleTimer = setTimeout(() => {
      this.settleTimer = null;
      this.flushSettledResizes();
    }, this.settleDelayMs);
  }

  private emitSettledIfChanged(viewId: string, nextSize: SettledSize): void {
    const prev = this.settledSizes.get(viewId);
    if (sizesEqual(prev, nextSize)) return;
    this.settledSizes.set(viewId, nextSize);

    const viewListeners = this.settledListeners.get(viewId);
    if (viewListeners) {
      for (const cb of viewListeners) cb(nextSize);
    }
    for (const cb of this.globalSettledListeners) {
      cb(viewId, nextSize);
    }
  }

  private measureRelativeRect(element: HTMLElement): Rect {
    if (typeof element.getBoundingClientRect !== 'function') return ZERO_RECT;
    const rect = element.getBoundingClientRect();
    const rootRect = this.rootElement?.getBoundingClientRect();
    const offsetX = rootRect ? rootRect.left : 0;
    const offsetY = rootRect ? rootRect.top : 0;
    return {
      x: rect.left - offsetX,
      y: rect.top - offsetY,
      width: rect.width,
      height: rect.height,
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener(this.slots);
    }
  }
}
