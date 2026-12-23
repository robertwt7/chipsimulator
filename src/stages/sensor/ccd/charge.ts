/** How a CCD moves its charge. No drawing code, so tests run it alone. */
import { HIGH, WIDE } from '../../picture/raster';
import { filterOf, scene } from '../light';

/** Light on a pixel, 0 to 1. `wide` is how much wider than tall the pixels are, so that the scene keeps its shape. */
export function lightOn(x: number, y: number, angle: number, wide: number, mono: boolean): number {
  const rgb = scene(WIDE / 2 + (x + 0.5 - WIDE / 2) * wide, y + 0.5, angle);
  return mono ? 0.3 * rgb[0] + 0.6 * rgb[1] + 0.1 * rgb[2] : rgb[filterOf(x, y)];
}

/** Pixels that hand their charge on to the next, like people passing buckets. The front row empties into a line that runs to the output. */
export class Buckets {
  rows = new Float32Array(WIDE * HIGH);
  line = new Float32Array(WIDE);
  /** Share of the charge that stays behind on every move. */
  left = 0;
  /** Every row moves one place to the front. */
  down() {
    const { rows, line, left } = this;
    const go = 1 - left;
    for (let x = 0; x < WIDE; x++) line[x] += rows[(HIGH - 1) * WIDE + x] * go;
    for (let i = WIDE * HIGH - 1; i >= 0; i--) rows[i] = rows[i] * left + (i >= WIDE ? rows[i - WIDE] * go : 0);
  }
  /** The line moves one place, and what falls out at its end is the measured value. */
  along(): number {
    const { line, left } = this;
    const go = 1 - left;
    const out = line[WIDE - 1] * go;
    for (let x = WIDE - 1; x >= 0; x--) line[x] = line[x] * left + (x ? line[x - 1] * go : 0);
    return out;
  }
}
/** Share of a charge that is still together after some moves. */
export const kept = (left: number, moves: number) => (1 - left) ** moves;

/** One stretch of silicon under a gate. `phase` is the wire that drives it, and `step` a height built in when the chip was made. */
export interface Stretch { phase: number; step: number }
/** The stretches of one pixel: two gates with a built-in step each, or three gates without. */
export const pixelOf = (phases: 2 | 3, built = true): Stretch[] =>
  phases === 3 ? [0, 1, 2].map((phase) => ({ phase, step: 0 })) : [0, 1].flatMap((phase) => [{ phase, step: built ? 1 : 0 }, { phase, step: 0 }]);
/** Which wires are switched on, step by step. */
export const BEATS: Record<2 | 3, number[][]> = {
  2: [[1, 0], [0, 1]],
  3: [[1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1], [1, 0, 1]],
};
/** How far a gate pulls the silicon down when it is on. */
export const PULL = 2;
export const height = (s: Stretch, on: number[]) => s.step - PULL * on[s.phase];

/** Where an electron at stretch `i` comes to rest. It runs down from the nearer edge, and spreads out where the ground is level. `coin` is a random number from 0 to 1. */
export function rest(heights: number[], i: number, coin = 0): number {
  for (;;) {
    let [a, b] = [i, i];
    while (a > 0 && heights[a - 1] === heights[i]) a--;
    while (b < heights.length - 1 && heights[b + 1] === heights[i]) b++;
    const [back, on] = [a > 0 && heights[a - 1] < heights[i], b < heights.length - 1 && heights[b + 1] < heights[i]];
    if (!back && !on) return a + Math.min(b - a, Math.floor(coin * (b - a + 1)));
    const [da, db] = [i - a, b - i];
    i = back && (!on || da < db || (da === db && coin < 0.5)) ? a - 1 : b + 1;
  }
}
