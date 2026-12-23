import { tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { Box, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import type { Node, Slot } from '../nodes';
import { flatOf, hit, INK, len, span } from './dims';

export const flatCellSize = (node: Node) => node.row * 1450;

/** Centre lines of the two transistors, and how wide each is, across the row. */
function plan(node: Node) {
  const R = node.row * 1000;
  const cmos = flatOf(node).logic === 'cmos';
  // The p-type transistor is made wider, because holes move more slowly than electrons.
  return cmos ? { R, zN: -R * 0.24, wN: R * 0.22, zP: R * 0.2, wP: R * 0.32 } : { R, zN: -R * 0.2, wN: R * 0.34, zP: R * 0.24, wP: R * 0.13 };
}
export const flatPair = (node: Node): { driver: Vec3; load: Vec3 } => {
  const { zN, wN, zP, wP } = plan(node);
  return { driver: [0, 0, zN + wN * 0.3], load: [0, 0, zP + wP * 0.3] };
};

/** An inverter in the layout style of its day. */
export const makeFlatCell = (slot: Slot): StageDef => {
  const { node } = slot;
  const f = flatOf(node);
  const { R, zN, wN, zP, wP } = plan(node);
  const S = flatCellSize(node);
  const cmos = f.logic === 'cmos';
  const pOnly = f.logic === 'pmos';
  const G = node.gatePitch;
  const L = node.gateLength;
  const H = S * 0.03; // drawn height of the gate
  const tall = Math.max(1, H / f.gateH);
  const cut = H * 2;
  const wire = H * 0.9;
  const track = Math.min(node.metal * 0.62, G * 0.6);
  const LEN = S * 0.74;
  const load = cmos ? L : L * 2.2;
  const rail = R * 0.09;
  const zGnd = -R / 2;
  const zVdd = R / 2;
  const outX = G / 2 + (load - L) / 2;
  const box = (z: number, w: number): Box => hit(span(-G * 0.75, G * 0.75, 0, H * 1.1, z - w / 2, z + w / 2));
  const on = cmos ? 'power' : `power, through a transistor that is always on`;
  return {
    id: `${slot.chip}/cell`,
    parent: slot.parent,
    title: cmos ? 'The simplest gate: an inverter' : 'A gate that never stops drawing current',
    short: 'One logic gate',
    unit: 1e-9,
    size: S,
    model: `flat-cell:${node.id}`,
    anchor: slot.anchor,
    focus: [0, H, 0],
    yaw: 0.72,
    pitch: 0.72,
    backdrop: ['#4a2790', '#0e0722'],
    mainChild: `${slot.chip}/transistor`,
    story: cmos
      ? `Two transistors, one of each kind, sharing a gate. Feed in a 1 and the n-type one connects the output to ground, giving 0. Feed in a 0 and the p-type one connects it to power, giving 1. Current flows only for the instant it flips.${tall > 1.3 ? ` Heights are stretched about ${Math.round(tall * 10) / 10} times.` : ''}`
      : `${pOnly ? 'The first microprocessors used only p-type transistors' : 'Chips of this time used only n-type transistors'}, because making both kinds cost more. The lower one is a switch. The upper one is always on and stands in for a resistor. When the input is 1 the switch wins and pulls the output down, but both now conduct, so current runs the whole time.${pOnly ? ' In this kind of logic a 1 is a negative voltage.' : ''} Multiply that by thousands of gates and the chip runs hot, which is why the industry moved to using both kinds. Heights are stretched about ${Math.round(tall)} times.`,
    facts: [['Transistors', '2'], ['Gate to gate', `about ${len(G)}`], ['Row height', `about ${+node.row.toPrecision(2)} µm`]],
    parts: [
      { id: 'in', name: 'Input', toggles: 'input', boxes: [hit(span(-G / 2 - track, -G / 2 + track, cut, cut + wire, -R * 0.03 - track, -R * 0.03 + track))], note: 'Drives the gate. Click to flip it.' },
      { id: 'nmos', name: cmos ? 'n-type transistor' : 'Switch', enter: `${slot.chip}/transistor`, boxes: [box(zN, wN)], note: cmos ? 'Turns on when the gate is high, and pulls the output down to ground. Go in to see what it is made of.' : 'Turns on when the input is 1. It is made wide so that it can overpower the other one. Go in to see what it is made of.' },
      { id: 'pmos', name: cmos ? 'p-type transistor' : 'Load', enter: `${slot.chip}/fab`, boxes: [box(zP, wP)], note: cmos ? 'The mirror image: turns on when the gate is low, and pulls the output up to the supply. Go in to watch one being made, layer by layer.' : 'Always on, but weak: it is narrow, with a long gate. It pulls the output up whenever the switch lets go. Go in to watch a transistor being made, layer by layer.' },
      { id: 'out', name: 'Output', boxes: [hit(span(outX - track / 2, outX + track / 2, cut, cut + wire, zN, zP))], note: 'Joins the two transistors. It always holds the opposite of the input.' },
      { id: 'vdd', name: `Supply, ${pOnly ? '−' : ''}${node.volts} V`, boxes: [hit(span(-LEN / 2, LEN / 2, cut, cut + wire, zVdd - rail, zVdd))], note: 'The supply rail, shared by the whole row of gates.' },
      { id: 'gnd', name: 'Ground', boxes: [hit(span(-LEN / 2, LEN / 2, cut, cut + wire, zGnd, zGnd + rail))], note: 'The return rail, 0 V.' },
    ],
    build(kit) {
      const high = t.uniform(1);
      const out = t.uniform(0);
      const metal = f.metal === 'copper' ? INK.copper : INK.aluminium;
      const deep = H * 1.4;
      kit.boxes([span(-LEN / 2, LEN / 2, -deep, -H * 0.02, zGnd * 1.04, zVdd * 1.04)], { color: INK.glass, rough: 0.3, edge: 0.15 });

      // Neighbouring gates along the row, so the pattern of a real chip shows.
      const reach = Math.floor(LEN / 2 / G - 0.3);
      const doped: BoxItem[] = [];
      const gates: BoxItem[] = [];
      const plugs: BoxItem[] = [];
      const wires: BoxItem[] = [];
      const block = cmos ? Math.max(1, Math.floor(reach / 3)) : 1;
      const half = Math.max(G * 1.2, outX + G * 0.55);
      const island = (z: number, w: number, c: string) => {
        doped.push(span(-half, half, -H * 0.01, H * 0.06, z - w / 2, z + w / 2, c));
        for (const s of [-1, 1]) {
          const [a, b] = [half + G * 0.45, LEN / 2 - G * 0.2];
          if (b - a > G * 0.4) doped.push(span(s > 0 ? a : -b, s > 0 ? b : -a, -H * 0.01, H * 0.06, z - w / 2, z + w / 2, c));
        }
      };
      island(zN, wN, pOnly ? INK.p : INK.n);
      island(zP, wP, cmos || pOnly ? INK.p : INK.n);
      kit.boxes(doped, { metal: 0.3, rough: 0.45, edge: 0.25 });

      for (let k = -reach; k <= reach; k++) {
        if (Math.abs(k * G) < half - (cmos ? 0 : G * 0.2) && k === 0) continue;
        if (!cmos && Math.abs(k * G) < half) continue;
        const x = k * G;
        const [a, b] = cmos ? [zGnd + rail * 1.2, zVdd - rail * 1.2] : k % 2 ? [zGnd + rail * 1.2, zP - wP] : [zN - wN * 0.6, zVdd - rail * 1.2];
        gates.push(span(x - L / 2, x + L / 2, H * 0.06, H, a, b));
        if (k % block === 0) wires.push(span(x + G / 2 - track / 2, x + G / 2 + track / 2, cut, cut + wire, zN - wN * 0.3 * kit.rand(), zP * kit.rand()));
      }
      const gateColor = f.highK ? INK.metalGate : INK.gate;
      kit.boxes(gates, { color: gateColor, opacity: 0.55 });
      const lit = t.color(f.highK ? '#c060ff' : '#ff5a2c').mul(high).mul(0.7);
      const end = cmos ? zP + wP * 0.62 : zN + wN * 0.72;
      kit.boxes([span(-L / 2, L / 2, H * 0.06, H, zN - wN * 0.62, end), span(-G / 2 - track * 0.7, L / 2, H * 0.06, H, -R * 0.03 - track * 0.7, -R * 0.03 + track * 0.7)], { color: gateColor, rough: 0.45, metal: 0.3, glow: lit });
      const outGlow = t.color('#ffd24a').mul(out).mul(1.1);
      // The load's gate is wired to its own output, or on the earliest chips to the supply.
      const tie = pOnly ? [-outX - track * 0.5, -load / 2] : [load / 2, outX + track * 0.5];
      if (!cmos) kit.boxes([span(-load / 2, load / 2, H * 0.06, H, zP - wP * 0.8, zP + wP * 0.7), span(tie[0], tie[1], H * 0.06, H, zP - wP * 0.8, zP - wP * 0.55)], { color: '#b0705c', rough: 0.45, metal: 0.3, glow: pOnly ? undefined : outGlow });

      const side = -outX;
      const p = track * 0.62;
      const plug = (x: number, z: number, y0 = H * 0.06) => plugs.push(span(x - p / 2, x + p / 2, y0, cut, z - p / 2, z + p / 2));
      const srcX = -G / 2;
      plug(srcX, zN - wN * 0.25);
      plug(side, zP + wP * 0.1);
      wires.push(span(srcX - track / 2, srcX + track / 2, cut, cut + wire, zGnd, zN), span(side - track / 2, side + track / 2, cut, cut + wire, zP - wP * 0.2, zVdd));
      wires.push(span(-LEN / 2, LEN / 2, cut, cut + wire, zGnd, zGnd + rail, '#8aa8d8'), span(-LEN / 2, LEN / 2, cut, cut + wire, zVdd - rail, zVdd, '#ffb84d'));
      kit.boxes(plugs, { color: node.nm >= 1000 ? INK.aluminium : INK.tungsten, metal: 0.9, rough: 0.35 });
      kit.boxes(wires.map((w) => ({ ...w, c: w.c ?? metal })), { metal: 0.92, rough: 0.3 });
      kit.boxes([span(outX - track / 2, outX + track / 2, cut, cut + wire, zN - wN * 0.2, zP + wP * 0.2), span(outX - p / 2, outX + p / 2, H * 0.06, cut, zN - p / 2, zN + p / 2), span(outX - p / 2, outX + p / 2, H * 0.06, cut, zP - p / 2, zP + p / 2), span(outX, outX + G * 1.1, cut, cut + wire, -track / 2, track / 2)], { color: metal, metal: 0.9, rough: 0.3, glow: outGlow });
      kit.boxes([span(-G / 2 - p / 2, -G / 2 + p / 2, H, cut, -R * 0.03 - p / 2, -R * 0.03 + p / 2), span(-G * 1.6, -G / 2 + track / 2, cut, cut + wire, -R * 0.03 - track / 2, -R * 0.03 + track / 2)], { color: metal, metal: 0.9, rough: 0.3, glow: lit.mul(1.6) });

      const s = S * 0.009;
      const lane = (z: number, w: number): Box[] => [[0, H * 0.12, z, outX * 2, H * 0.06, w * 0.9]];
      const nFlow = kit.carriers(lane(zN, wN), 60, { size: s, color: pOnly ? '#ff9f5e' : '#5ef2ff' });
      const pFlow = kit.carriers(lane(zP, wP), 34, { size: s, color: cmos || pOnly ? '#ff9f5e' : '#5ef2ff' });

      let burst = 1;
      let clock = 0;
      const input: ToggleControl = {
        id: 'input', kind: 'toggle', label: 'Input is 1', value: true,
        set: (v) => {
          input.value = v;
          burst = 1;
        },
        readout: () => {
          const io = `In ${input.value ? 1 : 0}, out ${input.value ? 0 : 1}. `;
          if (!cmos) return io + (input.value ? `The switch is on, and current runs from ${on}, straight to ground.` : 'The switch is off. The load has pulled the output up and little current flows.');
          return io + (burst > 0.08 ? 'Switching: current is flowing.' : 'Settled: the channel is open but nothing needs to move.');
        },
      };
      const auto: ToggleControl = { id: 'auto', kind: 'toggle', label: 'Run a clock', value: true, set: (v) => (auto.value = v) };
      return {
        controls: [input, auto],
        update(dt) {
          if (auto.value && (clock += dt) > 2.6) {
            clock = 0;
            input.set(!input.value);
          }
          burst *= Math.exp(-1.6 * dt);
          const e = Math.min(1, dt * 7);
          high.value += ((input.value ? 1 : 0) - high.value) * e;
          // A weak load pulls up much more slowly than the switch pulls down.
          out.value += ((input.value ? 0 : 1) - out.value) * e * (cmos ? 0.6 : input.value ? 0.8 : 0.25);
          nFlow.density.value = high.value;
          pFlow.density.value = cmos ? 1 - high.value : 1;
          nFlow.phase.value += dt * (cmos ? burst * 1.8 : 0.35);
          pFlow.phase.value += dt * (cmos ? burst * 1.8 : 0.08 + 0.35 * high.value + 0.5 * (1 - high.value) * burst);
        },
      };
    },
  };
};
