import { expect, it } from 'vitest';
import { flip, LINKS, makeChain, settle } from '../src/stages/chain';

it('moves every bit one place for each full tick', () => {
  const c = makeChain();
  const sent = [1, 0, 1, 1, 0, 0, 1];
  sent.forEach((bit, n) => {
    settle(c, bit);
    flip(c, bit); // up
    expect(c.second).toEqual(Array.from({ length: LINKS }, (_, i) => sent[n - i] ?? 0));
    flip(c, bit); // and down
    expect(c.second[0]).toBe(bit);
  });
});
it('ignores its input while the clock is high', () => {
  const c = makeChain();
  settle(c, 1);
  flip(c, 1);
  settle(c, 0);
  expect(c.first[0]).toBe(1);
  expect(c.second[0]).toBe(1);
});
