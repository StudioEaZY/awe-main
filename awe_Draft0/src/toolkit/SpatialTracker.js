/**
 * SpatialTracker
 * --------------
 * A passive cache of where every dockable surface currently sits on screen.
 *
 * Why it exists: hit-testing a drag against React state would mean re-rendering
 * the tree on every pointermove. Instead each surface registers its DOM node once,
 * a ResizeObserver keeps the cache warm, and the drag controller reads plain
 * numbers at 60fps without touching React at all.
 *
 * Surfaces register with a kind:
 *   'leaf'  — a tiled leaf, accepts all five zones
 *   'float' — a floating viewport, accepts center (tab-in) only
 *   'root'  — the workspace itself, provides the outer edge bands
 */

class Tracker {
  constructor() {
    this.entries = new Map();   // id -> { id, kind, el, rect, meta }
    this.ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => this.refresh())
      : null;
    this._onWin = () => this.refresh();
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this._onWin);
      window.addEventListener('scroll', this._onWin, true);
    }
  }

  register(id, el, kind, meta) {
    if (!el) return () => {};
    this.entries.set(id, { id, kind, el, meta: meta || {}, rect: el.getBoundingClientRect() });
    if (this.ro) this.ro.observe(el);
    return () => this.unregister(id);
  }

  unregister(id) {
    const e = this.entries.get(id);
    if (e && this.ro) this.ro.unobserve(e.el);
    this.entries.delete(id);
  }

  /** Re-measure everything. Called on drag start and whenever geometry changes. */
  refresh() {
    this.entries.forEach((e) => {
      if (e.el.isConnected) e.rect = e.el.getBoundingClientRect();
      else this.entries.delete(e.id);
    });
    return this;
  }

  get(id) {
    const e = this.entries.get(id);
    return e ? e.rect : null;
  }

  byKind(kind) {
    return Array.from(this.entries.values()).filter((e) => e.kind === kind);
  }

  /**
   * Topmost surface under a point. Floats win over tiles because they visually
   * sit above them; among floats, the highest z-index wins.
   */
  hitTest(x, y) {
    const inside = (r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    const floats = this.byKind('float').filter((e) => inside(e.rect));
    if (floats.length) {
      return floats.sort((a, b) => (b.meta.z || 0) - (a.meta.z || 0))[0];
    }
    const leaves = this.byKind('leaf').filter((e) => inside(e.rect));
    if (!leaves.length) return null;
    // Deepest (smallest area) leaf is the most specific target.
    return leaves.sort(
      (a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height,
    )[0];
  }

  dispose() {
    if (this.ro) this.ro.disconnect();
    window.removeEventListener('resize', this._onWin);
    window.removeEventListener('scroll', this._onWin, true);
    this.entries.clear();
  }
}

export const spatialTracker = new Tracker();
