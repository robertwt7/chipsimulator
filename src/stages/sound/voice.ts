/** One voice of the SID, as its data sheet describes it. No drawing or sound code, so tests run it alone. */
/** Ticks a second. */
export const CLOCK = 1_000_000;
export const COUNTER_BITS = 24;
export const PITCH_BITS = 16;
const FULL = 2 ** COUNTER_BITS;
/** The number to write for a pitch in Hz, and the pitch a number really gives. */
export const numberFor = (hz: number) => Math.min(2 ** PITCH_BITS - 1, Math.round((hz * FULL) / CLOCK));
export const pitchOf = (n: number) => (n * CLOCK) / FULL;

export const WAVES = ['Triangle', 'Sawtooth', 'Pulse', 'Noise'] as const;
export type Wave = (typeof WAVES)[number];

/** A shift register that feeds back on itself: it visits over eight million values in an order that looks random. */
export const stir = (s: number) => ((s << 1) & 0x7fffff) | (((s >> 22) ^ (s >> 17)) & 1);
/** The top eight bits of the wave, from the counter and the random register, 0 to 1. */
export function shape(wave: Wave, counter: number, random = 0): number {
  const top = Math.floor(counter / 2 ** (COUNTER_BITS - 8)) & 255;
  if (wave === 'Sawtooth') return top / 255;
  if (wave === 'Pulse') return top > 127 ? 1 : 0;
  // Flipping the lower bits in the second half turns a ramp into a peak.
  if (wave === 'Triangle') return (((top & 128 ? ~top : top) & 127) << 1) / 254;
  return (random & 255) / 255;
}

/** Loudness while a note is held and after it is let go, 0 to 1. Times in seconds. */
export interface Envelope { attack: number; decay: number; sustain: number; release: number }
export function loudness(e: Envelope, since: number, held: number): number {
  const on = (t: number) => (t < e.attack ? t / e.attack : e.sustain + (1 - e.sustain) * Math.exp((-4 * (t - e.attack)) / e.decay));
  return since < held ? on(Math.max(0, since)) : on(held) * Math.exp((-4 * (since - held)) / e.release);
}

/** Pitches as steps from the A of 440 Hz, and lengths in beats. "Ode to Joy", Beethoven, 1824. */
export const TUNE: [step: number, beats: number][] = ([
  [7, 1], [7, 1], [8, 1], [10, 1], [10, 1], [8, 1], [7, 1], [5, 1], [3, 1], [3, 1], [5, 1], [7, 1], [7, 1.5], [5, 0.5], [5, 2],
  [7, 1], [7, 1], [8, 1], [10, 1], [10, 1], [8, 1], [7, 1], [5, 1], [3, 1], [3, 1], [5, 1], [7, 1], [5, 1.5], [3, 0.5], [3, 2],
] as [number, number][]).map(([s, b]) => [s - 12, b]);
export const hertz = (step: number) => 440 * 2 ** (step / 12);
const NAMES = ['A', 'A♯', 'B', 'C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯'];
export const noteName = (step: number) => NAMES[((step % 12) + 12) % 12];
