import { tsl as t } from '../engine/kit';
import type { StageDef, ToggleControl, Vec3 } from '../engine/types';
import { A, BONDS, orient, siliconSites, type Lie } from './shared';
import type { Slot } from './nodes';

const H = A / 2;
const Q = A / 4;

/** The atom the last stage zooms into. */
export const atomSite = (lie: Lie): Vec3 => orient([-Q, -Q, -Q], lie);

export const makeLattice = (slot: Slot): StageDef => {
  const lie: Lie = slot.node.kind === 'finfet' ? 'fin' : 'sheet';
  const o = (p: Vec3) => orient(p, lie);
  const SITE = o([Q, Q, -Q]);
  const cube: Vec3 = lie === 'fin' ? [A * Math.SQRT2, A * Math.SQRT2, A] : [A * Math.SQRT2, A, A * Math.SQRT2];
  // The front bottom edge of the cube, as it lies here.
  const out = (H + 0.05) * (lie === 'fin' ? -1 : 1);
  const EDGE: [Vec3, Vec3] = [o([-H, -H - 0.05, out]), o([H, -H - 0.05, out])];
  const mid = EDGE[0].map((v, i) => (v + EDGE[1][i]) / 2) as Vec3;
  return {
  id: `${slot.chip}/lattice`,
  parent: slot.parent,
  title: 'The pattern silicon repeats',
  short: 'Crystal',
  unit: 1e-9,
  size: 1.55,
  model: `lattice:${lie}`,
  anchor: slot.anchor,
  yaw: lie === 'fin' ? 0.38 : 1.12,
  pitch: 0.3,
  backdrop: ['#14557e', '#04101c'],
  mainChild: `${slot.chip}/atom`,
  story:
    'Every silicon atom holds hands with four others, and this cube repeats millions of times across a chip without a mistake. Pure silicon barely conducts. Swap one atom for phosphorus, which has one more electron, and that spare electron is free to move. That swap, called doping, is what makes silicon useful.',
  facts: [['Cube edge', '0.543 nm'], ['Bond length', '0.235 nm'], [`Cubes across ${slot.node.nm} nm`, `about ${(+(slot.node.nm / A).toPrecision(2)).toLocaleString('en-US')}`]],
  parts: [
    { id: 'atom', name: 'Silicon atom', enter: `${slot.chip}/atom`, boxes: [[...atomSite(lie), 0.13, 0.13, 0.13]], note: 'A transistor cannot be made from less than whole atoms. Go in to see what is inside one.' },
    { id: 'dopant', name: 'Swap this atom', toggles: 'dope', boxes: [[...SITE, 0.14, 0.14, 0.14]], note: 'Click to replace it with phosphorus. In the most heavily doped parts of a chip, a few atoms in every hundred are swapped.' },
    { id: 'cube', name: 'Unit cell', label: false, boxes: [[0, 0, 0, ...cube]], note: 'The smallest cube that rebuilds the whole crystal when you stack copies of it. It holds eight atoms once shared corners and faces are counted.' },
    { id: 'edge', name: '0.543 nm', boxes: [[...mid, 0.06, 0.04, 0.06]], note: 'The lattice constant of silicon, one of the most precisely measured lengths there is.' },
  ],
  build(kit) {
    const inCube = (p: Vec3) => p.every((v) => Math.abs(v) <= H + 1e-6);
    const sites = siliconSites(A * 2.02, A * 2.02, A * 2.02);
    const isDopant = (p: Vec3) => Math.hypot(p[0] - Q, p[1] - Q, p[2] + Q) < 1e-4;
    kit.balls(sites.filter((s) => inCube(s.p) && !isDopant(s.p)).map((s) => ({ p: o(s.p), r: 0.056, c: s.b ? '#5f98ff' : '#a9cbff' })), { detail: 5, metal: 0.3, rough: 0.25, jitter: 0.003 });
    kit.balls(sites.filter((s) => !inCube(s.p)).map((s) => ({ p: o(s.p), r: 0.032, c: '#37649a' })), { detail: 3, metal: 0.2, jitter: 0.003 });

    const bonds = [];
    for (const s of sites)
      if (!s.b)
        for (const d of BONDS) {
          const e: Vec3 = [s.p[0] + d[0] * Q, s.p[1] + d[1] * Q, s.p[2] + d[2] * Q];
          if (e.every((v) => Math.abs(v) <= A * 1.01 + 1e-6)) bonds.push({ a: o(s.p), b: o(e), r: inCube(s.p) && inCube(e) ? 0.013 : 0.006, c: inCube(s.p) && inCube(e) ? '#dfeaff' : '#3d6796' });
        }
    kit.rods(bonds, { metal: 0.4, rough: 0.3 });

    const edges: { a: Vec3; b: Vec3; r: number }[] = [];
    for (const u of [-H, H])
      for (const v of [-H, H]) edges.push({ a: [-H, u, v], b: [H, u, v], r: 0.0025 }, { a: [u, -H, v], b: [u, H, v], r: 0.0025 }, { a: [u, v, -H], b: [u, v, H], r: 0.0025 });
    kit.rods(edges.map((e) => ({ ...e, a: o(e.a), b: o(e.b) })), { color: '#ffd24a', glow: t.color('#ffd24a').mul(0.5) });
    kit.dimension(...EDGE, 0.004);

    const site = SITE;
    const doped = t.uniform(0);
    kit.balls([{ p: site, r: 0.06, c: '#ffffff' }], { detail: 6, shade: () => t.mix(t.color('#5f98ff'), t.color('#ff8a2a'), doped), glow: t.color('#ff7a1a').mul(doped).mul(0.8) });
    // The spare electron wanders widely; its real orbit spans several unit cells.
    const free = kit.balls([{ p: [0, 0, 0], r: 0.022, c: '#7df6ff' }], { detail: 4, glow: t.color('#5ef2ff').mul(3), shadow: false });

    const dope: ToggleControl = {
      id: 'dope', kind: 'toggle', label: 'Swap in phosphorus', value: false,
      set: (v) => (dope.value = v),
      readout: () => (dope.value ? 'Four electrons bond with the neighbours. The fifth roams free and can carry current.' : 'All four outer electrons are locked in bonds. Nothing is free to move.'),
    };
    let grow = 0;
    return {
      controls: [dope],
      update(dt, time) {
        grow += ((dope.value ? 1 : 0) - grow) * Math.min(1, dt * 5);
        doped.value = grow;
        const s = Math.max(grow, 1e-4);
        free.scale.setScalar(s);
        free.position.set(site[0] + Math.sin(time * 2.1) * 0.34 * s, site[1] + Math.sin(time * 1.7 + 1) * 0.26 * s, site[2] + Math.cos(time * 1.4) * 0.36 * s);
      },
    };
  },
};
};
