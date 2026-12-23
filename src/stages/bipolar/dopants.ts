import type { StageDef, Vec3 } from '../../engine/types';
import type { Slot } from '../nodes';
import { ElementPicker } from '../element-picker';
import { Atoms } from '../matter';
import { A } from '../shared';

const D = A / Math.SQRT2;
const DEEP = D * 2;
const [X, Y] = [18, 12];
/** A unit cell a little below the edge, in the base. */
export const CELL_AT: Vec3 = [0, -A * 5.5, 0];
/** On a site of the crystal, at the front face. */
const BORON: Vec3 = [-D * 21, -A * 13, DEEP / 2 - D / 2];

/** Silicon with one atom in 500 swapped, against silicon with hardly any. */
export const makeDopants = (slot: Slot): StageDef => ({
  id: `${slot.chip}/dopants`,
  parent: slot.parent,
  title: 'One atom in 500',
  short: 'Every atom',
  unit: 1e-9,
  size: 52,
  model: 'npn-dopants',
  anchor: slot.anchor,
  yaw: 0.2,
  pitch: 0.12,
  backdrop: ['#1d3a78', '#050a1e'],
  mainChild: `${slot.chip}/lattice`,
  story:
    'Emitter above, base below, and it is all one unbroken crystal. The only difference is a few foreign atoms. Above, about one silicon atom in 500 has been swapped for phosphorus, which brings a spare electron. Below there is boron, which is one short, but so little of it that a real slice this size would usually hold none. We put one in. The edge is drawn sharper than it is.',
  facts: [['Slice', 'about 0.8 nm thick'], ['Phosphorus in the emitter', 'about 1 atom in 500'], ['Boron in the base', 'about 1 atom in 100,000']],
  parts: [
    { id: 'crystal', name: 'Silicon crystal', enter: `${slot.chip}/lattice`, boxes: [[0, CELL_AT[1] - 1.2, 0, 9, 4.6, DEEP]], note: 'The rows run straight through from emitter to base. Go in to see how the atoms join.' },
    { id: 'emitter', name: 'Emitter', boxes: [[0, Y / 2, 0, X * 2, Y, DEEP]], note: 'Each phosphorus atom gives up one electron, which wanders off through the crystal. So many are free here that the silicon conducts almost like a metal.' },
    { id: 'boron', name: 'One boron atom', boxes: [[...BORON, 0.9, 0.9, 0.9]], note: 'One electron short, so it borrows one from its neighbours. The gap that leaves moves about as if it were a positive charge. It is called a hole.' },
  ],
  *build(kit) {
    const atoms = new Atoms(kit.rand);
    atoms.fill('emitter', -X, X, 0, Y, -DEEP / 2, DEEP / 2);
    atoms.fill('base', -X, X, -Y, 0, -DEEP / 2, DEEP / 2);
    yield* atoms.settle();
    const pick = new ElementPicker([atoms]);
    yield* atoms.addTo(kit, { jitter: 0.012, weights: pick.weights });
    kit.balls([{ p: [BORON[0], BORON[1], DEEP / 2 + 0.05], r: 0.24, c: '#ff5a4a' }], { detail: 4, rough: 0.3 });
    // Electrons on their way across, spread as far apart as the drawing allows.
    kit.packets(Array.from({ length: 36 }, () => {
      const x = (kit.rand() * 2 - 1) * (X - 1);
      return { a: [x, Y, DEEP / 2 + 0.3] as Vec3, b: [x + (kit.rand() - 0.5) * 5, -Y, DEEP / 2 + 0.3] as Vec3, n: 1 };
    }), { size: 0.42, speed: 5, color: '#7df6ff' });
    return { controls: [pick.control], update: (dt) => pick.update(dt) };
  },
});
