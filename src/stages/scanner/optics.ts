import type { Vec3 } from '../../engine/types';

/** The way light takes through an EUV machine. No drawing code, so tests run it alone. Metres, in the machine's own frame; z is depth. */
export interface Stop {
  id: string;
  /** Width of the mirror, or 0 where light only passes. */
  wide: number;
  at: [x: number, y: number];
}
/** Where the tin is hit. */
export const PLASMA: [number, number] = [-2.45, 1.2];
/** The collector mirror brings the light together here, 1.1 m away. */
export const NARROW: [number, number] = [-1.35, 1.2];
export const MASK: [number, number] = [0.95, 2.95];
export const WAFER: [number, number] = [1.34, 0.5];

export const PATH: Stop[] = [
  { id: 'narrow', wide: 0, at: NARROW },
  { id: 'shape', wide: 0.5, at: [0.12, 1.62] },
  { id: 'shape', wide: 0.42, at: [-0.5, 1.95] },
  { id: 'shape', wide: 0.34, at: [0.78, 1.98] },
  { id: 'mask', wide: 0, at: MASK },
  { id: 'shrink', wide: 0.24, at: [1.12, 1.52] },
  { id: 'shrink', wide: 0.22, at: [1.34, 2.36] },
  { id: 'shrink', wide: 0.24, at: [1.55, 1.7] },
  { id: 'shrink', wide: 0.3, at: [1.95, 2.2] },
  { id: 'shrink', wide: 0.26, at: [1.76, 0.86] },
  { id: 'shrink', wide: 0.46, at: [1.36, 1.3] },
  { id: 'wafer', wide: 0, at: WAFER },
];
/** Share of the light each reflection keeps. */
export const KEPT = 0.7;
/** The collector, every mirror and the mask itself. */
export const REFLECTIONS = 1 + PATH.filter((s) => s.wide).length + 1;
/** Light left on the way to each stop, starting from what the plasma sends toward the collector. */
export const LEFT = (() => {
  let light = KEPT;
  return PATH.map((s) => {
    const here = light;
    if (s.wide || s.id === 'mask') light *= KEPT;
    return here;
  });
})();

/** Which way a mirror has to face to send light from `a` on to `b`. */
export function facing(a: readonly number[], p: readonly number[], b: readonly number[]): [number, number] {
  const u = Math.hypot(a[0] - p[0], a[1] - p[1]);
  const v = Math.hypot(b[0] - p[0], b[1] - p[1]);
  const n = [(a[0] - p[0]) / u + (b[0] - p[0]) / v, (a[1] - p[1]) / u + (b[1] - p[1]) / v];
  const l = Math.hypot(n[0], n[1]);
  return [n[0] / l, n[1] / l];
}
export const in3 = ([x, y]: readonly number[]): Vec3 => [x, y, 0];

/** Half the distance between the two points the collector joins, and half its long axis, mm. */
const [C, A] = [550, 750];
/** Distance from the plasma to the collector, `turn` radians away from the direction the light leaves in. */
export const collectorAt = (turn: number) => (A * (1 - (C / A) ** 2)) / (1 - (C / A) * Math.cos(turn));

/** How far and how fast the mask moves compared with the wafer. */
export const SHRINK = 4;
