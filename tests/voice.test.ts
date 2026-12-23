import { expect, it } from 'vitest';
import { loudness, noteName, numberFor, pitchOf, shape, stir, TUNE } from '../src/stages/sound/voice';

it('turns a pitch into a number the way the data sheet says', () => {
  expect(numberFor(440)).toBe(7382);
  expect(pitchOf(numberFor(440))).toBeCloseTo(440, 1);
  // The highest number gives just under 4 kHz.
  expect(pitchOf(65535)).toBeGreaterThan(3900);
  expect(pitchOf(65535)).toBeLessThan(4000);
});
it('draws the four waves from the same counter', () => {
  const at = (p: number) => Math.floor(p * 2 ** 24);
  expect(shape('Sawtooth', at(0))).toBe(0);
  expect(shape('Sawtooth', at(0.999))).toBe(1);
  expect([0.1, 0.4, 0.6, 0.9].map((p) => shape('Pulse', at(p)))).toEqual([0, 0, 1, 1]);
  expect(shape('Triangle', at(0.499))).toBe(1);
  expect(shape('Triangle', at(0.25))).toBeCloseTo(shape('Triangle', at(0.75)), 1);
  for (let i = 1; i < 256; i++) expect(Math.abs(shape('Triangle', i * 65536) - shape('Triangle', (i - 1) * 65536))).toBeLessThan(0.01);
});
it('makes noise that never gets stuck', () => {
  let s = 0x7ffff8;
  const seen = new Set<number>();
  for (let i = 0; i < 20000; i++) seen.add((s = stir(s)));
  expect(seen.size).toBe(20000);
  expect(seen.has(0)).toBe(false);
});
it('swells, settles and dies away', () => {
  const e = { attack: 0.1, decay: 0.3, sustain: 0.6, release: 0.2 };
  expect(loudness(e, 0, 1)).toBe(0);
  expect(loudness(e, 0.1, 1)).toBeCloseTo(1, 5);
  expect(loudness(e, 0.99, 1)).toBeCloseTo(0.6, 2);
  expect(loudness(e, 1.6, 1)).toBeLessThan(0.01);
});
it('plays Ode to Joy in C, two lines of sixteen beats', () => {
  expect(TUNE.reduce((s, [, b]) => s + b, 0)).toBe(32);
  expect(TUNE.slice(0, 5).map(([s]) => noteName(s))).toEqual(['E', 'E', 'F', 'G', 'G']);
});
