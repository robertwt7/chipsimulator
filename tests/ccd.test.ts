import { expect, it } from 'vitest';
import { HIGH, WIDE } from '../src/stages/picture/raster';
import { BEATS, Buckets, height, kept, lightOn, pixelOf, rest } from '../src/stages/sensor/ccd/charge';

function read(left: number, fill: (x: number, y: number) => number) {
  const b = new Buckets();
  b.left = left;
  b.rows.forEach((_, i) => (b.rows[i] = fill(i % WIDE, Math.floor(i / WIDE))));
  const out = new Float32Array(WIDE * HIGH);
  for (let y = HIGH - 1; y >= 0; y--) { b.down(); for (let x = WIDE - 1; x >= 0; x--) out[y * WIDE + x] = b.along(); }
  return { out, b };
}
it('hands on the whole picture, in order', () => {
  const { out } = read(0, (x, y) => lightOn(x, y, 0.3, 1, true));
  expect(Math.max(...out.map((v, i) => Math.abs(v - lightOn(i % WIDE, Math.floor(i / WIDE), 0.3, 1, true))))).toBeLessThan(1e-6);
});
it('leaves a trail behind a bright spot when some charge stays behind', () => {
  const { out, b } = read(0.02, (x, y) => (x === 10 && y === 10 ? 1 : 0));
  const at = (x: number, y: number) => out[y * WIDE + x];
  // 54 moves along and 30 down, the last of each being the one into the line and out of it.
  expect(at(10, 10)).toBeCloseTo(kept(0.02, WIDE - 10 + HIGH - 10), 5);
  expect(at(9, 10)).toBeGreaterThan(at(8, 10));
  expect(at(11, 10)).toBe(0);
  const sum = (a: Float32Array) => a.reduce((s, v) => s + v, 0);
  expect(sum(out) + sum(b.rows) + sum(b.line)).toBeCloseTo(1, 4);
});
it('keeps most of the charge on a real chip', () => expect(kept(0.00001, 8192)).toBeCloseTo(0.921, 3));

/** Runs electrons through five pixels and returns the pixels they moved by. */
function march(phases: 2 | 3, built: boolean, beats: number[][]) {
  const line = Array.from({ length: 5 }, () => pixelOf(phases, built)).flat();
  const n = line.length / 5;
  const hill = (on: number[]) => line.map((s) => height(s, on));
  return Array.from({ length: 40 }, (_, k) => {
    let i = rest(hill(beats[0]), 2 * n + (k % n), k / 40);
    const from = Math.floor(i / n);
    for (const on of [...beats.slice(1), beats[0]]) i = rest(hill(on), i, (k * 0.37) % 1);
    return Math.floor(i / n) - from;
  });
}
it('moves every electron one pixel for each round of the clocks', () => {
  expect(new Set(march(2, true, BEATS[2]))).toEqual(new Set([1]));
  expect(new Set(march(3, true, BEATS[3]))).toEqual(new Set([1]));
});
it('goes backwards when three clocks run backwards', () => {
  expect(new Set(march(3, true, [BEATS[3][0], ...BEATS[3].slice(1).reverse()]))).toEqual(new Set([-1]));
});
it('goes both ways without the built-in step', () => expect(new Set(march(2, false, BEATS[2])).size).toBeGreaterThan(1));
