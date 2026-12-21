import type { StageDef, Vec3 } from '../engine/types';
import { A, dna, siliconSites } from './shared';

const X = 6.6;
const T = 5;
const Z = 1.95;
const IL = 0.8;
const HK = 1.7;

export const channel: StageDef = {
  id: 'channel',
  parent: 'nanosheet',
  title: 'This is what 2 nm looks like',
  short: '2 nm, true size',
  unit: 1e-9,
  size: 15,
  anchor: [0, 28, 12],
  yaw: 0.42,
  pitch: 0.2,
  backdrop: ['#1c3f96', '#050c26'],
  mainChild: 'lattice',
  story:
    'A slice through one silicon sheet. Every ball is an atom. The yellow bar is exactly 2 nm: about 15 layers of silicon, or the width of the DNA strand beside it. At this size materials are counted, not measured. One atom out of place changes how a transistor behaves.',
  facts: [['2 nm in silicon', 'about 15 atomic layers'], ['Sheet shown', '5 nm thick'], ['Atoms under one gate, per sheet', 'about 100,000']],
  parts: [
    { id: 'bar', name: 'Exactly 2 nm', boxes: [[-X / 2 - 0.7, 0, Z / 2, 0.55, 2, 0.3]], note: 'The number on the box. Nothing in the transistor has this length by design, but it is a fair picture of the scale engineers now control.' },
    { id: 'si', name: 'Silicon crystal', enter: 'lattice', boxes: [[0, 0, 0, X, T, Z]], note: 'One unbroken crystal, the same pattern repeated in every direction. Electrons slip through it because it is so regular.', facts: [['Atoms per nm³', '50']] },
    { id: 'il', name: 'Glass, 0.8 nm', boxes: [[0, T / 2 + IL / 2, 0, X, IL, Z]], note: 'A few atoms of silicon dioxide. It smooths the join between crystal and insulator. Unlike the crystal, it has no order.' },
    { id: 'hk', name: 'Hafnium oxide', boxes: [[0, T / 2 + IL + HK / 2, 0, X, HK, Z]], note: 'Passes the gate’s electric field as if it were much thinner than it is. A glass layer this effective would be so thin that electrons would tunnel straight through.' },
    { id: 'tin', name: 'Gate metal', boxes: [[0, T / 2 + IL + HK + 0.55, 0, X, 1.1, Z]], note: 'Titanium nitride. Small changes in this layer set the voltage at which the transistor turns on.' },
    { id: 'dna', name: 'DNA strand', companion: true, boxes: [[5.1, 0, 0, 2.1, 10, 2.1]], note: 'Also 2 nm wide. We now build at the scale living things do.' },
  ],
  build(kit) {
    type Ball = { p: Vec3; r: number; c: string };
    kit.balls(siliconSites(X, T, Z).map(({ p, b }) => ({ p, r: 0.105, c: b ? '#6fa2ff' : '#8fb8ff' })), { detail: 2, metal: 0.25, jitter: 0.008 });

    // Amorphous layers: random packing with a minimum gap (dart throwing).
    const pack = (y0: number, h: number, count: number, gap: number, pick: () => { r: number; c: string }): Ball[] => {
      const out: Ball[] = [];
      for (let tries = 0; out.length < count && tries < count * 25; tries++) {
        const p: Vec3 = [(kit.rand() - 0.5) * X, y0 + kit.rand() * h, (kit.rand() - 0.5) * Z];
        if (out.every((o) => (o.p[0] - p[0]) ** 2 + (o.p[1] - p[1]) ** 2 + (o.p[2] - p[2]) ** 2 > gap * gap)) out.push({ p, ...pick() });
      }
      return out;
    };
    const glass = () => (kit.rand() < 1 / 3 ? { r: 0.1, c: '#8fb8ff' } : { r: 0.085, c: '#ff6b5e' });
    const hafnia = () => (kit.rand() < 1 / 3 ? { r: 0.15, c: '#ffd05c' } : { r: 0.085, c: '#ff6b5e' });
    const amorphous: Ball[] = [];
    const metal: Ball[] = [];
    for (const s of [1, -1]) {
      const at = (d: number, h: number) => (s > 0 ? T / 2 + d : -T / 2 - d - h);
      amorphous.push(...pack(at(0.08, IL - 0.1), IL - 0.1, 480, 0.17, glass));
      amorphous.push(...pack(at(IL, HK), HK, 1200, 0.17, hafnia));
      const a = 0.212; // half the TiN lattice constant
      for (let i = 0; i * a < X; i++)
        for (let j = 0; j < 5; j++)
          for (let k = 0; k * a < Z; k++) metal.push({ p: [i * a - X / 2 + a / 2, at(IL + HK + 0.12, 4 * a) + j * a, k * a - Z / 2 + a / 2], r: (i + j + k) % 2 ? 0.1 : 0.07, c: (i + j + k) % 2 ? '#c9a5e8' : '#7566c0' });
    }
    kit.balls(amorphous, { detail: 2, jitter: 0.008 });
    kit.balls(metal, { detail: 2, metal: 0.7, jitter: 0.006 });
    kit.dimension([-X / 2 - 0.7, -1, Z / 2], [-X / 2 - 0.7, 1, Z / 2], 0.035);
    kit.companion(() => dna(kit, [5.1, 0, 0], 10, 'y'));
  },
};

/** Offset, in nm, that lands the next stage on a whole unit cell near the front. */
export const FRONT_CELL: Vec3 = [0, 0, A];
