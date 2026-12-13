import type { Rect } from '../engine/types';

export type NormalizedPoint = readonly [number, number];

/**
 * Samples a closed or open Catmull-Rom spline defined in normalized [0..1, 0..1] coordinates
 * into pixel-space polyline vertices within `rect`.
 */
export function sampleSplinePolygon(
  controlPoints: readonly NormalizedPoint[],
  rect: Rect,
  closed = true,
  tension = 0.5,
  stepsPerSegment = 10
): Array<[number, number]> {
  const n = controlPoints.length;
  if (n < 2) {
    return controlPoints.map(([nx, ny]) => [nx * rect.width, ny * rect.height]);
  }

  const pts: Array<[number, number]> = controlPoints.map(([nx, ny]) => [
    nx * rect.width,
    ny * rect.height,
  ]);

  const out: Array<[number, number]> = [];
  const segCount = closed ? n : n - 1;
  const tFactor = Math.max(0.05, Math.min(1, tension));

  const getPt = (idx: number): [number, number] => {
    if (closed) {
      return pts[((idx % n) + n) % n];
    }
    return pts[Math.max(0, Math.min(n - 1, idx))];
  };

  for (let i = 0; i < segCount; i++) {
    const p0 = getPt(i - 1);
    const p1 = getPt(i);
    const p2 = getPt(i + 1);
    const p3 = getPt(i + 2);

    for (let step = 0; step < stepsPerSegment; step++) {
      const s = step / stepsPerSegment;
      const s2 = s * s;
      const s3 = s2 * s;

      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * s * tFactor * 2 +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * s2 * tFactor +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * s3 * tFactor);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * s * tFactor * 2 +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * s2 * tFactor +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * s3 * tFactor);

      out.push([x, y]);
    }
  }

  if (!closed) {
    out.push(pts[n - 1]);
  }

  return out;
}

/**
 * Generates an SVG path `d` attribute from Catmull-Rom control points using cubic Bezier conversion.
 */
export function splineToSvgPath(
  controlPoints: readonly NormalizedPoint[],
  rect: Rect,
  closed = true,
  tension = 0.5
): string {
  const n = controlPoints.length;
  if (n < 2) return '';

  const pts = controlPoints.map(([nx, ny]) => [nx * rect.width, ny * rect.height] as const);
  const k = Math.max(0.05, Math.min(1, tension)) / 3;

  const getPt = (idx: number) =>
    closed ? pts[((idx % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, idx))];

  const cmds: string[] = [`M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`];
  const segCount = closed ? n : n - 1;

  for (let i = 0; i < segCount; i++) {
    const p0 = getPt(i - 1);
    const p1 = getPt(i);
    const p2 = getPt(i + 1);
    const p3 = getPt(i + 2);

    const cp1x = p1[0] + (p2[0] - p0[0]) * k;
    const cp1y = p1[1] + (p2[1] - p0[1]) * k;
    const cp2x = p2[0] - (p3[0] - p1[0]) * k;
    const cp2y = p2[1] - (p3[1] - p1[1]) * k;

    cmds.push(
      `C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
    );
  }

  if (closed) cmds.push('Z');
  return cmds.join(' ');
}

/**
 * Standard even-odd ray-casting point-in-polygon check in local panel pixel coordinates.
 */
export function isPointInPolygon(
  localX: number,
  localY: number,
  polygon: ReadonlyArray<readonly [number, number]>
): boolean {
  let inside = false;
  const n = polygon.length;
  if (n < 3) return false;

  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];

    const intersect =
      yi > localY !== yj > localY &&
      localX < ((xj - xi) * (localY - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }

  return inside;
}

export function isPointInSpline(
  localX: number,
  localY: number,
  controlPoints: readonly NormalizedPoint[],
  rect: Rect,
  closed = true,
  tension = 0.5
): boolean {
  const poly = sampleSplinePolygon(controlPoints, rect, closed, tension, 8);
  return isPointInPolygon(localX, localY, poly);
}
