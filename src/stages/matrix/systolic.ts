/** A grid of multipliers that reads digits, worked out beat by beat. No drawing code, so tests run it alone. */

export const DOTS = 64;
export const DIGITS = 10;
/** Eight rows of eight dots for each digit. */
const SHAPES = [
  '..####.. .##..##. ##....## ##....## ##....## ##....## .##..##. ..####..',
  '...##... ..###... .####... ...##... ...##... ...##... ...##... .######.',
  '.#####.. ##...##. .....##. ....##.. ...##... ..##.... .##..... #######.',
  '.#####.. ##...##. .....##. ..####.. .....##. .....##. ##...##. .#####..',
  '....##.. ...###.. ..####.. .##.##.. ##..##.. #######. ....##.. ....##..',
  '#######. ##...... ##...... ######.. .....##. .....##. ##...##. .#####..',
  '..####.. .##..... ##...... ######.. ##...##. ##...##. ##...##. .#####..',
  '#######. .....##. ....##.. ....##.. ...##... ...##... ..##.... ..##....',
  '.#####.. ##...##. ##...##. .#####.. ##...##. ##...##. ##...##. .#####..',
  '.#####.. ##...##. ##...##. ##...##. .######. .....##. ....##.. .####...',
];
export const CLEAN = SHAPES.map((s) => [...s.replace(/ /g, '')].map((c) => +(c === '#')));

/** Whole numbers from -127 to 127, one line for each digit, learned from noisy copies of the shapes by `scripts/digits/train.mjs`. */
const PACKED = [
  'f2h2l5N7eoiKhH9/h4p/k9mJajE/donb7aJXDgZXodf1nmYcClGD2emggmlBXX+6oKqahnJ3f4yMg3yDi3N5ig==',
  'SF9xu35vYHlEUrrWiHFDbz5xwfudf0ViUUym3ZF5TWEoGWunjnRKYScqbbqrcUtXTE+EzMKvhpVjgZ6jn8Cpkg==',
  'kJeDYYikiId/kIh1pb25lllsTFFpptmgOidBYm+Ek4RGYXWZiFJBUHSQwrxpMBNGncrMsY1uVWPMvaKgi5OafQ==',
  'mZqMdIWWgYelh3qCl6Cmj0xFepWirah+ISFmhZ6PfpAsPldwjZOUhWVLOzl3r7ylrphqXXehtX6rq4hmiKWGhw==',
  'LDdgjaF1c2sbKECbgXZ7YzRYncCukoBgc66Pt76IhVTLzKW0n7aFbZqhmMagoaFYXlFAi5ScgntEOC5Zdox5Yw==',
  '5buPWV5pnHvk0Y5zXzo0b9HLqJFoHidGraOHe3ZcXHZGYmluho6sjj1fXThzn7+pgoh6YX+my5aVkohse6Gfkg==',
  'TmKWmF1OUGdSf55WMAEiVaqorJlYHiRM1s6sen9rYWzk4pFchJmtfdDaiCxwn6WYtrGUZYOCn5CPlotncHaQlA==',
  'n5SFi5jBzbBUfXy/vuDRqiUrJoG5ppWXODdlnpSdgWZKSYjQlGpkalNpntu8XT5iPUWWpWI3J19XWKO+aS88dQ==',
  'fpJ/aGxvfHy1jXBLb4uoiqmskWCDn6iAcq6jeJWAe3rJvYtcd3R6cdrGcS9dfoeKuZ1wRllrlIWTf3hecXOCfQ==',
  'lYyBZ4B/dXm0km5GeIyTfci0ZyNvpaqbyMaSbX6wxJ9olLCLoZykn0NTh7OYmp5/PDlZZHdmSnlHXWCMiVFZZQ==',
];
export const WEIGHTS = PACKED.map((s) => Array.from(atob(s), (c) => c.charCodeAt(0) - 128));

/** The same numbers in the wrong places: nothing is missing, but nothing is known. */
export const SCRAMBLED = WEIGHTS.map((_, k) => Array.from({ length: DOTS }, (_, i) => { const j = (i + k * DOTS) * 267 % 640; return WEIGHTS[Math.floor(j / DOTS)][j % DOTS]; }));

/** A copy with some of its dots flipped. The same seed gives the same copy. */
export function spoil(dots: number[], share: number, seed: number): number[] {
  let s = seed * 7919 + 1;
  return dots.map((v) => {
    s = (s + 0x6d2b79f5) | 0;
    let q = Math.imul(s ^ (s >>> 15), 1 | s);
    q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
    return ((q ^ (q >>> 14)) >>> 0) / 2 ** 32 < share ? 1 - v : v;
  });
}

export const scores = (weights: number[][], dots: number[]) => weights.map((w) => w.reduce((s, v, i) => s + v * dots[i], 0));
export const best = (list: number[]) => list.indexOf(Math.max(...list));

/** Beats from the first dot going in to the last score coming out. */
export const BEATS = DOTS + DIGITS - 1;

/**
 * Weights stay where they are. Dots move down one row a beat, sums move right one column a beat.
 * Dot `i` of a picture has to wait `i` beats, so that it meets the sum it belongs to.
 */
export class Systolic {
  beat = -1;
  /** `dots[k][i]` and `sums[k][i]` are what multiplier `i` of row `k` holds now. */
  dots = Array.from({ length: DIGITS }, () => new Int8Array(DOTS));
  sums = Array.from({ length: DIGITS }, () => new Int32Array(DOTS));

  /** `picture(n)` starts going in on beat `n`. */
  constructor(private picture: (n: number) => number[] | null, public weights = WEIGHTS) {}

  entering = (i: number, beat = this.beat) => (beat >= i ? this.picture(beat - i)?.[i] ?? 0 : 0);

  step() {
    this.beat++;
    for (let k = DIGITS - 1; k > 0; k--) this.dots[k].set(this.dots[k - 1]);
    for (let i = 0; i < DOTS; i++) this.dots[0][i] = this.entering(i);
    for (let k = 0; k < DIGITS; k++) for (let i = DOTS - 1; i >= 0; i--) this.sums[k][i] = (i ? this.sums[k][i - 1] : 0) + this.weights[k][i] * this.dots[k][i];
  }

  /** The score leaving row `k` now, and which picture it is for. */
  leaving = (k: number) => ({ picture: this.beat - (DOTS - 1) - k, score: this.sums[k][DOTS - 1] });
}
