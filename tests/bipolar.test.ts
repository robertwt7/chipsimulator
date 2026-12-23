import { describe, expect, it } from 'vitest';
import type { RangeControl, ToggleControl } from '../src/engine/types';
import { across, blink, CIRCUITS, draw, gain, PIECES, simulate, tally, type CircuitId } from '../src/stages/bipolar/circuits';

describe.each(Object.keys(CIRCUITS) as CircuitId[])('the %s', (id) => {
  const { pieces, pads, wires } = draw(id, 1450, 1380);
  it('keeps its parts apart and clear of the pads', () => {
    const boxes = [...pieces.map((p) => ({ x: p.x, z: p.z, w: PIECES[p.kind].w, d: PIECES[p.kind].d, k: p.kind })), ...pads.map((p) => ({ ...p, w: 100, d: 100, k: 'pad' }))];
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2, `${JSON.stringify(a)} on ${JSON.stringify(b)}`).toBe(true)));
  });
  it('joins every wire end to end, and never lets two cross on the same level', () => {
    const seen = new Map<string, number>();
    wires.forEach((w, i) => {
      w.runs.slice(1).forEach((r, k) => expect([r.x0, r.z0]).toEqual([w.runs[k].x1, w.runs[k].z1]));
      const own = new Set<string>();
      for (const r of w.runs) {
        if (r.under) continue;
        const n = Math.max(Math.abs(r.x1 - r.x0), Math.abs(r.z1 - r.z0)) / 20;
        for (let s = 1; s < n; s++) own.add(`${r.x0 + ((r.x1 - r.x0) * s) / n},${r.z0 + ((r.z1 - r.z0) * s) / n}`);
      }
      own.forEach((c) => {
        const other = wires[seen.get(c) ?? -1];
        // Wires from one pad are the same connection.
        expect(!other || (w.pad !== undefined && other.pad === w.pad), `wires ${seen.get(c)} and ${i} touch at ${c}`).toBe(true);
        seen.set(c, i);
      });
    });
  });
  it('gives every pin a level', () => {
    const s = simulate(id).step(0.1, 1);
    expect(s.pads).toHaveLength(pads.length);
    expect(s.groups).toHaveLength(CIRCUITS[id].groups.length);
  });
});

it('has the published number of parts', () => {
  expect(tally('555')).toMatchObject({ transistors: 25, diodes: 2, resistors: 15 });
  expect(tally('741')).toMatchObject({ transistors: 20, capacitors: 1 });
});

it('blinks at the pace the textbook formula gives', () => {
  const sim = simulate('555');
  const [r, c] = sim.controls as RangeControl[];
  r.set(100);
  c.set(20);
  let [last, turns, time, first, end] = [0, 0, 0, 0, 0];
  while (time < 60) {
    const out = sim.step(0.01, (time += 0.01)).pads[2];
    if (out && !last) (turns++, (first ||= time), (end = time));
    last = out;
  }
  const [up, down] = blink(100e3, 20e-6);
  expect((end - first) / (turns - 1)).toBeCloseTo(up + down, 1);
});
it('never flashes more than three times a second', () => {
  const [r, c] = simulate('555').controls as RangeControl[];
  const [up, down] = blink(r.min * 1e3, c.min * 1e-6);
  expect(1 / (up + down)).toBeLessThan(3);
});
it('answers low only when both inputs are high', () => {
  const sim = simulate('7400');
  const [a, b] = sim.controls as ToggleControl[];
  for (const [p, q] of [[false, false], [false, true], [true, false], [true, true]]) {
    a.set(p);
    b.set(q);
    expect(sim.step(0.1, 0).pads[2] > 0.5).toBe(!(p && q));
  }
});
it('loses more electrons in a thicker base', () => {
  expect(across(1)).toBeCloseTo(0.995, 3);
  expect(gain(0.5)).toBeGreaterThan(gain(1));
  expect(gain(1)).toBeGreaterThan(50);
});
