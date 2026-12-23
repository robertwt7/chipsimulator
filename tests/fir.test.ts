import { expect, it } from 'vitest';
import { Filter, filtered, noisy, passes, RATE, TAPS, weightsFor, WHISTLE } from '../src/stages/signal/fir';

const tone = (hz: number) => Int16Array.from({ length: 800 }, (_, i) => 12000 * Math.sin((2 * Math.PI * hz * i) / RATE));
const loud = (a: Int16Array) => Math.max(...a.slice(400).map(Math.abs));

it('removes the whistle and keeps the tune', () => {
  const w = weightsFor(0, 1500);
  expect(loud(filtered(tone(WHISTLE), w)) / 12000).toBeLessThan(0.03);
  expect(loud(filtered(tone(400), w)) / 12000).toBeGreaterThan(0.95);
});
it('does the opposite when asked for the high notes', () => {
  const w = weightsFor(1, 1500);
  expect(passes(w, WHISTLE)).toBeGreaterThan(0.95);
  expect(loud(filtered(tone(300), w)) / 12000).toBeLessThan(0.05);
});
it.each([300, 1500, 2600])('predicts how much of %i Hz comes through', (hz) => {
  const w = weightsFor(0, 1500);
  expect(loud(filtered(tone(hz), w)) / 12000).toBeCloseTo(passes(w, hz), 1);
});
it('repeats its weights when a single click comes in', () => {
  const w = weightsFor(0, 1500);
  const f = new Filter(w);
  const out = [32767, ...Array(TAPS - 1).fill(0)].map((x) => f.run(x));
  out.forEach((v, i) => expect(Math.abs(v - w[i])).toBeLessThanOrEqual(1));
});
it('changes nothing when told so', () => {
  const s = noisy();
  const out = filtered(s, weightsFor(2, 0));
  expect(Math.max(...out.map((v, i) => Math.abs(v - s[i])))).toBeLessThanOrEqual(1);
  expect(Math.max(...s.map(Math.abs))).toBeLessThan(32767);
});
it('never needs more than the 32 bits of the sum', () => {
  for (const kind of [0, 1]) for (const cut of [500, 1500, 3000]) expect(weightsFor(kind, cut).reduce((a, b) => a + Math.abs(b), 0) * 32768).toBeLessThan(2 ** 31);
});
