const STEPS: [number, string][] = [
  [1e3, 'km'],
  [1, 'm'],
  [1e-2, 'cm'],
  [1e-3, 'mm'],
  [1e-6, 'µm'],
  [1e-9, 'nm'],
  [1e-12, 'pm'],
  [1e-15, 'fm'],
];

/** 2.15e-1 -> "21.5 cm" */
export function formatLength(metres: number, digits = 3): string {
  // Below 1 nm chip people still say "0.5 nm", so pm starts at 0.1 nm.
  const step =
    metres < 1e-9 && metres >= 1e-10
      ? ([1e-9, 'nm'] as [number, string])
      : (STEPS.find(([m]) => metres >= m * 0.9999) ?? STEPS[STEPS.length - 1]);
  const n = Number((metres / step[0]).toPrecision(digits));
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 3 })} ${step[1]}`;
}

/** Largest 1/2/5 x 10^n length that fits in `max` metres. */
export function niceLength(max: number): number {
  const p = 10 ** Math.floor(Math.log10(max));
  const m = max / p;
  return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p;
}
