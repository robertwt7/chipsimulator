import { describeCurrent, relativeCurrent, VDD } from '../engine/fet';
import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { RangeControl, StageDef, ToggleControl, Vec3 } from '../engine/types';
import type { Slot } from './nodes';
import { dna, NS, sheetBoxes } from './shared';

const W = 30;
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c?: string): BoxItem => ({
  p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  s: [x1 - x0, y1 - y0, z1 - z0],
  c,
});
const L = NS.gateLength / 2;
const SP = L + NS.spacer;

export const makeNanosheet = (slot: Slot): StageDef => ({
  id: `${slot.chip}/transistor`,
  parent: slot.parent,
  title: 'One 2 nm transistor',
  short: 'Transistor',
  unit: 1e-9,
  size: 112,
  model: `transistor:${slot.node.id}`,
  anchor: slot.anchor,
  focus: [0, 22, 0],
  yaw: 0.4,
  pitch: 0.4,
  backdrop: ['#2f2c86', '#080722'],
  mainChild: `${slot.chip}/channel`,
  story:
    'Three ribbons of silicon, each about 5 nm thick, with the gate wrapped around all four sides. The front is cut away so you can see in. Move the gate voltage and watch electrons cross. Now look for something 2 nm long: there isn’t one. “2 nm” is the name of a generation, not a measurement.',
  facts: [['Gate length', 'about 14 nm'], ['Sheet thickness', 'about 5 nm'], ['Gate insulator', 'about 2 nm'], ['Pitch to the next gate', 'about 48 nm']],
  parts: [
    { id: 'gate', name: 'Gate', toggles: 'pulse', boxes: [[0, 31, -12, 14, 54, 20]], note: 'Metal that surrounds each sheet. Its voltage decides whether electrons can pass. Click to make it switch by itself.' },
    { id: 'sheet', name: 'Silicon sheet', enter: `${slot.chip}/channel`, boxes: sheetBoxes(-SP, SP, 0, W), note: 'The channel. With the gate on every side there is nowhere for current to sneak past, so the switch closes properly even when it is this short.', facts: [['Thickness', 'about 5 nm'], ['Silicon atomic layers', 'about 37']] },
    { id: 'highk', name: 'Gate insulator', boxes: NS.sheetY.map((y) => [0, y, 5, 14, 8.6, 8]), note: 'Hafnium oxide over a whisper of glass. It must block current but pass the electric field.' },
    { id: 'spacer', name: 'Inner spacer', boxes: [[-9.5, 20.5, -4, 5, 8, 22], [9.5, 20.5, -4, 5, 8, 22]], note: 'Insulating plugs that keep the gate from touching the source and drain.' },
    { id: 'source', name: 'Source', boxes: [[-24, 27, 0, 22, 48, 36]], note: 'Silicon packed with phosphorus, which gives it spare electrons. They start here.' },
    { id: 'drain', name: 'Drain', boxes: [[24, 27, 0, 22, 48, 36]], note: 'Held at a positive voltage, so electrons that cross are swept out.' },
    { id: 'dna', name: 'DNA strand', companion: true, boxes: [[0, 1.5, 33, 76, 2.2, 2.2]], note: 'The double helix is 2 nm wide: the one familiar thing here that really is 2 nm.' },
  ],
  build(kit) {
    const charge = t.uniform(1);
    kit.boxes([box(-46, 46, -24, -3, -30, 40)], { color: '#5b6484', metal: 0.4, rough: 0.5 });
    kit.boxes([box(-46, 46, -3, 0.4, -30, 40)], { color: '#9cc4da', rough: 0.3 });

    // Gate metal is cut at z=-2, insulator at z=9, silicon runs to z=15: a stepped cutaway.
    const gateGlow = t.color('#a95bff').mul(charge).mul(0.55);
    const gate: BoxItem[] = [];
    const rows = [4, ...NS.sheetY.flatMap((y) => [y - 4.3, y + 4.3]), 58];
    for (let i = 0; i < rows.length; i += 2) gate.push(box(-L, L, rows[i], rows[i + 1], -26, -2));
    gate.push(box(-L, L, 4, 58, -26, -19.4));
    kit.boxes(gate, { color: '#b183e8', metal: 0.75, rough: 0.35, edge: 0.25, glow: gateGlow });

    const hk: BoxItem[] = [];
    const il: BoxItem[] = [];
    for (const y of NS.sheetY)
      for (const s of [-1, 1]) {
        hk.push(box(-L, L, y + s * 3.3 - (s < 0 ? 1.1 : 0), y + s * 3.3 + (s > 0 ? 1.1 : 0), -19.4, 9));
        il.push(box(-L, L, y + s * 2.5 - (s < 0 ? 0.8 : 0), y + s * 2.5 + (s > 0 ? 0.8 : 0), -16, 11));
      }
    kit.boxes(hk, { color: '#ffcf5a', rough: 0.35, edge: 0.3 });
    kit.boxes(il, { color: '#d8f4ff', rough: 0.2, edge: 0.3 });

    const spacers: BoxItem[] = [];
    for (const s of [-1, 1])
      for (let i = 0; i < rows.length; i += 2) spacers.push(box(Math.min(s * L, s * SP), Math.max(s * L, s * SP), rows[i], rows[i + 1], -26, 6));
    kit.boxes(spacers, { color: '#5fd0b4', rough: 0.5, edge: 0.25 });

    kit.boxes(sheetBoxes(-SP - 2, SP + 2, 0, W).map(([x, y, z, sx, sy, sz]) => ({ p: [x, y, z] as Vec3, s: [sx, sy, sz] as Vec3 })), { color: '#86aefc', metal: 0.2, rough: 0.25, opacity: 0.5, glow: t.color('#4fd8ff').mul(charge).mul(0.25) });

    const sd = (s: number): BoxItem => box(Math.min(s * SP, s * 35), Math.max(s * SP, s * 35), 3, 51, -18, 18);
    kit.boxes([sd(-1), sd(1)], { color: '#3fb88f', metal: 0.25, rough: 0.4, opacity: 0.72, edge: 0.5 });
    kit.boxes([box(-31, -17, 51, 63, -14, 14), box(17, 31, 51, 63, -14, 14)], { color: '#e8d2a8', metal: 0.75, rough: 0.35 });

    const channel = kit.carriers(sheetBoxes(-30, 30, 0, W - 2).map(([x, y, z, sx, , sz]) => [x, y, z, sx, 3.4, sz]), 130, { size: 1.15, color: '#66f0ff' });
    kit.companion(() => dna(kit, [0, 1.5, 33], 76, 'x'));

    const volts: RangeControl = {
      id: 'vg', kind: 'range', label: 'Gate voltage', min: 0, max: VDD, step: 0.01, value: VDD,
      format: (v) => `${v.toFixed(2)} V`,
      set: (v) => {
        volts.value = v;
        pulse.value = false;
      },
      readout: () => describeCurrent(live),
    };
    const pulse: ToggleControl = { id: 'pulse', kind: 'toggle', label: 'Switch by itself', value: false, set: (v) => (pulse.value = v) };
    let live = VDD;
    return {
      controls: [volts, pulse],
      update(dt, time) {
        const want = pulse.value ? (Math.sin(time * 1.8) > 0 ? VDD : 0) : volts.value;
        live += (want - live) * Math.min(1, dt * 8);
        const i = relativeCurrent(live);
        charge.value = live / VDD;
        channel.density.value = Math.sqrt(i);
        channel.phase.value += dt * (0.25 + 0.55 * Math.sqrt(i));
      },
    };
  },
});
