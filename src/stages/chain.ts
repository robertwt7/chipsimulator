/** Four flip-flops in a row, each made of two latches. No drawing code, so tests run it alone. */
export const LINKS = 4;
export interface Chain {
  clock: 0 | 1;
  /** What each first latch and each second latch holds. */
  first: number[];
  second: number[];
}
export const makeChain = (): Chain => ({ clock: 0, first: new Array(LINKS).fill(0), second: new Array(LINKS).fill(0) });
/** What each flip-flop is being given: the outside value, or what the one before it holds. */
export const given = (c: Chain, input: number) => [input, ...c.second.slice(0, LINKS - 1)];
/** While the clock is low the first doors stand open. While it is high the second ones do. Never both. */
export function settle(c: Chain, input: number) {
  if (c.clock) c.second = [...c.first];
  else c.first = given(c, input);
}
export function flip(c: Chain, input: number) {
  // The first latches have been following their inputs right up to this moment.
  settle(c, input);
  c.clock = c.clock ? 0 : 1;
  settle(c, input);
}
