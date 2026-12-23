import { expect, it } from 'vitest';
import { BEATS, best, CLEAN, DIGITS, DOTS, SCRAMBLED, scores, spoil, Systolic, WEIGHTS } from '../src/stages/matrix/systolic';

it('has 640 weights that fit in eight bits', () => {
  expect(WEIGHTS.map((w) => w.length)).toEqual(Array(DIGITS).fill(DOTS));
  expect(Math.max(...WEIGHTS.flat().map(Math.abs))).toBeLessThanOrEqual(127);
});
it('reads every digit, and still does with any one dot flipped', () => {
  CLEAN.forEach((x, y) => {
    expect(best(scores(WEIGHTS, x))).toBe(y);
    for (let i = 0; i < DOTS; i++) expect(best(scores(WEIGHTS, x.map((v, j) => (j === i ? 1 - v : v))))).toBe(y);
  });
});
it('reads nearly all digits with a tenth of the dots flipped', () => {
  let right = 0;
  for (let n = 0; n < 2000; n++) right += +(best(scores(WEIGHTS, spoil(CLEAN[n % 10], 0.1, n))) === n % 10);
  expect(right / 2000).toBeGreaterThan(0.98);
});
it('knows nothing once the weights are scrambled', () => {
  expect([...SCRAMBLED.flat()].sort()).toEqual([...WEIGHTS.flat()].sort());
  expect(CLEAN.filter((x, y) => best(scores(SCRAMBLED, x)) === y).length).toBeLessThan(5);
});
it('gets the plain answer beat by beat, with a new picture on every beat', () => {
  const pictures = Array.from({ length: 12 }, (_, n) => spoil(CLEAN[(n * 3) % 10], 0.1, n));
  const grid = new Systolic((n) => pictures[n] ?? null);
  const got = pictures.map(() => Array(DIGITS).fill(NaN));
  let last = 0;
  while (got.flat().some(Number.isNaN)) {
    grid.step();
    for (let k = 0; k < DIGITS; k++) { const { picture, score } = grid.leaving(k); if (got[picture]) got[picture][k] = score; }
    if (!got[0].some(Number.isNaN) && !last) last = grid.beat + 1;
  }
  expect(got).toEqual(pictures.map((p) => scores(WEIGHTS, p)));
  expect(last).toBe(BEATS);
  expect(grid.beat + 1).toBe(BEATS + 11);
});
