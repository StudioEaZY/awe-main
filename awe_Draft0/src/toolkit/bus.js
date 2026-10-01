/**
 * A 15-line event bus for values that change at pointer frequency.
 *
 * Cursor coordinates and resolved drop intent update ~60 times a second. Pushing
 * that through React state would re-render the workspace on every frame, so the
 * status readout subscribes here and writes to the DOM directly instead.
 */

function makeBus() {
  const listeners = new Set();
  let last = null;
  return {
    on(fn) { listeners.add(fn); if (last) fn(last); return () => listeners.delete(fn); },
    emit(value) { last = value; listeners.forEach((fn) => fn(value)); },
    get last() { return last; },
  };
}

export const telemetryBus = makeBus();
