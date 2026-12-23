import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, StageDef, Vec3 } from '../engine/types';
import { familiar } from './familiar';
import type { Node, Slot } from './nodes';
import { printShape } from './print';

/** Older rows are taller, so their view is wider. 1 is a modern process, 2.25 µm across. */
const scaleOf = (node: Node) => (node.flat ? (node.row * 6000) / 2250 : 1);
export const wiresSize = (node: Node) => 2250 * scaleOf(node);
/** Where the next stage sits: near the front corner, where the upper floors are cut away. */
export const wiresDoor = (node: Node): Vec3 => [500 * scaleOf(node), 0, 500 * scaleOf(node)];
/** A sample beside the stack shows how one floor is made. */
export const printDoor = (node: Node): Vec3 => {
  const { T } = printShape(node);
  return [130 * scaleOf(node), T * 1.45, 960 * scaleOf(node)];
};
const COPPER = ['#d8745c', '#dd7f56', '#e28a50', '#e6964c', '#e9a24c', '#ecae50', '#efba5a', '#f2c86a', '#f6d680'];
const ALUMINIUM = ['#aab4c2', '#b4bdca', '#bec6d1', '#c8cfd9', '#d2d8e0', '#dde2e8'];
const COUNT = ['No', 'One floor', 'Two floors', 'Three floors', 'Four floors', 'Five floors', 'Six floors', 'Seven floors', 'Eight floors', 'Nine floors', 'Ten floors'];
/** Pitch and thickness in nm. Rounded, representative values for a 2 nm-class stack; other processes scale the pitch. */
const LAYERS = [
  { pitch: 24, th: 24, via: 22, c: '#d8745c' },
  { pitch: 34, th: 30, via: 26, c: '#dd7f56' },
  { pitch: 26, th: 26, via: 24, c: '#e28a50' },
  { pitch: 32, th: 32, via: 30, c: '#e6964c' },
  { pitch: 44, th: 42, via: 40, c: '#e9a24c' },
  { pitch: 76, th: 70, via: 66, c: '#ecae50' },
  { pitch: 80, th: 74, via: 70, c: '#efba5a' },
  { pitch: 126, th: 112, via: 100, c: '#f2c86a' },
  { pitch: 160, th: 130, via: 0, c: '#f6d680' },
];

function stackFor(node: Node) {
  const K = scaleOf(node);
  const S = 800 * K;
  const { flat } = node;
  let y = flat ? flat.gateH * 2.1 : 62;
  if (flat) {
    const back = Math.min(300, 944 / Math.max(1, flat.stack.length - 1)) * K;
    return flat.stack.map(([pitch, th], k) => {
      const y0 = y;
      y += th * 1.9;
      return { pitch, th, via: th * 0.9, c: (flat.metal === 'copper' ? COPPER : ALUMINIUM)[k % 9] ?? '#dde2e8', y0, max: S - k * back, alongX: k % 2 === 0 };
    });
  }
  return LAYERS.map((l, k) => {
    // Coarser processes push the fine lower levels out; the upper ones were coarse already.
    const pitch = Math.max(l.pitch, (l.pitch / 24) * node.metal * (k < 5 ? 1 : 0.75));
    const y0 = y;
    y += l.th + l.via;
    // Each level is cut back further, so every one shows at the near corner.
    return { ...l, pitch, y0, max: S - k * 118, alongX: k % 2 === 0 };
  });
}

export const makeWires = (slot: Slot): StageDef => {
  const { node } = slot;
  const K = scaleOf(node);
  const S = 800 * K;
  const STACK = stackFor(node);
  const DEVICE = STACK[0].y0;
  const TOP = STACK.length - 1;
  const D = 500 * K;
  const thing = familiar((2250 * K) / 1e9, 1e-9, [720 * K, STACK[0].y0 + 36 * K, 130 * K]);
  const { flat } = node;
  const made = printShape(node);
  const sample = printDoor(node);
  const strip = (k: number): Box => {
    const l = STACK[k];
    return [(l.max - S) / 2, l.y0 + l.th / 2, (l.max - S) / 2, l.max + S, l.th, l.max + S];
  };
  const cell = node.row * 1000;
  return {
  id: `${slot.chip}/wires`,
  parent: slot.parent,
  title: `${COUNT[STACK.length]} of ${flat?.metal ?? 'copper'}`,
  short: 'Wiring',
  unit: 1e-9,
  size: wiresSize(node),
  model: `wires:${node.id}`,
  anchor: slot.anchor,
  focus: [0, flat ? (STACK[TOP].y0 + STACK[TOP].th) * 0.4 : 380, 0],
  yaw: 0.78,
  pitch: 0.5,
  backdrop: ['#6a2a5c', '#170718'],
  mainChild: `${slot.chip}/cell`,
  story:
    `The transistors are the thin layer at the very bottom. ${TOP ? 'Everything above is wiring, cut away in steps so you can see each floor. Lines alternate direction and join through vertical plugs. Low floors carry signals between neighbours; the thick upper ones carry power and long-distance traffic.' : 'Above it is a single layer of metal wires. They cannot cross each other, so signals that need to cross dive down and run through the silicon or the gate layer instead. Fitting everything together by hand was a puzzle that took months.'} The glass between the wires is left out${flat ? '' : ', and there are more floors above these'}.${flat?.metal === 'aluminium' ? ' These wires are aluminium. Chips changed to copper around the year 2000, because it conducts better.' : ''}`,
  facts: [['Tightest wire spacing', `about ${node.metal > 999 ? `${node.metal / 1000} µm` : `${node.metal} nm`}`], ...(flat ? [] : [['Wire length in a modern chip', 'tens of kilometres or more'], ['Colour here', 'false: this is smaller than light']] as [string, string][])],
  parts: [
    { id: 'devices', name: 'Transistor layer', enter: `${slot.chip}/cell`, boxes: [[D, DEVICE / 2, D, flat ? cell * 1.1 : 330, DEVICE, flat ? cell * 1.1 : 330]], note: `All the computing happens in this film, about ${flat ? (DEVICE > 999 ? `${(DEVICE / 1000).toFixed(1)} µm` : `${Math.round(DEVICE / 10) * 10} nm`) : '60 nm'} thick. Continue down to a single logic gate.` },
    ...(TOP ? [{ id: 'top', name: 'Upper metal', boxes: [strip(TOP)], note: 'Thick wires have low resistance, so they carry power and signals that cross the whole core.' }] : []),
    ...(TOP > 1 ? [{ id: 'mid', name: 'Middle metal', boxes: [strip(Math.round(TOP * 0.6))], note: 'Connects gates tens of micrometres apart.' }] : []),
    { id: 'low', name: 'First metal', boxes: [strip(0)], note: flat ? 'The finest wires on the chip. They join a transistor to its nearest neighbours.' : 'The finest wires on the chip, at the limit of what light can print. They are so thin that electrons scatter off the walls, which makes them a real speed limit.' },
    { id: 'making', name: 'Being printed', enter: `${slot.chip}/print`, boxes: [[sample[0], made.T * 1.7, sample[2] + made.back / 2, made.X * 2, made.T * 3.4, -made.back]], note: 'A small piece of one floor, taken aside to show how it is made. Go in to watch.' },
    thing.part,
  ],
  build(kit) {
    const metal: BoxItem[] = [];
    const vias: BoxItem[] = [];
    STACK.forEach((l, k) => {
      const w = l.pitch * 0.52;
      const cy = l.y0 + l.th / 2;
      for (let q = -S + l.pitch / 2; q < l.max; q += l.pitch) {
        for (let u = -S; u < l.max; ) {
          const len = Math.min(l.pitch * (5 + kit.rand() * 34), l.max - u);
          if (len > l.pitch && kit.rand() > 0.1) {
            const c = u + len / 2;
            metal.push({ p: l.alongX ? [c, cy, q] : [q, cy, c], s: l.alongX ? [len - l.pitch * 0.5, l.th, w] : [w, l.th, len - l.pitch * 0.5], c: l.c });
          }
          u += len;
        }
      }
      const up = STACK[k + 1];
      if (!up) return;
      const n = Math.min(520, Math.round(((up.max + S) / up.pitch) ** 2 * 0.5));
      for (let i = 0; i < n; i++) {
        // Snap to where a wire on this level crosses one above.
        const a = -S + l.pitch * (Math.floor((kit.rand() * (up.max + S)) / l.pitch) + 0.5);
        const b = -S + up.pitch * (Math.floor((kit.rand() * (up.max + S)) / up.pitch) + 0.5);
        const p: Vec3 = l.alongX ? [b, l.y0 + l.th + l.via / 2, a] : [a, l.y0 + l.th + l.via / 2, b];
        vias.push({ p, s: [w, l.via, w], c: '#fff0d0' });
      }
    });
    const dim = t.attribute('aDim', 'vec3');
    const seed = t.attribute('aSeed', 'float');
    const p = t.positionLocal;
    const along = t.mix(p.z, p.x, t.step(dim.z, dim.x));
    const dir = t.step(0.5, seed).mul(2).sub(1);
    const f = t.fract(along.mul(dir).div(900 * K).sub(kit.time.mul(seed.mul(0.3).add(0.25))).add(seed.mul(17)));
    const pulse = t.smoothstep(0.9, 1, f).mul(t.step(0.45, t.fract(seed.mul(7.7))));
    kit.boxes(metal, { metal: 0.95, rough: 0.27, edge: 0.18, glow: t.color('#ffce6b').mul(pulse).mul(3) });
    kit.boxes(vias, { metal: 0.9, rough: 0.3, edge: 0 });

    kit.boxes([{ p: [0, -20 * K, 0], s: [S * 2, 40 * K, S * 2] }], { color: '#4d4a78', metal: 0.4, rough: 0.5 });
    const gates: BoxItem[] = [];
    for (let x = -S + node.gatePitch / 2; x < S; x += node.gatePitch)
      for (let z = -S + cell / 2; z < S - cell / 3; z += cell) {
        // Leave room for the gate drawn in full by the next stage.
        if (Math.abs(x - D) < (flat ? node.gatePitch * 1.6 : 80) && Math.abs(z - D) < (flat ? cell * 0.55 : 90)) continue;
        gates.push({ p: [x, (flat?.gateH ?? 54) / 2, z], s: [node.gateLength, flat?.gateH ?? 54, cell * 0.92], c: '#7a62d8' });
      }
    kit.boxes(gates, { metal: 0.5, rough: 0.4, edge: 0.25 });

    // The sample: one floor on a piece of wafer, with the wires of the floor below crossing under it.
    const [sx, sy, sz] = sample;
    const mz = sz + made.back / 2;
    const flap = made.X * 3.4;
    kit.boxes([{ p: [sx, -20 * K, mz], s: [flap, 40 * K, flap] }], { color: '#4d4a78', metal: 0.4, rough: 0.5 });
    kit.boxes([{ p: [sx, sy / 2, mz], s: [made.X * 2, sy, -made.back], c: STACK[0].c }, { p: [sx, sy + made.V / 2, mz], s: [made.X * 2, made.V, -made.back], c: '#a9cfe2' }], { metal: 0.3, rough: 0.4, edge: 0.3 });
    kit.boxes([-1, 0, 1].map((i) => ({ p: [sx + i * made.P, sy + made.V + made.T / 2, mz] as Vec3, s: [made.w, made.T, -made.back] as Vec3, c: STACK[0].c })), { metal: 0.95, rough: 0.27, edge: 0.18, glow: t.color(STACK[0].c).mul(0.15) });

    thing.draw(kit);
  },
};
};
