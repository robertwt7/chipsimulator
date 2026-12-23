import { expect, it } from 'vitest';
import { advance, over, PROGRAM, remark, start } from '../src/stages/program';

it('runs out of order and finishes in order', () => {
  const run = start();
  while (!over(run) && run.step < 60) {
    advance(run);
    expect(remark(run)).not.toMatch(/undefined/);
    // Nothing starts before what it depends on is done.
    PROGRAM.forEach((l, i) => run.worked.includes(i) && l.needs.forEach((n) => expect(run.worked.indexOf(n)).toBeLessThan(run.worked.indexOf(i))));
  }
  expect(run.retired).toEqual([0, 1, 2, 3, 4, 5]);
  expect(run.worked).not.toEqual(run.retired);
  expect(run.worked.indexOf(2)).toBeLessThan(run.worked.indexOf(0));
});
