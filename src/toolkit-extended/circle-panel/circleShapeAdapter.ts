import { PanelShapeAdapter, globalShapeRegistry } from '../../toolkit/ShapeRegistry';

export const CIRCLE_SHAPE_ADAPTER: PanelShapeAdapter = {
  id: 'circle',
  name: 'Circle / Radial HUD',
  defaultDockedBehavior: 'revert-to-variant',
  lockAspectRatio: 1,
  disableStandardFrameChrome: true,
  disableStandardResizeEdges: true,
  disablePersistentLifetime: true,
  minSize: { width: 140, height: 140 },
  getGeometry: () => ({
    kind: 'clip-path',
    value: 'circle(50% at 50% 50%)',
  }),
  containsPoint: (localX, localY, rect) => {
    const r = Math.min(rect.width, rect.height) / 2;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = localX - cx;
    const dy = localY - cy;
    return dx * dx + dy * dy <= r * r;
  },
};

export function registerCircleShapeAdapter(): void {
  globalShapeRegistry.register(CIRCLE_SHAPE_ADAPTER);
}
