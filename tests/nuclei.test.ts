import { expect, it } from 'vitest';
import { ELEMENTS } from '../src/stages/elements';
import { NUCLEI, nucleusRadius } from '../src/stages/nuclei';

it('has a nucleus for every element drawn on the site', () => {
  expect(new Set(NUCLEI.map((n) => n.sym))).toEqual(new Set(Object.keys(ELEMENTS)));
});
it('lists them from lightest to heaviest, each with a possible make-up', () => {
  NUCLEI.forEach((n, i) => {
    expect(n.a).toBeGreaterThanOrEqual(n.z);
    expect(n.share).toBeGreaterThan(0);
    if (i) expect(n.z).toBeGreaterThanOrEqual(NUCLEI[i - 1].z);
  });
});
it('adds up to all of natural silicon', () => {
  expect(NUCLEI.filter((n) => n.sym === 'Si').reduce((s, n) => s + n.share, 0)).toBeCloseTo(1, 3);
});
it('makes silicon about 7 fm across', () => {
  expect(nucleusRadius(28) * 2).toBeCloseTo(7.3, 1);
});
