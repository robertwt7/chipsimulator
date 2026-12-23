import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { EDGE, FIELD, flaws, planWafer, RADIUS } from '../src/stages/wafer-plan';

const spots = flaws(new Kit().rand);
describe('chips on a wafer', () => {
  it('keeps every chip whole, inside the rim and apart from its neighbours', () => {
    for (const side of [5, 10, 17, 25]) {
      const { dies, fields } = planWafer(side, spots);
      for (const { x, z } of dies) expect(Math.hypot(Math.abs(x) + side / 2, Math.abs(z) + side / 2)).toBeLessThanOrEqual(RADIUS - EDGE);
      expect(new Set(dies.map((d) => `${d.x.toFixed(2)},${d.z.toFixed(2)}`)).size).toBe(dies.length);
      const xs = [...new Set(dies.map((d) => d.x.toFixed(3)))].map(Number).sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(side);
      for (const f of fields) expect(f.w <= FIELD[0] && f.d <= FIELD[1]).toBe(true);
    }
  });
  it('gets close to the published count for a 100 mm² chip', () => {
    // Wikipedia gives 640 gross dies, which includes ones that overlap the edge.
    const n = planWafer(10, spots).dies.length;
    expect(n).toBeGreaterThan(560);
    expect(n).toBeLessThan(640);
  });
  it('loses a larger share of larger chips', () => {
    const share = (side: number) => { const p = planWafer(side, spots); return p.good / p.dies.length; };
    expect(share(5)).toBeGreaterThan(share(12));
    expect(share(12)).toBeGreaterThan(share(25));
  });
});
