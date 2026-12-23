import { describe, expect, it } from 'vitest';
import { registry } from '../src/stages';

const all = [...registry.values()];

describe.each(all.map((s) => [s.id, s] as const))('stage %s', (id, s) => {
  it('hangs off a real, larger parent', () => {
    if (!s.parent) return;
    const p = registry.get(s.parent)!;
    expect(p, `parent "${s.parent}"`).toBeDefined();
    const ratio = (p.size * p.unit) / (s.size * s.unit);
    expect(ratio).toBeGreaterThan(1.8);
    expect(ratio, 'gap too wide: add a stage between').toBeLessThan(150);
  });
  it('can be reached by clicking something in its parent', () => {
    if (!s.parent) return;
    const doors = registry.get(s.parent)!.parts.filter((p) => p.enter === id);
    expect(doors).toHaveLength(1);
    // The stage has to open out of the thing that was clicked.
    const inside = doors[0].boxes.some(([x, y, z, sx, sy, sz]) =>
      [[s.anchor[0], x, sx], [s.anchor[1], y, sy], [s.anchor[2], z, sz]].every(([a, c, d]) => Math.abs(a - c) <= d / 2 + registry.get(s.parent!)!.size * 0.01),
    );
    expect(inside, 'anchor lies outside its door').toBe(true);
  });
  it('has sound parts', () => {
    expect(new Set(s.parts.map((p) => p.id)).size).toBe(s.parts.length);
    for (const p of s.parts) {
      expect(p.boxes.length).toBeGreaterThan(0);
      for (const b of p.boxes) expect(Math.min(b[3], b[4], b[5])).toBeGreaterThan(0);
      if (p.enter) expect(registry.get(p.enter)?.parent).toBe(id);
    }
    if (s.mainChild) expect(registry.get(s.mainChild)?.parent).toBe(id);
  });
});

it('gives stages that share a model the same framing and doors', () => {
  const seen = new Map<string, string>();
  for (const s of all) {
    if (!s.model) continue;
    const shape = JSON.stringify([s.size, s.unit, s.focus, s.parts.map((p) => [p.id, p.boxes])]);
    expect(seen.get(s.model) ?? shape, s.id).toBe(shape);
    seen.set(s.model, shape);
  }
});

it('lists every chip on the bench in the menu', () => {
  const bench = registry.get('bench')!;
  const listed = bench.menu!.flatMap((m) => m.parts).sort();
  expect(listed).toEqual(bench.parts.filter((p) => p.enter).map((p) => p.id).sort());
});

it('lets every stage with a way in carry on zooming', () => {
  for (const s of registry.values()) if (s.parts.some((p) => p.enter)) expect(s.mainChild, `${s.id} has a door but nowhere to scroll to`).toBeTruthy();
});
