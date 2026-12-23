import { expect, it } from 'vitest';
import { HIGH, WIDE } from '../src/stages/picture/raster';
import { arrivals, caught, develop, filterOf, readRow, scene, stopsAt } from '../src/stages/sensor/light';

let s = 5;
const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 2 ** 32; };
const many = (n: number, f: () => number) => Array.from({ length: n }, f);
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const spread = (l: number[]) => { const m = mean(l); return Math.sqrt(mean(l.map((v) => (v - m) ** 2))); };

it.each([5, 30, 400])('varies by the square root when %i arrive', (n) => {
  const l = many(20000, () => arrivals(n, rand));
  expect(mean(l) / n).toBeCloseTo(1, 1);
  expect(spread(l) / Math.sqrt(n)).toBeCloseTo(1, 1);
});
it('catches blue near the surface and lets much of the red through', () => {
  expect([0, 1, 2].map((c) => Math.round(caught(c, 3) * 100))).toEqual([57, 85, 100]);
  for (const c of [0, 1, 2]) expect(mean(many(20000, () => +(stopsAt(c, rand()) < 3)))).toBeCloseTo(caught(c, 3), 1);
});
it('has two green filters for each red and blue one', () => {
  const n = [0, 0, 0];
  for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) n[filterOf(x, y)]++;
  expect(n).toEqual([640, 1280, 640]);
});
it('gets the scene back from the mosaic when there is plenty of light', () => {
  const counts = Array.from({ length: HIGH }, (_, y) => readRow(y, 0.4, 1e6, rand)).flat();
  let off = 0;
  for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) { const [a, b] = [develop(counts, 1e6, x, y), scene(x + 0.5, y + 0.5, 0.4)]; off += a.reduce((t, v, i) => t + Math.abs(v - b[i]), 0) / 3; }
  // Wrong only along edges, where neighbours see different things.
  expect(off / (WIDE * HIGH)).toBeLessThan(0.06);
  const [a, b] = [develop(counts, 1e6, 60, 5), scene(60.5, 5.5, 0.4)];
  a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 1));
});
it('bends a turning propeller when rows are read one after another', () => {
  const still = Array.from({ length: HIGH }, (_, y) => Array.from({ length: WIDE }, (_, x) => scene(x, y, 0)[0]));
  const bent = Array.from({ length: HIGH }, (_, y) => Array.from({ length: WIDE }, (_, x) => scene(x, y, y * 0.06)[0]));
  const changed = still.flat().filter((v, i) => v !== bent.flat()[i]).length;
  expect(changed).toBeGreaterThan(150);
});
