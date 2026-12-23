/** How a stack of thin layers reflects extreme ultraviolet light. No drawing code, so tests run it alone. Lengths in nm. */
export type Stuff = 'cap' | 'si' | 'mix' | 'mo' | 'dark';
/** `n` is the refractive index, the second number being how fast light is swallowed. */
export interface Film { of: Stuff; d: number; n: [number, number] }

/** One pair as measured on a real mask, top first. Where the two materials touch, they mix. */
export const PAIR: Film[] = [
  { of: 'si', d: 1.435, n: [0.99889336, 0.001918392] },
  { of: 'mix', d: 1.215, n: [0.96323059, 0.0041547321] },
  { of: 'mo', d: 1.807, n: [0.92539394, 0.0063108367] },
  { of: 'mix', d: 1.422, n: [0.96379023, 0.0041027391] },
  { of: 'si', d: 1.151, n: [0.9976784, 0.0019250528] },
];
export const CAP: Film[] = [
  { of: 'cap', d: 1.55, n: [0.93925613, 0.011132225] },
  { of: 'cap', d: 2.465, n: [0.89243499, 0.016227441] },
  { of: 'cap', d: 1.61, n: [0.94843207, 0.0088824872] },
];
export const DARK: Film[] = [
  { of: 'dark', d: 1.44, n: [0.99375, 0.00228] },
  { of: 'dark', d: 1.44, n: [0.96463, 0.01841] },
  { of: 'dark', d: 1.44, n: [0.95139, 0.03037] },
  { of: 'dark', d: 55.02, n: [0.95056, 0.03163] },
  { of: 'dark', d: 2.57, n: [0.948, 0.03026] },
];
const thick = (f: Film[]) => f.reduce((s, l) => s + l.d, 0);
export const PERIOD = thick(PAIR);
export const CAP_D = thick(CAP);
export const DARK_D = thick(DARK);
export const PAIRS = 40;
/** The light's wavelength, and how far from straight down it comes in. */
export const LIGHT = 13.5;
export const LEAN = (5.4 * Math.PI) / 180;
const GLASS: C = [0.978, 0.0108];

type C = [number, number];
const add = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const sub = (a: C, b: C): C => [a[0] - b[0], a[1] - b[1]];
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a: C, b: C): C => { const l = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / l, (a[1] * b[0] - a[0] * b[1]) / l]; };
const root = (a: C): C => { const l = Math.hypot(...a); const r = Math.sqrt((l + a[0]) / 2); return [r, a[1] / (2 * r)]; };
/** e to the power of i times `a`. */
const turn = (a: C): C => { const s = Math.exp(-a[1]); return [s * Math.cos(a[0]), s * Math.sin(a[0])]; };

/** Share of the light sent back, and the wave in the middle of every film, for incoming light of strength 1. */
export function reflect(films: Film[], light = LIGHT, lean = LEAN): { back: number; field: C[] } {
  const slow = (n: C): C => root(sub(mul(n, n), [Math.sin(lean) ** 2, 0]));
  /** From just below a surface to just above it. */
  const cross = (above: C, below: C, [d, u]: [C, C]): [C, C] => {
    const [p, m] = [add(above, below), sub(above, below)];
    const twice: C = [2 * above[0], 2 * above[1]];
    return [div(add(mul(p, d), mul(m, u)), twice), div(add(mul(m, d), mul(p, u)), twice)];
  };
  let under = slow(GLASS);
  // Down and up. Nothing comes back from deep in the glass.
  let wave: [C, C] = [[1, 0], [0, 0]];
  const field: C[] = new Array(films.length);
  for (let i = films.length - 1; i >= 0; i--) {
    const q = slow(films[i].n);
    wave = cross(q, under, wave);
    const half = (Math.PI * films[i].d) / light;
    const step: C = [q[0] * half, q[1] * half];
    const [down, up] = [turn([-step[0], -step[1]]), turn(step)];
    wave = [mul(wave[0], down), mul(wave[1], up)];
    field[i] = add(...wave);
    wave = [mul(wave[0], down), mul(wave[1], up)];
    under = q;
  }
  wave = cross([Math.cos(lean), 0], under, wave);
  const r = div(wave[1], wave[0]);
  return { back: r[0] ** 2 + r[1] ** 2, field: field.map((f) => div(f, wave[0])) };
}
export const stack = (pairs: number): Film[] => [...CAP, ...Array.from({ length: pairs }, () => PAIR).flat()];
