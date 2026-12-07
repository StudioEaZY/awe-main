import { defineAweModule } from '../../../toolkit-extended/modules';
import type { PanelShapeAdapter } from '../../../toolkit/ShapeRegistry';
import { isPointInPolygon, isPointInSpline, splineToSvgPath } from '../../../toolkit/splineMath';

const HEX_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0.25, 0.02],
  [0.75, 0.02],
  [0.98, 0.5],
  [0.75, 0.98],
  [0.25, 0.98],
  [0.02, 0.5],
];

const TRIANGLE_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0.5, 0.02],
  [0.98, 0.96],
  [0.02, 0.96],
];

const ORGANIC_SPLINE_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0.5, 0.04],
  [0.88, 0.14],
  [0.96, 0.52],
  [0.82, 0.9],
  [0.48, 0.96],
  [0.14, 0.86],
  [0.04, 0.48],
  [0.16, 0.14],
];

export const HEXAGON_SHAPE: PanelShapeAdapter = {
  id: 'hexagon',
  name: 'Hexagonal Panel',
  defaultDockedBehavior: 'revert-to-variant',
  minSize: { width: 140, height: 140 },
  getGeometry: () => ({
    kind: 'clip-path',
    value: 'polygon(25% 2%, 75% 2%, 98% 50%, 75% 98%, 25% 98%, 2% 50%)',
  }),
  containsPoint: (lx, ly, rect) =>
    isPointInPolygon(
      lx,
      ly,
      HEX_POINTS.map(([nx, ny]) => [nx * rect.width, ny * rect.height])
    ),
};

export const TRIANGLE_SHAPE: PanelShapeAdapter = {
  id: 'triangle',
  name: 'Triangular Panel',
  defaultDockedBehavior: 'revert-to-variant',
  minSize: { width: 150, height: 140 },
  getGeometry: () => ({
    kind: 'clip-path',
    value: 'polygon(50% 2%, 98% 96%, 2% 96%)',
  }),
  containsPoint: (lx, ly, rect) =>
    isPointInPolygon(
      lx,
      ly,
      TRIANGLE_POINTS.map(([nx, ny]) => [nx * rect.width, ny * rect.height])
    ),
};

export const SPLINE_ORGANIC_SHAPE: PanelShapeAdapter = {
  id: 'spline-organic',
  name: 'Custom Spline Panel',
  defaultDockedBehavior: 'revert-to-variant',
  minSize: { width: 160, height: 160 },
  getGeometry: (rect, params) => {
    const pts = (params?.controlPoints as typeof ORGANIC_SPLINE_POINTS | undefined) ?? ORGANIC_SPLINE_POINTS;
    return {
      kind: 'svg-path',
      d: splineToSvgPath(pts, rect, true, 0.5),
      viewBox: [rect.width, rect.height],
    };
  },
  containsPoint: (lx, ly, rect, params) => {
    const pts = (params?.controlPoints as typeof ORGANIC_SPLINE_POINTS | undefined) ?? ORGANIC_SPLINE_POINTS;
    return isPointInSpline(lx, ly, pts, rect, true, 0.5);
  },
};

export const demo3ShapesModule = defineAweModule({
  id: 'demo3.extensions.shapes',
  shapes: [HEXAGON_SHAPE, TRIANGLE_SHAPE, SPLINE_ORGANIC_SHAPE],
});

export default demo3ShapesModule;
