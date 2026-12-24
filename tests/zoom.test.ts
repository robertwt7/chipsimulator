import { describe, expect, it } from 'vitest';
import { describeCurrent, relativeCurrent, VDD } from '../src/engine/fet';
import { hitBox, pickPart } from '../src/engine/pick';
import type { Part } from '../src/engine/types';
import { formatLength, niceLength } from '../src/engine/units';
import { carried, currentIndex, dragged, focusAt, leaned, pathThrough, shift, visibility } from '../src/engine/zoom';
import { registry, ROOT } from '../src/stages';
import { WAFER_CHIPS } from '../src/stages/wafer-scale';
import { CHIPS } from '../src/stages/chips';

const leaves = [...registry.values()].filter((s) => !s.mainChild).map((s) => s.id);

it('takes every chip down to a nucleus', () => {
  expect(leaves.filter((id) => id.endsWith('/nucleus')).length).toBe(CHIPS.length + WAFER_CHIPS.length + 1);
});
const sweep = (path: ReturnType<typeof pathThrough>, n = 4000) => {
  const a = Math.log10(path[0].width);
  const b = Math.log10(path[path.length - 1].width);
  return Array.from({ length: n + 1 }, (_, i) => 10 ** (a + ((b - a) * i) / n));
};

describe.each(leaves)('descent to %s', (leaf) => {
  const path = pathThrough(registry, leaf);

  it('lands exactly on each stage', () => {
    for (const s of path) {
      const f = focusAt(path, s.width);
      f.forEach((v, i) => expect(Math.abs(v - s.focus[i]) / s.width).toBeLessThan(1e-3));
    }
  });
  it('never jumps: focus moves less than 2% of the view per small step', () => {
    let prev = focusAt(path, path[0].width);
    for (const w of sweep(path)) {
      const f = focusAt(path, w);
      expect(Math.hypot(...f.map((v, i) => v - prev[i])) / w).toBeLessThan(0.02);
      prev = f;
    }
  });
  it('always has something on screen', () => {
    for (const w of sweep(path)) expect(Math.max(...path.map((_, i) => visibility(path, i, w)))).toBeGreaterThan(0.45);
  });
  it('clears a stage out of the way once its child is framed', () => {
    path.forEach((s, i) => {
      expect(visibility(path, i, s.width)).toBeCloseTo(1, 5);
      expect(currentIndex(path, s.width)).toBe(i);
      if (i && !path[i - 1].def.linger) expect(visibility(path, i - 1, s.width)).toBe(0);
    });
  });
});

it('keeps every stage exact, however small', () => {
  const path = pathThrough(registry, leaves.find((id) => id.endsWith('/nucleus'))!);
  path.slice(1).forEach((s, i) => s.origin.forEach((v, k) => expect(Math.abs(v - path[i].origin[k] - s.def.anchor[k] * path[i].def.unit) / s.width).toBeLessThan(1e-3)));
});
it('carries a position from one path to another', () => {
  const [a, b] = leaves.filter((id) => id.endsWith('/nucleus')).map((id) => pathThrough(registry, id));
  const by = shift(a, b);
  // Both paths start at the same table.
  a[0].origin.forEach((v, k) => expect(v + by[k]).toBeCloseTo(b[0].origin[k], 12));
});

it('formats lengths the way chip people say them', () => {
  expect(formatLength(0.215)).toBe('21.5 cm');
  expect(formatLength(48e-9)).toBe('48 nm');
  expect(formatLength(0.5431e-9)).toBe('0.543 nm');
  expect(formatLength(7e-15)).toBe('7 fm');
  expect(formatLength(3000e3, 2)).toBe('3,000 km');
  expect(formatLength(1e-3)).toBe('1 mm');
  expect(niceLength(0.7e-6)).toBeCloseTo(0.5e-6, 12);
});

it('models a transistor that switches but still leaks', () => {
  expect(relativeCurrent(VDD)).toBe(1);
  expect(relativeCurrent(0)).toBeGreaterThan(0);
  expect(relativeCurrent(0)).toBeLessThan(1e-3);
  expect(describeCurrent(0)).toMatch(/^Off/);
});

it('picks the nearest part, and the smaller of two that touch', () => {
  const part = (id: string, boxes: Part['boxes']): Part => ({ id, name: id, note: '', boxes });
  const parts = [part('far', [[0, 0, -5, 1, 1, 1]]), part('big', [[0, 0, 0, 4, 4, 1]]), part('small', [[0, 0, 0, 1, 1, 1]])];
  expect(hitBox([0, 0, 10], [0, 0, -1], [0, 0, 0, 2, 2, 2])).toBeCloseTo(9);
  expect(pickPart(parts, [0, 0, 10], [0, 0, -1], 0.01)?.id).toBe('small');
  expect(pickPart(parts, [1.5, 0, 10], [0, 0, -1], 0.01)?.id).toBe('big');
  expect(pickPart(parts, [9, 9, 10], [0, 0, -1], 0.01)).toBeNull();
});

it('finds the right one among crowded small parts', () => {
  const part = (id: string, boxes: Part['boxes']): Part => ({ id, name: id, note: '', boxes });
  const row = [0, 1, 2, 3, 4].map((i) => part(`chip${i}`, [[0, 0, i * 2, 1, 0.1, 1]]));
  // Looking down at a slant, with targets five times the size of the chips.
  const look = (x: number, z: number, parts = row) => pickPart(parts, [x, 10, z + 10], [0, -Math.SQRT1_2, -Math.SQRT1_2], 0.05, 5)?.id;
  row.forEach((p, i) => expect(look(0, i * 2)).toBe(p.id));
  // Just beside a chip still counts as that chip.
  expect(look(0.9, 4.1)).toBe('chip2');
  expect(look(9, 4)).toBeUndefined();
  // A thin wire on a big plate can still be caught.
  expect(look(0.8, 0, [part('plate', [[0, -0.5, 0, 40, 1, 40]]), part('wire', [[0, 0.05, 0, 0.1, 0.1, 30]])])).toBe('wire');
});

it('root is the only stage without a parent', () => {
  expect([...registry.values()].filter((s) => !s.parent).map((s) => s.id)).toEqual([ROOT]);
});

describe('moving around', () => {
  const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9));

  it('slides along a table, and along the screen when seen from the side', () => {
    near(dragged(1, 0, 0, 1), [-1, 0, 0]);
    near(dragged(0, 1, 0, Math.PI / 2), [0, 0, -1]);
    expect(dragged(3, 5, 0.7, 0.9)[1]).toBe(0);
    near(dragged(0, 1, 0, 0), [0, 1, 0]);
    near(dragged(1, 0, Math.PI / 2, 0.1), [0, 0, 1]);
  });

  it('keeps what was moved to the middle there on the way in', () => {
    const path = pathThrough(registry, 'm5');
    const i = path.findIndex((s) => s.def.id === 'bench');
    const [bench, door] = [path[i], path[i + 1]];
    // Move the chip to the middle of the view, then zoom in on it.
    let pan = door.focus.map((v, k) => v - bench.focus[k]);
    let from = bench.width;
    for (let k = 1; k <= 60; k++) {
      const to = bench.width * (door.width / bench.width) ** (k / 60);
      pan = pan.map((v) => v * carried(path, from, to));
      from = to;
      focusAt(path, to).forEach((v, a) => expect(Math.abs(v + pan[a] - door.focus[a]) / to).toBeLessThan(1e-6));
    }
  });

  it('keeps its distance when zooming out', () => expect(carried(pathThrough(registry, 'bench'), 0.1, 0.5)).toBe(1));

  it('changes target part of the way in without a jump, and ends in the middle both ways', () => {
    const [a, b] = ['ryzen-9950x', 'm5'].map((id) => pathThrough(registry, id));
    const i = b.findIndex((s) => s.def.id === 'bench');
    const [bench, door] = [b[i], b[i + 1]];
    const mid = bench.width * 0.3;
    const move = shift(a, b);
    const start = focusAt(a, mid).map((v, k) => v + move[k] - focusAt(b, mid)[k]);
    const lands = (to: number, focus: number[]) => {
      let [lean, from] = [start, mid];
      let still: number[] | undefined;
      for (let k = 1; k <= 40; k++) {
        const w = mid * (to / mid) ** (k / 40);
        lean = lean.map((v) => v * leaned(b, from, w));
        const at = focusAt(b, w).map((v, n) => v + lean[n]);
        // The point that does not move on the screen is the same one all the way.
        const before = focusAt(b, mid).map((v, n) => v + start[n]);
        const fixed = at.map((v, n) => (v * mid - before[n] * w) / (mid - w));
        if (still) fixed.forEach((v, n) => expect(Math.abs(v - still![n]) / bench.width).toBeLessThan(1e-6));
        still ??= fixed;
        from = w;
      }
      focusAt(b, to).forEach((v, n) => expect(v + lean[n]).toBeCloseTo(focus[n], 9));
    };
    lands(door.width, door.focus);
    lands(bench.width, bench.focus);
  });
});
