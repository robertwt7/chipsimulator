import { expect, it } from 'vitest';
import { dot, FIGURE, MAP, next, SKIN } from '../src/stages/picture/beam';
import { HIGH, WIDE } from '../src/stages/picture/raster';

const at = { x: 20, y: 10 };
it('visits every dot once, line by line', () => {
  let b = { x: 0, y: 0 };
  const seen = new Set<number>();
  for (let i = 0; i < WIDE * HIGH; i++, b = next(b)) seen.add(b.y * WIDE + b.x);
  expect(seen.size).toBe(WIDE * HIGH);
  expect(b).toEqual({ x: 0, y: 0 });
});
it('has a background for the whole screen', () => {
  expect(MAP.length * 8).toBe(HIGH);
  for (const r of MAP) expect(r.length * 8).toBe(WIDE);
});
it('draws the figure where the position says, and only there', () => {
  let n = 0;
  for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) if (dot({ x, y }, at).colour === SKIN) {
    n++;
    expect(x).toBeGreaterThanOrEqual(20); expect(x).toBeLessThan(28); expect(y).toBeGreaterThanOrEqual(10); expect(y).toBeLessThan(18);
  }
  expect(n).toBe(FIGURE.reduce((s, b) => s + b.toString(2).replace(/0/g, '').length, 0));
});
it('finds the start of the figure once on each of its eight lines', () => {
  let n = 0;
  for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) n += +dot({ x, y }, at).match;
  expect(n).toBe(8);
});
it('shifts so that the leftmost bit is the dot due now', () => {
  for (let x = 20; x < 28; x++) {
    const q = dot({ x, y: 13 }, at);
    expect(q.wins === 'figure').toBe(!!(q.figure & 128));
  }
});
