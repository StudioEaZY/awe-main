import { useState, useEffect, useRef, RefObject } from 'react';

/**
 * useLiveContainerSize (Toolkit Extended)
 * 
 * Attaches a high-performance ResizeObserver with requestAnimationFrame throttling
 * to track real-time DOM size changes of the parent container during active drag-resize.
 * 
 * Why this is in Extended:
 * Baremetal Core mutates DOM dimensions directly (via windowRef.current.style.width/height)
 * for 60fps GPU acceleration without flooding the root React workspace state with
 * per-pixel layout mutations on every pointer move event.
 * Extended components like CirclePanel consume this hook to reactively recompute
 * polar coordinates and radial item distributions in real-time.
 */
export function useLiveContainerSize(
  ref: RefObject<HTMLElement | null>,
  fallbackSize: number = 220
): number {
  const [size, setSize] = useState<number>(fallbackSize);
  const lastSizeRef = useRef<number>(fallbackSize);
  const rafId = useRef<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      if (!entries.length) return;
      const entry = entries[0];
      const { width, height } = entry.contentRect;
      const rawDim = Math.min(width, height) || width || height;
      const dim = Math.round(rawDim);
      
      // Only trigger state update if dimension meaningfully changed by at least 1px
      if (dim > 0 && Math.abs(dim - lastSizeRef.current) >= 1) {
        lastSizeRef.current = dim;
        if (rafId.current) cancelAnimationFrame(rafId.current);
        rafId.current = requestAnimationFrame(() => {
          setSize(dim);
        });
      }
    });

    observer.observe(el);

    // Initial sync
    const rect = el.getBoundingClientRect();
    const initialDim = Math.round(Math.min(rect.width, rect.height));
    if (initialDim > 0 && Math.abs(initialDim - lastSizeRef.current) >= 1) {
      lastSizeRef.current = initialDim;
      setSize(initialDim);
    }

    return () => {
      observer.disconnect();
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, [ref]);

  // Sync fallback if panel state changes while idle
  useEffect(() => {
    if (fallbackSize > 0 && Math.abs(fallbackSize - lastSizeRef.current) > 2) {
      lastSizeRef.current = fallbackSize;
      setSize(fallbackSize);
    }
  }, [fallbackSize]);

  return size;
}

export default useLiveContainerSize;
