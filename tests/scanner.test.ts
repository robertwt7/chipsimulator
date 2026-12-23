import { expect, it } from 'vitest';
import { APART, SLOWER } from '../src/stages/scanner/droplet';
import { collectorAt, facing, KEPT, LEFT, NARROW, PATH, PLASMA, REFLECTIONS } from '../src/stages/scanner/optics';

it('turns every mirror so that light really goes to the next one', () => {
  PATH.forEach((s, i) => {
    if (!s.wide) return;
    const [a, p, b] = [PATH[i - 1].at, s.at, PATH[i + 1].at];
    const n = facing(a, p, b);
    const d = [p[0] - a[0], p[1] - a[1]];
    const k = 2 * (d[0] * n[0] + d[1] * n[1]);
    const out = [d[0] - k * n[0], d[1] - k * n[1]];
    const to = [b[0] - p[0], b[1] - p[1]];
    expect(k, 'hit from the front').toBeLessThan(0);
    expect((out[0] * to[0] + out[1] * to[1]) / (Math.hypot(...out) * Math.hypot(...to))).toBeCloseTo(1, 6);
  });
});
it('never sends light through the back of another mirror', () => {
  PATH.slice(1).forEach((s, i) => {
    const [a, b] = [PATH[i].at, s.at];
    PATH.forEach((m, k) => {
      if (!m.wide || k === i || k === i + 1) return;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const u = Math.min(1, Math.max(0, ((m.at[0] - a[0]) * (b[0] - a[0]) + (m.at[1] - a[1]) * (b[1] - a[1])) / l ** 2));
      const n = facing(PATH[k - 1].at, m.at, PATH[k + 1].at);
      const off = [a[0] + (b[0] - a[0]) * u - m.at[0], a[1] + (b[1] - a[1]) * u - m.at[1]];
      // The mirror is a line across its normal. How close the beam comes to it, end to end.
      const side = (p: readonly number[]) => (p[0] - m.at[0]) * n[0] + (p[1] - m.at[1]) * n[1];
      const [sa, sb] = [side(a), side(b)];
      if (sa * sb > 0) return expect(Math.hypot(...off)).toBeGreaterThan(0.02);
      const at = a.map((v, q) => v + ((b[q] - v) * sa) / (sa - sb));
      expect(Math.hypot(at[0] - m.at[0], at[1] - m.at[1]), `beam ${i} hits mirror ${k}`).toBeGreaterThan(m.wide / 2);
    });
  });
});
it('keeps about 2% of the light', () => {
  expect(REFLECTIONS).toBe(11);
  expect(KEPT ** REFLECTIONS).toBeCloseTo(0.02, 2);
  expect(LEFT[LEFT.length - 1]).toBeCloseTo(KEPT ** REFLECTIONS, 6);
});
it('has a collector that brings all the light to one point', () => {
  const far = (NARROW[0] - PLASMA[0]) * 1000;
  const total = [1.7, 2, 2.5, 3].map((a) => {
    const r = collectorAt(a);
    return r + Math.hypot(Math.cos(a) * r - far, Math.sin(a) * r);
  });
  // An ellipse: every way round is the same length.
  total.forEach((l) => expect(l).toBeCloseTo(total[0], 6));
});
it('spaces the drops by their speed and rate', () => {
  expect(APART).toBeCloseTo(1400, 6);
  expect(SLOWER).toBe(300_000);
});
