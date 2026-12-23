/** Light, chance and colour in an image sensor. No drawing code, so tests run it alone. */
import { HIGH, WIDE } from '../picture/raster';

export type RGB = [number, number, number];
/** How deep each colour gets into silicon before 63% of it has been caught, µm. */
export const DEPTH: RGB = [3.56, 1.56, 0.39];
export const COLOURS = ['red', 'green', 'blue'] as const;
/** Share of a colour caught in `thick` µm of silicon. */
export const caught = (colour: number, thick: number) => 1 - Math.exp(-thick / DEPTH[colour]);
/** Where one packet of light ends, for a random number from 0 to 1. */
export const stopsAt = (colour: number, u: number) => -Math.log(1 - u) * DEPTH[colour];

/** Electrons of error added by reading a pixel. */
export const READ_NOISE = 1.2;

export const bell = (rand: () => number) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
/** How many arrive when `mean` are expected. */
export function arrivals(mean: number, rand: () => number): number {
  if (mean > 40) return Math.max(0, Math.round(mean + Math.sqrt(mean) * bell(rand)));
  const limit = Math.exp(-mean);
  let n = 0;
  for (let p = rand(); p > limit; p *= rand()) n++;
  return n;
}

/** Which colour the filter over a pixel lets through: one red, two green, one blue in every four. */
export const filterOf = (x: number, y: number) => (x & 1) + (y & 1);

const TURN = (Math.PI * 2) / 3;
/** Brightness of the scene at a point, 0 to 1 for each colour. A propeller turns in front of a sunny hill. */
export function scene(x: number, y: number, angle: number): RGB {
  const [dx, dy] = [x - 32, y - 19];
  const r = Math.hypot(dx, dy);
  if (r < 3) return [0.95, 0.85, 0.3];
  if (r < 17.5) {
    const a = (((Math.atan2(dy, dx) - angle) % TURN) + TURN) % TURN;
    if (Math.abs(a - TURN / 2) * r < 3.1) return r > 13.5 ? [0.95, 0.12, 0.05] : [0.95, 0.92, 0.85];
  }
  if (Math.hypot(x - 9, y - 8) < 4.5) return [1, 0.9, 0.35];
  if (y > 31 + 2.5 * Math.sin(x * 0.12)) return [0.12, 0.42, 0.1];
  const k = y / HIGH;
  return [0.02 + 0.16 * k, 0.09 + 0.26 * k, 0.36 + 0.2 * k];
}

/** What the pixels of one row count. `level` is the number of electrons in a white pixel. */
export function readRow(y: number, angle: number, level: number, rand: () => number): number[] {
  return Array.from({ length: WIDE }, (_, x) => Math.max(0, Math.round(arrivals(scene(x + 0.5, y + 0.5, angle)[filterOf(x, y)] * level, rand) + READ_NOISE * bell(rand))));
}

/** The missing two colours of a pixel are the average of its neighbours that did measure them. Returns 0 to 1. */
export function develop(counts: ArrayLike<number>, level: number, x: number, y: number): RGB {
  const sum = [0, 0, 0];
  const n = [0, 0, 0];
  for (let j = Math.max(0, y - 1); j <= Math.min(HIGH - 1, y + 1); j++)
    for (let i = Math.max(0, x - 1); i <= Math.min(WIDE - 1, x + 1); i++) {
      const f = filterOf(i, j);
      if (f === filterOf(x, y) && (i !== x || j !== y)) continue;
      sum[f] += counts[j * WIDE + i];
      n[f]++;
    }
  return sum.map((s, f) => Math.min(1, s / Math.max(1, n[f]) / level)) as RGB;
}
/** From an amount of light to a number for a screen. */
export const screenOf = (v: number) => 255 * Math.max(0, v) ** (1 / 2.2);
