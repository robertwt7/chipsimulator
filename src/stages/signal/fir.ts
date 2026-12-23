/** A digital filter in 16-bit whole numbers, as signal processors ran it. No drawing code, so tests run it alone. */
import { hertz, TUNE } from '../sound/voice';

export const TAPS = 16;
/** Samples a second on a telephone line. */
export const RATE = 8000;
/** A weight of one is written as 32,768. */
const ONE = 32768;
const fit = (v: number) => Math.max(-ONE, Math.min(ONE - 1, Math.round(v)));

export const KINDS = ['Low notes', 'High notes', 'All'] as const;
/** Weights for a filter that divides the sound at `cut` Hz. */
export function weightsFor(kind: number, cut: number): Int16Array {
  const mid = (TAPS - 1) / 2;
  if (kind === 2) return Int16Array.from({ length: TAPS }, (_, i) => (i === 0 ? ONE - 1 : 0));
  // The high notes are kept by moving a filter for low ones up to the other end of the range.
  const f = (kind ? RATE / 2 - cut : cut) / RATE;
  const raw = Array.from({ length: TAPS }, (_, i) => {
    const x = Math.PI * 2 * f * (i - mid);
    return (Math.sin(x) / x) * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (TAPS - 1)));
  });
  const sum = raw.reduce((a, b) => a + b, 0);
  return Int16Array.from(raw.map((v, i) => fit((v / sum) * ONE * (kind && i % 2 ? -1 : 1))));
}

export class Filter {
  /** The latest samples, the newest first. */
  line = new Int16Array(TAPS);
  sum = 0;
  constructor(public weights: Int16Array) {}
  /** A new sample comes in and the oldest falls off the end. */
  take(x: number) {
    this.line.copyWithin(1, 0);
    this.line[0] = x;
    this.sum = 0;
  }
  /** One multiplication, added to the sum. */
  step(i: number) {
    return (this.sum += this.line[i] * this.weights[i]);
  }
  get out() {
    return fit(this.sum / ONE);
  }
  run(x: number): number {
    this.take(x);
    for (let i = 0; i < TAPS; i++) this.step(i);
    return this.out;
  }
}
/** How much of a steady tone comes through, 0 to 1. */
export function passes(weights: Int16Array, hz: number): number {
  let [a, b] = [0, 0];
  weights.forEach((v, i) => { const p = (2 * Math.PI * hz * i) / RATE; a += v * Math.cos(p); b += v * Math.sin(p); });
  return Math.hypot(a, b) / ONE;
}

/** The whistle that spoils the tune, Hz. */
export const WHISTLE = 3000;
export const BEAT = 0.42;
/** A tune with a whistle over it, as samples. */
export function noisy(): Int16Array {
  const out: number[] = [];
  let phase = 0;
  for (const [note, beats] of TUNE) {
    const n = Math.round(beats * BEAT * RATE);
    for (let i = 0; i < n; i++) {
      phase += hertz(note) / RATE;
      const swell = Math.min(1, i / 160) * Math.min(1, (n - i) / 400) * Math.exp((-1.5 * i) / n);
      const tone = Math.sin(2 * Math.PI * phase) + 0.25 * Math.sin(4 * Math.PI * phase);
      out.push(fit(ONE * (0.42 * swell * tone + 0.3 * Math.sin((2 * Math.PI * WHISTLE * out.length) / RATE))));
    }
  }
  return Int16Array.from(out);
}
export function filtered(input: Int16Array, weights: Int16Array): Int16Array {
  const f = new Filter(weights);
  return input.map((x) => f.run(x));
}
