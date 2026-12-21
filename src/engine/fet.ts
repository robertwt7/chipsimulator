/** Smooth transistor model: exponential below threshold, quadratic above. */
export const VDD = 0.7;
const VT = 0.3;
const SWING = 0.03; // n*kT/q, gives roughly 70 mV per decade

const ekv = (v: number) => Math.log(1 + Math.exp((v - VT) / (2 * SWING))) ** 2;

/** Drain current relative to fully on (1 at VDD). */
export const relativeCurrent = (vgs: number) => ekv(vgs) / ekv(VDD);

export function describeCurrent(vgs: number, path = 'all three sheets'): string {
  const i = relativeCurrent(vgs);
  if (i > 0.5) return `On. Current pours through ${path}.`;
  if (i > 0.01) return `Turning on: ${Math.round(i * 100)}% of full current.`;
  const f = Number((1 / i).toPrecision(2)).toLocaleString('en-US');
  return `Off, but not perfectly: it leaks 1/${f} of its full current.`;
}
