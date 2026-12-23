import { expect, it } from 'vitest';
import { DARK, PAIR, PAIRS, PERIOD, reflect, stack, type Film } from '../src/stages/scanner/mirror';

it('matches the textbook answer for a bare surface and for a film of nothing', () => {
  const air: Film = { of: 'si', d: 5, n: [1, 0] };
  // Glass alone, straight down: |(1 - n) / (1 + n)|².
  const bare = (0.022 ** 2 + 0.0108 ** 2) / (1.978 ** 2 + 0.0108 ** 2);
  expect(reflect([], 13.5, 0).back).toBeCloseTo(bare, 9);
  expect(reflect([air], 13.5, 0).back).toBeCloseTo(bare, 9);
});
it('reflects about 62% of the right light with 40 pairs, and little of any other', () => {
  expect(reflect(stack(PAIRS)).back).toBeCloseTo(0.616, 2);
  // On its own a pair sends back less than 1%, once the glass below is left out.
  const pair = reflect(PAIR.concat({ of: 'dark', d: 5000, n: [0.99889336, 0.001918392] })).back;
  expect(pair).toBeLessThan(0.01);
  expect(pair).toBeGreaterThan(0.001);
  expect(reflect(stack(60)).back - reflect(stack(PAIRS)).back).toBeLessThan(0.015);
  for (const nm of [12.5, 14.5]) expect(reflect(stack(PAIRS), nm).back).toBeLessThan(0.03);
});
it('sends almost nothing back from the dark film', () => {
  expect(reflect([...DARK, ...stack(PAIRS)]).back).toBeLessThan(0.015);
});
it('has pairs half a wave thick, and a wave that dies away with depth', () => {
  expect(PERIOD / 13.5).toBeCloseTo(0.5, 1);
  const { field } = reflect(stack(PAIRS));
  const strength = (from: number) => Math.max(...field.slice(from, from + 10).map(([a, b]) => a * a + b * b));
  expect(strength(0)).toBeGreaterThan(strength(100) * 5);
});
