import { expect, it } from 'vitest';
import { ElementPicker, ROLE, SYMS } from '../src/stages/element-picker';
import { rush } from '../src/engine/build';
import { Atoms, MATTER, type Matter } from '../src/stages/matter';

const rand = () => 0.42;
const settle = (p: ElementPicker) => { for (let i = 0; i < 100; i++) p.update(0.05); };

it('says what every element in a slice is for', () => {
  const drawn = (Object.keys(MATTER) as Matter[]).filter((m) => m !== 'cu').flatMap((k) => {
    const m = MATTER[k];
    return ['cell' in m ? m.sites.map((s) => s[3]) : m.mix.map(([s]) => s), 'swap' in m && m.swap ? [m.swap[0]] : []].flat();
  });
  for (const s of new Set(drawn)) expect(ROLE[s as keyof typeof ROLE], String(s)).toBeTruthy();
});
it('counts atoms, and dims all but the one picked', () => {
  const atoms = new Atoms(Math.random).fill('sio2', 0, 3, 0, 3, 0, 3);
  rush(atoms.settle());
  const pick = new ElementPicker([atoms]);
  expect(pick.control.options.map((o) => o.label)).toEqual(['All', 'Oxygen', 'Silicon']);
  pick.control.set(1);
  settle(pick);
  expect(pick.weights.array[SYMS.indexOf('O')]).toBeCloseTo(1, 3);
  expect(pick.weights.array[SYMS.indexOf('Si')]).toBeCloseTo(0, 3);
  expect(pick.control.readout!()).toMatch(/6\d%|7\d%/);
  pick.control.set(0);
  settle(pick);
  expect(Math.min(...pick.weights.array)).toBeCloseTo(1, 3);
});
it('says so when the cut on show has none', () => {
  const [a, b] = [new Atoms(rand).fill('hfo2', 0, 1, 0, 1, 0, 1), new Atoms(rand).fill('si', 0, 1, 0, 1, 0, 1)];
  [a, b].forEach((x) => rush(x.settle()));
  const pick = new ElementPicker([a, b], () => b);
  pick.control.set(pick.control.options.findIndex((o) => o.label === 'Hafnium' || o.label === 'Oxygen'));
  expect(pick.control.readout!()).toContain('none in this cut');
});
