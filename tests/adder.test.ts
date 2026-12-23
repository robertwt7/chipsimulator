import { rush, steps } from '../src/engine/build';
import { expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import type { RangeControl, ToggleControl } from '../src/engine/types';
import { registry } from '../src/stages';

it('adds, and takes longer when the carry has further to go', () => {
  const kit = new Kit();
  const run = rush(steps(registry.get('m1/adder')!, kit));
  const [first, second, auto] = run.controls as [RangeControl, RangeControl, ToggleControl];
  auto.set(false);
  const settle = (a: number, b: number) => {
    first.set(a);
    second.set(b);
    let ticks = 0;
    do run.update!(0.17, ticks++);
    while ((ticks < 3 || second.readout!().endsWith('working')) && ticks < 100);
    return ticks;
  };
  for (const [a, b] of [[0, 0], [85, 42], [200, 100], [255, 255], [19, 23]]) {
    settle(a, b);
    for (let i = 0; i < 40; i++) run.update!(0.17, i);
    expect(second.readout!()).toBe(`${a} + ${b} = ${a + b}`);
  }
  const quick = (settle(0, 0), settle(1, 2));
  const slow = (settle(0, 0), settle(255, 1));
  expect(slow).toBeGreaterThan(quick);
  kit.dispose();
});
