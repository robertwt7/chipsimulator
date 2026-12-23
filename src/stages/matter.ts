import { LITE } from '../engine/device';
import { nearestFirst, type Kit } from '../engine/kit';
import { ELEMENTS, type Sym } from './elements';
import { A } from './shared';

const PLACE = Object.fromEntries(Object.keys(ELEMENTS).map((s, i) => [s, i])) as Record<Sym, number>;

/** Atomic structure of each material: a crystal with a repeating cell, or a disordered mix. */
type Recipe =
  | { cell: [number, number, number]; sites: [number, number, number, Sym][]; tint?: string; swap?: [Sym, number] }
  | { gap: number; mix: [Sym, number][]; tint?: string };

const D = A / Math.SQRT2;
/** Silicon as chips use it: x runs along the crystal's <110> direction, y along <001>. */
const diamond = { cell: [D, A, D] as [number, number, number], sites: [[0, 0, 0, 'Si'], [0.5, 0.25, 0, 'Si'], [0.5, 0.5, 0.5, 'Si'], [0, 0.75, 0.5, 'Si']] as [number, number, number, Sym][] };
const rocksalt = (a: number, m: Sym, x: Sym): Recipe => ({
  cell: [a, a, a],
  sites: [[0, 0, 0, m], [0.5, 0.5, 0, m], [0.5, 0, 0.5, m], [0, 0.5, 0.5, m], [0.5, 0, 0, x], [0, 0.5, 0, x], [0, 0, 0.5, x], [0.5, 0.5, 0.5, x]],
});

/** Disordered layers: `gap` is the mean spacing that gives the material's real number of atoms per nm³. */
export const MATTER = {
  si: diamond,
  /** Source and drain of an n-type transistor. About 1 atom in 20 is phosphorus. */
  siP: { ...diamond, tint: '#7fd8c4', swap: ['P', 0.05] },
  /** Source and drain of a p-type transistor: silicon-germanium with boron. */
  siGeB: { ...diamond, tint: '#7fd8c4', swap: ['Ge', 0.5] },
  /** Doped by firing ions at the wafer: far fewer than crystal grown with them inside. */
  siN: { ...diamond, tint: '#7fd8c4', swap: ['As', 0.01] },
  siB: { ...diamond, tint: '#e0b184', swap: ['B', 0.01] },
  /** Gate silicon. Each grain is the same crystal, turned its own way. */
  poly: { ...diamond, tint: '#e08a78', swap: ['P', 0.01] },
  /** The two sides of a bipolar transistor's junction. The base holds too little boron to show up here. */
  emitter: { ...diamond, tint: '#7fd8c4', swap: ['P', 0.002] },
  base: { ...diamond, tint: '#e6b48a' },
  sio2: { gap: 0.247, mix: [['Si', 1], ['O', 2]] },
  hfo2: { gap: 0.229, mix: [['Hf', 1], ['O', 2]] },
  /** Low-k spacer, SiOCN. */
  spacer: { gap: 0.235, mix: [['Si', 3], ['O', 3], ['C', 1], ['N', 2]], tint: '#6fd6ba' },
  sin: { gap: 0.222, mix: [['Si', 3], ['N', 4]] },
  tin: rocksalt(0.424, 'Ti', 'N'),
  nisi: { gap: 0.23, mix: [['Ni', 1], ['Si', 1]], tint: '#d9b98a' },
  cosi2: { gap: 0.234, mix: [['Co', 1], ['Si', 2]], tint: '#d9b98a' },
  tisi2: { gap: 0.248, mix: [['Ti', 1], ['Si', 2]], tint: '#d9b98a' },
  w: { cell: [0.3165, 0.3165, 0.3165], sites: [[0, 0, 0, 'W'], [0.5, 0.5, 0.5, 'W']] },
  /** Mirrors for extreme ultraviolet light. Each layer lies with its closest-packed rows flat. */
  mo: { cell: [0.4451, 0.4451, 0.3147], sites: [[0, 0, 0, 'Mo'], [0.5, 0.5, 0, 'Mo'], [0.5, 0, 0.5, 'Mo'], [0, 0.5, 0.5, 'Mo']] },
  ru: { cell: [0.2706, 0.4282, 0.4687], sites: [[0, 0, 0, 'Ru'], [0.5, 0, 0.5, 'Ru'], [0.5, 0.5, 0.1667, 'Ru'], [0, 0.5, 0.6667, 'Ru']] },
  mosi2: { gap: 0.238, mix: [['Mo', 1], ['Si', 2]] },
  glassySi: { gap: 0.272, mix: [['Si', 1]] },
  cu: { cell: [0.3615, 0.3615, 0.3615], sites: [[0, 0, 0, 'Cu'], [0.5, 0.5, 0, 'Cu'], [0.5, 0, 0.5, 'Cu'], [0, 0.5, 0.5, 'Cu']] },
} satisfies Record<string, Recipe>;
export type Matter = keyof typeof MATTER;

/** Atoms placed between two frames at the least. */
const SOME = 4096;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * Fills boxes with the atoms of real materials, then hands them to the kit in one draw.
 * There can be hundreds of thousands, so `fill` and `grain` only take note, and `settle` does the work in steps.
 */
export class Atoms {
  count = 0;
  readonly tally: Partial<Record<Sym, number>> = {};
  private at = new Float32Array(1 << 16);
  private tint = new Uint8Array(1 << 16);

  private todo: (() => Generator<void>)[] = [];

  constructor(private rand: () => number) {}

  /** Places every atom asked for so far. Counts are right only after this. */
  *settle(): Generator<void> {
    for (const job of this.todo.splice(0)) yield* job();
  }

  /** The element's place in the table rides along in the whole part of the radius. */
  private put(x: number, y: number, z: number, s: Sym, c: number[]) {
    const i = this.count++ * 4;
    if (i + 4 > this.at.length) {
      const at = new Float32Array(this.at.length * 2);
      at.set(this.at);
      this.at = at;
      const tint = new Uint8Array(this.tint.length * 2);
      tint.set(this.tint);
      this.tint = tint;
    }
    this.at[i] = x;
    this.at[i + 1] = y;
    this.at[i + 2] = z;
    this.at[i + 3] = PLACE[s] + ELEMENTS[s].r;
    this.tint[i] = c[0];
    this.tint[i + 1] = c[1];
    this.tint[i + 2] = c[2];
    this.tint[i + 3] = this.rand() * 255;
  }

  /** Crystals share one origin, so neighbouring boxes of the same material join without a seam. */
  fill(...where: [kind: Matter, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number]): this {
    this.todo.push(() => this.pour(...where));
    return this;
  }
  private *pour(kind: Matter, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Generator<void> {
    let rest = this.count;
    const due = () => this.count - rest > SOME && ((rest = this.count), true);
    const m: Recipe = MATTER[kind];
    const tone = (s: Sym) => {
      const own = rgb(ELEMENTS[s].color);
      return m.tint && s === 'Si' ? rgb(m.tint) : own;
    };
    const note = (s: Sym) => (this.tally[s] = (this.tally[s] ?? 0) + 1);
    if ('cell' in m) {
      const [a, b, c] = m.cell;
      const look = m.sites.map(([, , , s]) => ({ s, c: tone(s) }));
      const alt = m.swap && { s: m.swap[0], p: m.swap[1], c: tone(m.swap[0]) };
      for (let i = Math.floor(x0 / a) - 1; i * a < x1; i++)
        for (let j = Math.floor(y0 / b) - 1; j * b < y1; j++) {
          for (let k = Math.floor(z0 / c) - 1; k * c < z1; k++)
            m.sites.forEach(([u, v, w], q) => {
              const x = (i + u) * a;
              const y = (j + v) * b;
              const z = (k + w) * c;
              if (x < x0 || x >= x1 || y < y0 || y >= y1 || z < z0 || z >= z1) return;
              const l = alt && this.rand() < alt.p ? alt : look[q];
              note(l.s);
              this.put(x, y, z, l.s, l.c);
            });
          if (due()) yield;
        }
      return;
    }
    // A grid shaken until no order is left, which costs nothing compared with true random packing.
    const total = m.mix.reduce((t, [, n]) => t + n, 0);
    const look = m.mix.map(([s, n]) => ({ s, n: n / total, c: tone(s) }));
    const steps = [x1 - x0, y1 - y0, z1 - z0].map((d) => Math.max(1, Math.round(d / m.gap)));
    const [dx, dy, dz] = [(x1 - x0) / steps[0], (y1 - y0) / steps[1], (z1 - z0) / steps[2]];
    for (let i = 0; i < steps[0]; i++)
      for (let j = 0; j < steps[1]; j++) {
        for (let k = 0; k < steps[2]; k++) {
          let q = this.rand();
          const l = look.find((e) => (q -= e.n) < 0) ?? look[0];
          note(l.s);
          this.put(x0 + (i + 0.5 + (this.rand() - 0.5) * 0.7) * dx, y0 + (j + 0.5 + (this.rand() - 0.5) * 0.7) * dy, z0 + (k + 0.5 + (this.rand() - 0.5) * 0.7) * dz, l.s, l.c);
        }
        if (due()) yield;
      }
  }

  /** One crystal grain, turned by `angle` about the line of sight. */
  grain(...where: [kind: Matter, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, angle: number]): this {
    this.todo.push(() => this.turn(...where));
    return this;
  }
  private *turn(kind: Matter, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, angle: number): Generator<void> {
    const m = MATTER[kind] as Recipe & { cell: [number, number, number] };
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const reach = Math.hypot(x1 - x0, y1 - y0) / 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const { sites, swap } = m as unknown as typeof MATTER.poly;
    const [a, b, c] = m.cell;
    const look = (s: Sym) => ({ s, c: m.tint && s === 'Si' ? rgb(m.tint) : rgb(ELEMENTS[s].color) });
    const own = look('Si');
    const alt = look(swap[0] as Sym);
    for (let i = Math.floor(-reach / a); i * a < reach; i++)
      for (let j = Math.floor(-reach / b); j * b < reach; j++)
        for (const [u, v, w] of sites) {
          const p = (i + u) * a;
          const q = (j + v) * b;
          const x = cx + p * cos - q * sin;
          const y = cy + p * sin + q * cos;
          // A thin gap stands for the disorder where two grains meet.
          if (x < x0 + 0.08 || x >= x1 - 0.08 || y < y0 + 0.08 || y >= y1 - 0.08) continue;
          for (let k = Math.floor(z0 / c) - 1; k * c < z1; k++) {
            const z = (k + w) * c;
            if (z < z0 || z >= z1) continue;
            const l = this.rand() < (swap[1] as number) ? alt : own;
            this.tally[l.s] = (this.tally[l.s] ?? 0) + 1;
            this.put(x, y, z, l.s, l.c);
          }
        }
    yield;
  }

  *addTo(kit: Kit, o: Parameters<Kit['atoms']>[2] & { weights: unknown }): Generator<void, ReturnType<Kit['atoms']>> {
    yield* this.settle();
    let [at, tint]: [Float32Array, Uint8Array] = [this.at.slice(0, this.count * 4), this.tint.slice(0, this.count * 4)];
    if (LITE) [at, tint] = yield* nearestFirst(at, tint);
    return kit.atoms(at, tint, { ...o, sorted: true });
  }
}
