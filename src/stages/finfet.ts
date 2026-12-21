import { describeCurrent, relativeCurrent, VDD } from '../engine/fet';
import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, RangeControl, StageDef, ToggleControl } from '../engine/types';
import type { Slot } from './nodes';
import { dna, FIN_H, finBoxes, NS } from './shared';

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BoxItem => ({
  p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  s: [x1 - x0, y1 - y0, z1 - z0],
});
const asBox = (b: BoxItem): Box => [...b.p, ...b.s];

export const makeFinfet = (slot: Slot): StageDef => {
  const { node } = slot;
  const L = node.gateLength / 2;
  const SP = L + NS.spacer;
  const END = node.gatePitch / 2 + 11;
  const zf = node.finPitch / 2;
  const half = node.body / 2;
  // Cut just behind the front fin's gate layers, so it stands clear of the metal.
  const CUT = zf - half - 2.6;
  const BACK = -zf - half - 12;
  const zEpi = zf + half + 6;
  const gate = box(-L, L, 3, 62, BACK, CUT);
  const outside = zf + half + 2.6;
  /** `open` lowers the near side, so the front fin shows above its own wrapping. */
  const shell = (z: number, inner: number, th: number, open: boolean): BoxItem[] => [
    box(-L, L, 3, FIN_H + inner + th, z - half - inner - th, z - half - inner),
    box(-L, L, 3, open ? 24 : FIN_H + inner + th, z + half + inner, z + half + inner + th),
    box(-L, L, FIN_H + inner, FIN_H + inner + th, z - half - inner, z + half + inner),
  ];
  const front = finBoxes(node, -SP, SP, 0)[1];
  return {
    id: `${slot.chip}/transistor`,
    parent: slot.parent,
    title: `One ${node.nm} nm transistor`,
    short: 'Transistor',
    unit: 1e-9,
    size: (118 * node.gatePitch) / 48,
    model: `transistor:${node.id}`,
    anchor: slot.anchor,
    focus: [0, 22, 0],
    yaw: 0.42,
    pitch: 0.4,
    backdrop: ['#2f2c86', '#080722'],
    mainChild: `${slot.chip}/channel`,
    story: `This kind is called a FinFET. The silicon stands up as thin fins, and the gate folds over each one to grip it on three sides. It powered nearly every leading chip from the mid-2010s until 2 nm. The weak spot is the foot of the fin, which the gate cannot reach, so the newest chips cut the fin into sheets and wrap them completely. Nothing here is ${node.nm} nm long: that is the name of a generation.`,
    facts: [['Gate length', `about ${node.gateLength} nm`], ['Fin', `about ${node.body} nm wide, 50 nm tall`], ['Fin to fin', `about ${node.finPitch} nm`], ['Pitch to the next gate', `about ${node.gatePitch} nm`]],
    parts: [
      { id: 'gate', name: 'Gate', toggles: 'pulse', boxes: [asBox(gate)], note: 'Metal draped over the fins. Its voltage decides whether electrons can pass. Click to make it switch by itself.' },
      { id: 'fin', name: 'Silicon fin', enter: `${slot.chip}/channel`, boxes: [front], note: 'The channel. Making it thin and tall lets the gate control it from both sides and the top.', facts: [['Width', `about ${node.body} nm`], ['Silicon atomic layers', `about ${Math.round(node.body / 0.1358)}`]] },
      { id: 'highk', name: 'Gate insulator', boxes: [[0, 13.5, zf + half + 1.7, node.gateLength, 21, 1.8]], note: 'Hafnium oxide over a whisper of glass. It must block current but pass the electric field.' },
      { id: 'foot', name: 'Foot of the fin', boxes: [[0, 1.4, zf, node.gateLength, 2.8, node.body + 5]], note: 'Below this line the gate has no grip, and a little current leaks past even when the switch is off. Closing this gap is why the industry moved to nanosheets.' },
      { id: 'source', name: 'Source', boxes: [[-(SP + END) / 2, 27, 0, END - SP, 48, zEpi * 2]], note: 'Silicon packed with phosphorus, which gives it spare electrons. They start here.' },
      { id: 'drain', name: 'Drain', boxes: [[(SP + END) / 2, 27, 0, END - SP, 48, zEpi * 2]], note: 'Held at a positive voltage, so electrons that cross are swept out.' },
      { id: 'dna', name: 'DNA strand', companion: true, boxes: [[0, 1.5, zEpi + 14, 76, 2.2, 2.2]], note: 'The double helix is 2 nm wide.' },
    ],
    build(kit) {
      const charge = t.uniform(1);
      const X = END + 11;
      const Z1 = zEpi + 22;
      kit.boxes([box(-X, X, -24, -14, BACK - 6, Z1)], { color: '#5b6484', metal: 0.4, rough: 0.5 });
      // Glass between the fins; the silicon runs down through it, unbroken.
      kit.boxes([box(-X, X, -14, 0.4, BACK - 6, Z1)], { color: '#9cc4da', rough: 0.3 });

      kit.boxes([gate, box(-L, L, 3, 15, outside, outside + 9)], { color: '#b183e8', metal: 0.75, rough: 0.35, edge: 0.25, glow: t.color('#a95bff').mul(charge).mul(0.5) });
      kit.boxes([...shell(zf, 0.8, 1.7, true), ...shell(-zf, 0.8, 1.7, false)].map((b) => ({ ...b, s: [b.s[0] - 1, b.s[1], b.s[2]] as BoxItem['s'] })), { color: '#ffcf5a', rough: 0.35, edge: 0.3 });
      kit.boxes([box(-SP, -L, 0.4, 62, BACK, CUT), box(L, SP, 0.4, 62, BACK, CUT)], { color: '#5fd0b4', rough: 0.5, edge: 0.25 });
      kit.boxes(finBoxes(node, -SP - 2, SP + 2, 0).map(([x, y, z, sx, sy, sz]) => ({ p: [x, y, z], s: [sx, sy, sz] })), {
        color: '#86aefc', metal: 0.2, rough: 0.25, opacity: 0.5, glow: t.color('#4fd8ff').mul(charge).mul(0.25),
      });
      kit.boxes([box(-END, -SP, 1, 51, -zEpi, zEpi), box(SP, END, 1, 51, -zEpi, zEpi)], { color: '#3fb88f', metal: 0.25, rough: 0.4, opacity: 0.45, edge: 0.5 });
      const mid = (SP + END) / 2;
      kit.boxes([box(-mid - 7, -mid + 7, 51, 65, -zEpi + 3, zEpi - 3), box(mid - 7, mid + 7, 51, 65, -zEpi + 3, zEpi - 3)], { color: '#e8d2a8', metal: 0.75, rough: 0.35 });

      const flow = kit.carriers(finBoxes(node, -END + 5, END - 5, 0).map(([x, y, z, sx, sy]) => [x, y, z, sx, sy - 6, 3.6]), 190, { size: 1.2, color: '#66f0ff' });
      kit.companion(() => dna(kit, [0, 1.5, zEpi + 14], 76, 'x'));

      let live = VDD;
      const volts: RangeControl = {
        id: 'vg', kind: 'range', label: 'Gate voltage', min: 0, max: VDD, step: 0.01, value: VDD,
        format: (v) => `${v.toFixed(2)} V`,
        set: (v) => {
          volts.value = v;
          pulse.value = false;
        },
        readout: () => describeCurrent(live, 'both fins'),
      };
      const pulse: ToggleControl = { id: 'pulse', kind: 'toggle', label: 'Switch by itself', value: false, set: (v) => (pulse.value = v) };
      return {
        controls: [volts, pulse],
        update(dt, time) {
          const want = pulse.value ? (Math.sin(time * 1.8) > 0 ? VDD : 0) : volts.value;
          live += (want - live) * Math.min(1, dt * 8);
          const i = relativeCurrent(live);
          charge.value = live / VDD;
          flow.density.value = Math.sqrt(i);
          flow.phase.value += dt * (0.25 + 0.55 * Math.sqrt(i));
        },
      };
    },
  };
};
