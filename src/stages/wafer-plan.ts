/** Which chips fit on a wafer, and which of them a stray flaw spoils. No drawing code, so tests run it alone. Lengths in mm. */
export const RADIUS = 150;
/** The rim is left empty, because films are uneven there. */
export const EDGE = 3;
/** The largest patch one flash can print. */
export const FIELD = [26, 33] as const;
/** Width of the cut between chips. */
export const LANE = 0.1;
/** Flaws per cm², about what a well-run factory reaches. */
export const FLAWS = 0.1;

export interface Die {
  x: number;
  z: number;
  /** Which printed patch it belongs to, in printing order. */
  field: number;
  bad: boolean;
}
export interface Plan {
  dies: Die[];
  /** Centres and sizes of the printed patches, in printing order. */
  fields: { x: number; z: number; w: number; d: number }[];
  good: number;
}

/** Fixed places for the flaws, whatever is printed over them. */
export function flaws(rand: () => number): [x: number, z: number][] {
  const area = Math.PI * (RADIUS / 10) ** 2;
  return Array.from({ length: Math.round(area * FLAWS) }, () => {
    const [a, r] = [rand() * Math.PI * 2, Math.sqrt(rand()) * RADIUS];
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

export function planWafer(side: number, spots: [number, number][]): Plan {
  const step = side + LANE;
  const [nx, nz] = FIELD.map((f) => Math.max(1, Math.floor(f / step)));
  const [w, d] = [nx * step, nz * step];
  const [cols, rows] = [w, d].map((s) => Math.ceil((RADIUS * 2) / s / 2));
  const fields: Plan['fields'] = [];
  const dies: Die[] = [];
  for (let r = -rows; r <= rows; r++)
    for (let q = -cols; q <= cols; q++) {
      // Back and forth, so the machine never has to run back empty.
      const [x, z] = [(r % 2 ? -q : q) * w, r * d];
      const here: Die[] = [];
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) {
          const [dx, dz] = [x + (i - (nx - 1) / 2) * step, z + (j - (nz - 1) / 2) * step];
          if (Math.hypot(Math.abs(dx) + side / 2, Math.abs(dz) + side / 2) > RADIUS - EDGE) continue;
          here.push({ x: dx, z: dz, field: fields.length, bad: spots.some(([a, b]) => Math.abs(a - dx) < side / 2 && Math.abs(b - dz) < side / 2) });
        }
      if (!here.length) continue;
      fields.push({ x, z, w, d });
      dies.push(...here);
    }
  return { dies, fields, good: dies.filter((k) => !k.bad).length };
}
