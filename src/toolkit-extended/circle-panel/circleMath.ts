/**
 * circleMath (Toolkit Extended)
 * Deterministic polar coordinate math, angle calculation, and 1:1 aspect ratio sizing.
 */

export interface PolarCoordinate {
  x: number;
  y: number;
  angleInDegrees: number;
  angleInRadians: number;
}

/**
 * Converts polar coordinates (angle + radius) into 2D Cartesian coordinates (x, y) relative to center.
 * Angle 0° starts at top (-90° in standard Cartesian circle).
 */
export function polarToCartesian(
  centerX: number,
  centerY: number,
  radius: number,
  angleInDegrees: number
): { x: number; y: number } {
  // Offset by -90 deg so 0 deg is at the 12 o'clock position (top)
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

/**
 * Computes equidistant circular positions for N items along a circumference.
 */
export function computeRadialDistribution(
  itemCount: number,
  centerX: number,
  centerY: number,
  radius: number,
  startAngleOffset = 0
): PolarCoordinate[] {
  if (itemCount <= 0) return [];
  const angleStep = 360 / itemCount;

  return Array.from({ length: itemCount }, (_, i) => {
    const angleInDegrees = (startAngleOffset + i * angleStep) % 360;
    const { x, y } = polarToCartesian(centerX, centerY, radius, angleInDegrees);
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x,
      y,
      angleInDegrees,
      angleInRadians,
    };
  });
}

/**
 * Clamps circle diameter between a minimum touch-safe size and maximum viewport size.
 */
export function clampDiameter(diameter: number, min = 140, max = 500): number {
  return Math.max(min, Math.min(max, diameter));
}
