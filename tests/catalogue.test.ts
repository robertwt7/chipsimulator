import { rush, steps } from '../src/engine/build';
import { describe, expect, it } from 'vitest';
import { ALL, CATALOGUE, doorOf, entry, shapeOf } from '../src/catalogue';
import { Kit } from '../src/engine/kit';
import type { StageDef } from '../src/engine/types';
import { pathThrough, visibility } from '../src/engine/zoom';
import { registry, showcase } from '../src/stages';

const width = (s: StageDef) => s.size * s.unit;

/** Follows `enter` from a chip's package to its last stage. */
function stagesOf(id: string): StageDef[] {
  const out: StageDef[] = [];
  const todo = [`${id}/package`];
  for (let next = todo.pop(); next; next = todo.pop()) {
    const s = registry.get(next)!;
    out.push(s);
    todo.push(...s.parts.flatMap((p) => (p.enter ? [p.enter] : [])));
  }
  return out;
}

it('has a working route for every chip, with no gap in the zoom', () => {
  const problems: string[] = [];
  for (const e of CATALOGUE) {
    const say = (s: string) => problems.push(`${e.id}: ${s}`);
    const stages = stagesOf(e.id);
    if (!stages.some((s) => s.id === `${e.id}/nucleus`)) say('does not reach a nucleus');
    for (const s of stages) {
      const p = registry.get(s.parent!);
      if (!p) return say(`${s.id} has no parent`);
      const ratio = width(p) / width(s);
      if (ratio < 1.8 || ratio > 150) say(`${s.id} is ${ratio.toFixed(2)} times smaller than ${p.id}`);
      const doors = p.parts.filter((q) => q.enter === s.id);
      if (doors.length !== 1) say(`${s.id} has ${doors.length} doors`);
      else if (!doors[0].boxes.some(([x, y, z, sx, sy, sz]) => ([[s.anchor[0], x, sx], [s.anchor[1], y, sy], [s.anchor[2], z, sz]] as const).every(([a, c, d]) => Math.abs(a - c) <= d / 2 + p.size * 0.01))) say(`${s.id} opens outside its door`);
      if (new Set(s.parts.map((q) => q.id)).size !== s.parts.length) say(`${s.id} repeats a part id`);
      for (const q of s.parts) for (const b of q.boxes) if (!(Math.min(b[3], b[4], b[5]) > 0) || !b.every(Number.isFinite)) say(`${s.id} part ${q.id} has a bad box ${b}`);
      if (/undefined|NaN|null/.test(JSON.stringify([s.title, s.story, s.facts, s.parts.map((q) => [q.name, q.note, q.facts ?? 0])]))) say(`${s.id} has a hole in its text`);
    }
  }
  expect(problems.slice(0, 25), `${problems.length} problems`).toEqual([]);
});

it('gives stages that share a model the same framing', () => {
  const seen = new Map<string, string>();
  for (const e of CATALOGUE)
    for (const s of stagesOf(e.id)) {
      if (!s.model) continue;
      const shape = JSON.stringify([s.size, s.unit, s.focus, s.parts.map((p) => [p.id, p.boxes])]);
      expect(seen.get(s.model) ?? shape, s.id).toBe(shape);
      seen.set(s.model, shape);
    }
});

describe.each(showcase())('%s', (id) => {
  it('always has something on screen on the way down', () => {
    const path = pathThrough(registry, `${id}/package`);
    for (let w = path[0].width; w > path[path.length - 1].width; w *= 0.995) expect(Math.max(...path.map((_, i) => visibility(path, i, w)))).toBeGreaterThan(0.45);
  });
});

it('builds every kind of scene and runs it', () => {
  const done = new Set<string>();
  for (const id of showcase())
    for (const s of stagesOf(id)) {
      const key = s.model ?? s.id;
      if (done.has(key)) continue;
      done.add(key);
      const kit = new Kit();
      expect(() => {
        const run = rush(steps(s, kit));
        for (const time of [0, 0.1, 5]) run?.update?.(0.1, time);
        for (const c of run?.controls ?? []) {
          if (c.kind === 'range') [c.min, c.max].forEach((v) => c.set(v));
          if (c.kind === 'choice') c.options.forEach((_, v) => c.set(v));
        }
        run?.update?.(0.1, 5.1);
      }, s.id).not.toThrow();
      kit.dispose();
    }
}, 120_000);

it('opens every chip in the list, and records are sound', () => {
  expect(ALL.length).toBeGreaterThan(1300);
  expect(new Set(ALL.map((e) => e.id)).size).toBe(ALL.length);
  for (const e of ALL) {
    expect(registry.has(doorOf(e)), e.id).toBe(true);
    expect(e.year, e.id).toBeGreaterThan(1950);
    expect(shapeOf(e).w * shapeOf(e).d, e.id).toBeLessThan(e.kind === 'sensor' ? 2300 : 860);
  }
  expect(entry('intel-8086')?.tr).toBe(29000);
});
