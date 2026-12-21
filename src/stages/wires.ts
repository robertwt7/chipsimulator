import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, StageDef, Vec3 } from '../engine/types';
import type { Node, Slot } from './nodes';

const S = 800;
const DEVICE = 62;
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
  let y = DEVICE;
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
  const STACK = stackFor(node);
  const strip = (k: number): Box => {
    const l = STACK[k];
    return [(l.max - S) / 2, l.y0 + l.th / 2, (l.max - S) / 2, l.max + S, l.th, l.max + S];
  };
  const cell = node.row * 1000;
  return {
  id: `${slot.chip}/wires`,
  parent: slot.parent,
  title: 'Nine floors of copper',
  short: 'Wiring',
  unit: 1e-9,
  size: 2250,
  model: `wires:${node.id}`,
  anchor: slot.anchor,
  focus: [0, 380, 0],
  yaw: 0.78,
  pitch: 0.5,
  backdrop: ['#6a2a5c', '#170718'],
  mainChild: `${slot.chip}/cell`,
  story:
    'The transistors are the thin layer at the very bottom. Everything above is wiring, cut away in steps so you can see each floor. Lines alternate direction and join through vertical plugs. Low floors carry signals between neighbours; the thick upper ones carry power and long-distance traffic. The glass between the wires is left out, and real chips have more than a dozen floors.',
  facts: [['Tightest wire spacing', `about ${node.metal} nm`], ['Wire length in a modern chip', 'tens of kilometres or more'], ['Colour here', 'false: this is smaller than light']],
  parts: [
    { id: 'devices', name: 'Transistor layer', enter: `${slot.chip}/cell`, boxes: [[500, 30, 500, 330, 62, 330]], note: 'All the computing happens in this film, about 60 nm thick. Continue down to a single logic gate.' },
    { id: 'top', name: 'Upper metal', boxes: [strip(8)], note: 'Thick wires have low resistance, so they carry power and signals that cross the whole core.' },
    { id: 'mid', name: 'Middle metal', boxes: [strip(5)], note: 'Connects gates tens of micrometres apart.' },
    { id: 'low', name: 'First metal', boxes: [strip(0)], note: 'The finest wires on the chip, at the limit of what light can print. They are so thin that electrons scatter off the walls, which makes them a real speed limit.' },
    { id: 'virus', name: 'Coronavirus', companion: true, boxes: [[720, 160, 130, 124, 124, 124]], note: 'About 100 nm across. That is about the width of two transistors side by side.' },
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
    const f = t.fract(along.mul(dir).div(900).sub(kit.time.mul(seed.mul(0.3).add(0.25))).add(seed.mul(17)));
    const pulse = t.smoothstep(0.9, 1, f).mul(t.step(0.45, t.fract(seed.mul(7.7))));
    kit.boxes(metal, { metal: 0.95, rough: 0.27, edge: 0.18, glow: t.color('#ffce6b').mul(pulse).mul(3) });
    kit.boxes(vias, { metal: 0.9, rough: 0.3, edge: 0 });

    kit.boxes([{ p: [0, -20, 0], s: [S * 2, 40, S * 2] }], { color: '#4d4a78', metal: 0.4, rough: 0.5 });
    const gates: BoxItem[] = [];
    for (let x = -S + node.gatePitch / 2; x < S; x += node.gatePitch)
      for (let z = -S + cell / 2; z < S - cell / 3; z += cell) {
        // Leave room for the gate drawn in full by the next stage.
        if (Math.abs(x - 500) < 80 && Math.abs(z - 500) < 90) continue;
        gates.push({ p: [x, 27, z], s: [node.gateLength, 54, cell * 0.92], c: '#7a62d8' });
      }
    kit.boxes(gates, { metal: 0.5, rough: 0.4, edge: 0.25 });

    kit.companion(() => {
      const c: Vec3 = [720, 160, 130];
      const spikes = [];
      const tips = [];
      for (let i = 0; i < 60; i++) {
        const v = 1 - (2 * (i + 0.5)) / 60;
        const a = i * 2.39996;
        const r = Math.sqrt(1 - v * v);
        const d: Vec3 = [r * Math.cos(a), v, r * Math.sin(a)];
        const at = (k: number): Vec3 => [c[0] + d[0] * k, c[1] + d[1] * k, c[2] + d[2] * k];
        spikes.push({ a: at(42), b: at(58), r: 1.8, c: '#ff9a8a' });
        tips.push({ p: at(59), r: 5, c: '#ff6b5e' });
      }
      kit.balls([{ p: c, r: 44, c: '#8fa8a0' }], { detail: 8, rough: 0.8 });
      kit.rods(spikes);
      kit.balls(tips, { detail: 2 });
    });
  },
};
};
