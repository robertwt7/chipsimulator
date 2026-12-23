import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { StageDef, ToggleControl } from '../engine/types';
import type { Node, Slot } from './nodes';
import { bodyBoxes, gaa } from './shared';

const W = 30;
/** Wide-set fins push the two transistors, and everything beside them, further apart. */
const spread = (node: Node) => Math.max(1, (node.finPitch + 20) / 68);
/** Centre of the n-type transistor. The p-type one mirrors it. */
export const pairAt = (node: Node) => 34 * spread(node);

export const makeCell = (slot: Slot): StageDef => {
  const { node } = slot;
  const k = spread(node);
  const P = pairAt(node);
  const N = -P;
  const G = node.gatePitch;
  const HALF = G / 2;
  const LEN = G * 3 + 12;
  // Two fins side by side need a wider block than a stack of sheets.
  const deep = Math.max(36, node.finPitch + 14);
  const g0 = gaa(node);
  /** How much taller than a three-sheet device this one is. */
  const up = g0.gateTop - 58;
  const back = node.backPower;
  /** Height of the supply rails: in the first metal, or behind the wafer. */
  const rail = back ? -36 : 80 + up;
  return {
  id: `${slot.chip}/cell`,
  parent: slot.parent,
  title: 'The simplest gate: an inverter',
  short: 'One logic gate',
  unit: 1e-9,
  size: (235 * G) / 48,
  model: `cell:${node.id}`,
  anchor: slot.anchor,
  focus: [0, 34 + up / 2, 0],
  yaw: 0.72,
  pitch: 0.56,
  backdrop: ['#4a2790', '#0e0722'],
  mainChild: `${slot.chip}/transistor`,
  story:
    'Two transistors, one of each kind, sharing a gate. Feed in a 1 and the n-type one connects the output to ground, giving 0. Feed in a 0 and the p-type one connects it to power, giving 1. Current flows only for the instant it flips, which is why chips built this way do not melt. Combine enough of these and you have a computer.',
  facts: [['Transistors', '2'], ['Gate to gate', `about ${G} nm`], ['Time to flip', 'a few picoseconds']],
  parts: [
    { id: 'in', name: 'Input', toggles: 'input', boxes: [[0, 72 + up, 0, 16, 32, 18]], note: 'One wire drives the gate of both transistors. Click to flip it.' },
    { id: 'nmos', name: 'n-type transistor', enter: `${slot.chip}/transistor`, boxes: [[0, g0.gateTop / 2, N, 44, g0.gateTop, 40]], note: 'Turns on when the gate is high, and pulls the output down to ground. Go in to see what it is made of.' },
    { id: 'pmos', name: 'p-type transistor', enter: `${slot.chip}/fab`, boxes: [[0, g0.gateTop / 2, P, 44, g0.gateTop, 40]], note: 'The mirror image: turns on when the gate is low, and pulls the output up to the supply. Go in to watch one being made, layer by layer.' },
    { id: 'out', name: 'Output', boxes: [[HALF, 58 + up, 0, 14, 14, 92 * k]], note: 'Joins both drains. It always holds the opposite of the input.' },
    { id: 'vdd', name: `Power, ${node.volts} V`, boxes: [[0, rail, 72 * k, LEN, 18, 18]], note: `The supply rail, shared by the whole row of gates.${back ? ' On this process it runs behind the wafer and feeds up through a small plug, which clears the front for signals.' : ''}` },
    { id: 'gnd', name: 'Ground', boxes: [[0, rail, -72 * k, LEN, 18, 18]], note: 'The return rail, 0 V.' },
  ],
  build(kit) {
    const high = t.uniform(1);
    const out = t.uniform(0);
    kit.boxes([{ p: [0, -12, 0], s: [LEN, 24, (back ? 126 : 164) * k] }], { color: '#57607c', metal: 0.4, rough: 0.5 });
    kit.boxes([{ p: [0, 0.5, 0], s: [LEN, 5, 14] }, { p: [0, 0.5, 72 * k], s: [LEN, 5, 20] }, { p: [0, 0.5, -72 * k], s: [LEN, 5, 20] }], { color: '#93b6cc', rough: 0.3 });

    const sheets: BoxItem[] = [N, P].flatMap((z) => bodyBoxes(node, -G * 1.5, G * 1.5, z, W).map(([x, y, zz, sx, sy, sz]) => ({ p: [x, y, zz] as [number, number, number], s: [sx, sy, sz] as [number, number, number] })));
    kit.boxes(sheets, { color: '#8fb4ff', metal: 0.3, rough: 0.3, opacity: 0.55 });

    const g = (x: number): BoxItem => ({ p: [x, g0.gateTop / 2, 0], s: [node.gateLength, g0.gateTop, 146 * k] });
    kit.boxes([g(-G), g(G)], { color: '#8b7fc0', opacity: 0.35 });
    kit.boxes([g(0)], { color: '#d9a2ff', opacity: 0.45, glow: t.color('#c060ff').mul(high).mul(0.7) });

    const epi = (z: number, c: string): BoxItem[] => [-HALF, HALF].map((x) => ({ p: [x, g0.epiTop / 2 + 1, z], s: [20, g0.epiTop, deep], c }));
    kit.boxes([...epi(N, '#4cc3a0'), ...epi(P, '#e08a4c')], { metal: 0.25, rough: 0.45, opacity: 0.8 });

    const outGlow = t.color('#ffd24a').mul(out).mul(1.1);
    kit.boxes(
      [
        { p: [-HALF, 58 + up, 52 * k], s: [12, 14, 60 * k] },
        { p: [-HALF, 58 + up, -52 * k], s: [12, 14, 60 * k] },
        { p: [0, rail, 72 * k], s: [LEN, 18, 18], c: '#ffb84d' },
        { p: [0, rail, -72 * k], s: [LEN, 18, 18], c: '#7aa0d8' },
        ...[72 * k, -72 * k].map((z): BoxItem => (back ? { p: [-HALF, (rail + 58 + up) / 2, z], s: [10, 58 + up - rail, 10] } : { p: [-HALF, 68 + up, z], s: [12, 8, 12] })),
      ],
      { color: '#dcc3a0', metal: 0.95, rough: 0.28 },
    );
    kit.boxes([{ p: [HALF, 58 + up, 0], s: [12, 14, 92 * k] }, { p: [HALF, 68 + up, 24], s: [11, 8, 11] }, { p: [HALF + 20, 80 + up, 24], s: [64, 18, 12] }], { color: '#c9a884', metal: 0.9, rough: 0.3, glow: outGlow });
    kit.boxes([{ p: [0, 65 + up, 0], s: [11, 14, 12] }, { p: [-HALF, 80 + up, 0], s: [64, 18, 12] }], { color: '#c9a884', metal: 0.9, rough: 0.3, glow: t.color('#c060ff').mul(high).mul(1.6) });

    const nFlow = kit.carriers(bodyBoxes(node, -HALF, HALF, N, W), 34, { size: 1.8, color: '#5ef2ff' });
    const pFlow = kit.carriers(bodyBoxes(node, -HALF, HALF, P, W), 34, { size: 1.8, color: '#ff9f5e' });

    let burst = 1;
    let clock = 0;
    const input: ToggleControl = {
      id: 'input', kind: 'toggle', label: 'Input is 1', value: true,
      set: (v) => {
        input.value = v;
        burst = 1;
      },
      readout: () => `In ${input.value ? 1 : 0}, out ${input.value ? 0 : 1}. ${burst > 0.08 ? 'Switching: current is flowing.' : 'Settled: the channel is open but nothing needs to move.'}`,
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
        out.value += ((input.value ? 0 : 1) - out.value) * e * 0.6;
        nFlow.density.value = high.value;
        pFlow.density.value = 1 - high.value;
        nFlow.phase.value += dt * burst * 1.8;
        pFlow.phase.value += dt * burst * 1.8;
      },
    };
  },
};
};
