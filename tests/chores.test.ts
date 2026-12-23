import { expect, it } from 'vitest';
import { CLOCK, Counter, frame, pass, Referee, startFor } from '../src/stages/chores/work';

it('counts at the speed of a PC and gives the usual note', () => {
  expect(CLOCK).toBeCloseTo(1193181.8, 1);
  expect(startFor(440)).toBe(2712);
  expect(CLOCK / 65536).toBeCloseTo(18.2, 1);
});
it.each([10, 7, 2])('is high for half of a count of %i, and one tick more if it is odd', (n) => {
  const c = new Counter(n);
  const seen = Array.from({ length: n * 3 }, () => { const v = [c.left, c.high] as const; c.tick(); return v; });
  expect(seen.filter(([, h]) => h).length).toBe(3 * Math.ceil(n / 2));
  expect(Math.min(...seen.map(([l]) => l))).toBe(1);
  expect(Math.max(...seen.map(([l]) => l))).toBe(n);
  const jump = new Counter(n);
  jump.tick(n * 3);
  expect(jump.left).toBe(n);
});
const text = [...'HELLO'].map((c) => c.charCodeAt(0));
const read = (off: number) => pass(text, off).map((g) => String.fromCharCode(g.letter)).join('');
it('sends a letter with its smallest bit first', () => expect(frame(0b01001000)).toEqual([0, 0, 0, 0, 1, 0, 0, 1, 0, 1]));
it.each([0, 3, -3, 4, -4])('understands a clock that is %i%% off', (off) => expect(read(off)).toBe('HELLO'));
it.each([8, -8, 12])('gets letters wrong when the clock is %i%% off', (off) => expect(read(off)).not.toBe('HELLO'));

const run = (turns: boolean) => {
  const r = new Referee(turns);
  for (let k = 0; k < 800; k++) { for (let i = 0; i < 8; i++) r.ask(i); r.begin(); r.finish(); }
  return r.served;
};
it('starves the last lines when everyone asks at once, unless they take turns', () => {
  expect(run(false)).toEqual([800, 0, 0, 0, 0, 0, 0, 0]);
  expect(run(true)).toEqual(Array(8).fill(100));
});
