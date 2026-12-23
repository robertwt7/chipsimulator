import type { StageDef, Vec3 } from '../engine/types';
import type { Slot } from './nodes';
import { A, dna, finHeight, siliconSites, type Lie } from './shared';

const X = 6.6;
const Z = 1.95;
const IL = 0.8;
const HK = 1.7;

export const makeChannel = (slot: Slot): StageDef => {
  const { node } = slot;
  const T = node.body;
  const fin = node.kind === 'finfet';
  const layers = Math.round(node.nm / (A / 4));
  const body = fin ? 'fin' : 'sheet';
  return {
  id: `${slot.chip}/channel`,
  parent: slot.parent,
  title: `This is what ${node.nm} nm looks like`,
  short: `${node.nm} nm, true size`,
  unit: 1e-9,
  size: Math.max(15, T + 10.5),
  model: `channel:${node.id}`,
  anchor: slot.anchor,
  yaw: 0.42,
  pitch: 0.2,
  backdrop: ['#1c3f96', '#050c26'],
  mainChild: `${slot.chip}/lattice`,
  story:
    `${fin ? 'A slice through one silicon fin, laid on its side.' : 'A slice through one silicon sheet.'} Every ball is an atom. The yellow bar is exactly ${node.nm} nm, about ${layers} layers of silicon. The DNA strand beside it is 2 nm wide. At this size materials are counted, not measured, and one atom out of place can change how a transistor behaves.`,
  facts: [[`${node.nm} nm in silicon`, `about ${layers} atomic layers`], [fin ? 'Fin shown' : 'Sheet shown', `${T} nm thick`], [`Atoms under one gate, per ${body}`, `about ${(Math.round((node.gateLength * (fin ? finHeight(node) : 30) * T * 50) / 1e4) * 1e4).toLocaleString('en-US')}`]],
  parts: [
    { id: 'bar', name: `Exactly ${node.nm} nm`, boxes: [[-X / 2 - 0.7, 0, Z / 2, 0.55, node.nm, 0.3]], note: 'The number on the box. Nothing in the transistor has this length by design, but it is a fair picture of the scale engineers now control.' },
    { id: 'si', name: 'Silicon crystal', enter: `${slot.chip}/lattice`, boxes: [[0, 0, 0, X, T, Z]], note: 'One unbroken crystal, the same pattern repeated in every direction. Electrons slip through it because it is so regular.', facts: [['Atoms per nm³', '50']] },
    { id: 'il', name: 'Glass, 0.8 nm', boxes: [[0, T / 2 + IL / 2, 0, X, IL, Z]], note: 'A few atoms of silicon dioxide. It smooths the join between crystal and insulator. Unlike the crystal, it has no order.' },
    { id: 'hk', name: 'Hafnium oxide', boxes: [[0, T / 2 + IL + HK / 2, 0, X, HK, Z]], note: 'Passes the gate’s electric field as if it were much thinner than it is. A glass layer this effective would be so thin that electrons would tunnel straight through.' },
    { id: 'tin', name: 'Gate metal', boxes: [[0, T / 2 + IL + HK + 0.55, 0, X, 1.1, Z]], note: 'Titanium nitride. Small changes in this layer set the voltage at which the transistor turns on.' },
    { id: 'dna', name: 'DNA strand', companion: true, boxes: [[5.1, 0, 0, 2.1, 10, 2.1]], note: 'Exactly 2 nm wide. We now build at the scale living things do.' },
  ],
  *build(kit) {
    type Ball = { p: Vec3; r: number; c: string };
    // Flat sprites lit like spheres: thousands of real ones would cost two million triangles.
    const draw = (list: Ball[], jitter: number) => {
      const at = new Float32Array(list.length * 4);
      const tint = new Uint8Array(list.length * 4);
      list.forEach(({ p, r, c }, i) => {
        at.set([...p, r], i * 4);
        tint.set([1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)).concat(kit.rand() * 255), i * 4);
      });
      kit.atoms(at, tint, { jitter });
    };
    draw(siliconSites(X, T, Z, fin ? 'fin' : 'sheet').map(({ p, b }) => ({ p, r: 0.105, c: b ? '#6fa2ff' : '#8fb8ff' })), 0.008);
    yield;

    // Amorphous layers: random packing with a minimum gap (dart throwing).
    const pack = (y0: number, h: number, count: number, gap: number, pick: () => { r: number; c: string }): Ball[] => {
      const out: Ball[] = [];
      const cells = new Map<number, Vec3[]>();
      const key = (i: number, j: number, k: number) => ((i + 512) * 1024 + j + 512) * 1024 + k + 512;
      const cellOf = (v: number) => Math.floor(v / gap);
      for (let tries = 0; out.length < count && tries < count * 25; tries++) {
        const p: Vec3 = [(kit.rand() - 0.5) * X, y0 + kit.rand() * h, (kit.rand() - 0.5) * Z];
        const [i, j, k] = p.map(cellOf);
        let free = true;
        for (let n = 0; n < 27 && free; n++) {
          const near = cells.get(key(i + (n % 3) - 1, j + (Math.floor(n / 3) % 3) - 1, k + Math.floor(n / 9) - 1));
          free = !near?.some((q) => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2 <= gap * gap);
        }
        if (!free) continue;
        const own = key(i, j, k);
        cells.set(own, [...(cells.get(own) ?? []), p]);
        out.push({ p, ...pick() });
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
      yield;
      amorphous.push(...pack(at(IL, HK), HK, 1200, 0.17, hafnia));
      yield;
      const a = 0.212; // half the TiN lattice constant
      for (let i = 0; i * a < X; i++)
        for (let j = 0; j < 5; j++)
          for (let k = 0; k * a < Z; k++) metal.push({ p: [i * a - X / 2 + a / 2, at(IL + HK + 0.12, 4 * a) + j * a, k * a - Z / 2 + a / 2], r: (i + j + k) % 2 ? 0.1 : 0.07, c: (i + j + k) % 2 ? '#c9a5e8' : '#7566c0' });
    }
    yield;
    draw(amorphous, 0.008);
    yield;
    draw(metal, 0.006);
    kit.dimension([-X / 2 - 0.7, -node.nm / 2, Z / 2], [-X / 2 - 0.7, node.nm / 2, Z / 2], 0.035);
    kit.companion(() => dna(kit, [5.1, 0, 0], 10, 'y'));
  },
};
};

/** Offset, in nm, that lands the next stage on a whole unit cell near the front. */
export const frontCell = (lie: Lie): Vec3 => (lie === 'fin' ? [0, 0, A] : [0, 0, A / Math.SQRT2]);
