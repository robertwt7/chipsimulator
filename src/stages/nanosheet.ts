import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, StageDef, Vec3 } from '../engine/types';
import { gateControl } from './gate-control';
import type { Slot } from './nodes';
import { dna, gaa, sheetBoxes } from './shared';

const W = 30;
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c?: string): BoxItem => ({
  p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  s: [x1 - x0, y1 - y0, z1 - z0],
  c,
});
const COUNT: Record<number, string> = { 3: 'Three', 4: 'Four' };

export const makeNanosheet = (slot: Slot): StageDef => {
  const { node } = slot;
  const g = gaa(node);
  const L = g.gateLength / 2;
  const SP = L + g.spacer;
  const h = node.body / 2;
  const IN = h + 0.8; // glass, then hafnium oxide out to OUT
  const OUT = IN + g.highK;
  const [Y0, Y1] = g.sheetY;
  const count = COUNT[g.sheetY.length];
  const tall = g.epiTop + 1;
  const back = node.backPower;
  return {
  id: `${slot.chip}/transistor`,
  parent: slot.parent,
  title: `One ${node.label} transistor`,
  short: 'Transistor',
  unit: 1e-9,
  size: 112,
  model: `transistor:${slot.node.id}`,
  anchor: slot.anchor,
  focus: [0, g.gateTop * 0.38, 0],
  yaw: 0.4,
  pitch: 0.4,
  backdrop: ['#2f2c86', '#080722'],
  mainChild: `${slot.chip}/slice`,
  story:
    `${count} ribbons of silicon, each about ${node.body} nm thick, with the gate wrapped around all four sides. The front is cut away so you can see in. Move the gate voltage and watch electrons cross. ${back ? 'Power arrives from underneath, through a tiny plug from the back of the wafer, which Intel calls PowerVia.' : 'Now look for something 2 nm long: there isn’t one. “2 nm” is the name of a generation, not a measurement.'}`,
  facts: [['Gate length', `about ${node.gateLength} nm`], ['Sheet thickness', `about ${node.body} nm`], ['Gate insulator', 'about 2.5 nm'], ['Pitch to the next gate', `about ${node.gatePitch} nm`]],
  parts: [
    { id: 'gate', name: 'Gate', toggles: 'pulse', boxes: [[0, (g.gateTop + 4) / 2, -14, L * 2, g.gateTop - 4, 24]], note: 'Metal that surrounds each sheet. Its voltage decides whether electrons can pass. Click to make it switch by itself.' },
    { id: 'sheet', name: 'Silicon sheet', enter: `${slot.chip}/slice`, boxes: sheetBoxes(node, -SP, SP, 0, W), note: 'The channel. With the gate on every side there is nowhere for current to sneak past, so the switch closes properly even when it is this short.', facts: [['Thickness', 'about 5 nm'], ['Silicon atomic layers', `about ${Math.round(node.body / 0.1358)}`]] },
    { id: 'highk', name: 'Gate insulator', boxes: g.sheetY.map((y) => [0, y, 5, L * 2, OUT * 2, 8]), note: 'Hafnium oxide over a whisper of glass. It must block current but pass the electric field.' },
    { id: 'spacer', name: 'Inner spacer', boxes: [-1, 1].map((k) => [k * (L + g.spacer / 2), (Y0 + Y1) / 2, -10, g.spacer, Y1 - Y0 - h * 2, 32]), note: 'Insulating plugs that keep the gate from touching the source and drain.' },
    { id: 'source', name: 'Source', boxes: [[-24, tall / 2 + 1.5, 0, 22, tall - 3, 36]], note: 'Silicon packed with phosphorus, which gives it spare electrons. They start here.' },
    { id: 'drain', name: 'Drain', boxes: [[24, tall / 2 + 1.5, 0, 22, tall - 3, 36]], note: 'Held at a positive voltage, so electrons that cross are swept out.' },
    ...(back ? [{ id: 'powervia', name: 'Power from the back', boxes: [[-24, -13, -25, 12, 26, 9]] as Box[], note: 'A plug that comes up through the thinned wafer and feeds the source directly. Older designs bring power down through the same crowded wiring that carries the signals. The plug’s size and place here are approximate.' }] : []),
    { id: 'dna', name: 'DNA strand', companion: true, boxes: [[0, 1.5, 33, 76, 2.2, 2.2]], note: 'The double helix is 2 nm wide: the one familiar thing here that really is 2 nm.' },
  ],
  build(kit) {
    const charge = t.uniform(1);
    kit.boxes([box(-46, 46, -24, -3, -30, 40)], { color: '#5b6484', metal: 0.4, rough: 0.5 });
    kit.boxes([box(-46, 46, -3, 0.4, -30, 40)], { color: '#9cc4da', rough: 0.3 });

    // Gate metal is cut at z=-2, insulator at z=9, silicon runs to z=15: a stepped cutaway.
    const gateGlow = t.color('#a95bff').mul(charge).mul(0.55);
    const gate: BoxItem[] = [];
    const rows = [4, ...g.sheetY.flatMap((y) => [y - OUT, y + OUT]), g.gateTop];
    for (let i = 0; i < rows.length; i += 2) gate.push(box(-L, L, rows[i], rows[i + 1], -26, -2));
    gate.push(box(-L, L, 4, g.gateTop, -26, -20.8));
    kit.boxes(gate, { color: '#b183e8', metal: 0.75, rough: 0.35, edge: 0.25, glow: gateGlow });

    const hk: BoxItem[] = [];
    const il: BoxItem[] = [];
    for (const y of g.sheetY) {
      for (const s of [-1, 1]) {
        hk.push(box(-L, L, Math.min(y + s * IN, y + s * OUT), Math.max(y + s * IN, y + s * OUT), -20.8, 9));
        il.push(box(-L, L, Math.min(y + s * h, y + s * IN), Math.max(y + s * h, y + s * IN), -17, 11));
      }
      // The wrap closes at the back edge of each sheet.
      hk.push(box(-L, L, y - IN, y + IN, -17.5, -15.8));
      il.push(box(-L, L, y - h, y + h, -15.8, -15));
    }
    kit.boxes(hk, { color: '#ffcf5a', rough: 0.35, edge: 0.3 });
    kit.boxes(il, { color: '#d8f4ff', rough: 0.2, edge: 0.3 });

    const spacers: BoxItem[] = [];
    for (const s of [-1, 1])
      for (let i = 0; i < rows.length; i += 2) spacers.push(box(Math.min(s * L, s * SP), Math.max(s * L, s * SP), rows[i], rows[i + 1], -26, 6));
    kit.boxes(spacers, { color: '#5fd0b4', rough: 0.5, edge: 0.25 });

    kit.boxes(sheetBoxes(node, -SP - 2, SP + 2, 0, W).map(([x, y, z, sx, sy, sz]) => ({ p: [x, y, z] as Vec3, s: [sx, sy, sz] as Vec3 })), { color: '#86aefc', metal: 0.2, rough: 0.25, opacity: 0.5, glow: t.color('#4fd8ff').mul(charge).mul(0.25) });

    const sd = (s: number): BoxItem => box(Math.min(s * SP, s * 35), Math.max(s * SP, s * 35), 3, tall, -18, 18);
    kit.boxes([sd(-1), sd(1)], { color: '#3fb88f', metal: 0.25, rough: 0.4, opacity: 0.72, edge: 0.5 });
    kit.boxes([box(-31, -17, tall, tall + 12, -14, 14), box(17, 31, tall, tall + 12, -14, 14)], { color: '#e8d2a8', metal: 0.75, rough: 0.35 });

    if (back) {
      kit.boxes([box(-30, -18, -26, 3, -29.5, -20.5), box(-30, -18, 3, 14, -29.5, -17)], { color: '#ffb06a', metal: 0.9, rough: 0.3, glow: t.color('#ff9a3c').mul(0.35) });
      kit.packets([{ a: [-24, -26, -25], b: [-24, 14, -25], n: 5 }], { size: 2, speed: 16, color: '#ffd27a' });
    }
    const channel = kit.carriers(sheetBoxes(node, -30, 30, 0, W - 2).map(([x, y, z, sx, , sz]) => [x, y, z, sx, node.body - 1.6, sz]), 130, { size: 1.15, color: '#66f0ff' });
    kit.companion(() => dna(kit, [0, 1.5, 33], 76, 'x'));

    const gateVolts = gateControl(`all ${count.toLowerCase()} sheets`, node.volts);
    return {
      controls: gateVolts.controls,
      update(dt, time) {
        const { charge: q, current: i } = gateVolts.step(dt, time);
        charge.value = q;
        channel.density.value = Math.sqrt(i);
        channel.phase.value += dt * (0.25 + 0.55 * Math.sqrt(i));
      },
    };
  },
};
};
