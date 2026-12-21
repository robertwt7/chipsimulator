import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { StageDef, ToggleControl } from '../engine/types';
import { NS, sheetBoxes } from './shared';

const N = -34;
const P = 34;
const W = 30;
const GATES = [-48, 0, 48];

export const cell: StageDef = {
  id: 'cell',
  parent: 'wires',
  title: 'The simplest gate: an inverter',
  short: 'One logic gate',
  unit: 1e-9,
  size: 235,
  anchor: [500, 0, 500],
  focus: [0, 34, 0],
  yaw: 0.72,
  pitch: 0.56,
  backdrop: ['#4a2790', '#0e0722'],
  mainChild: 'nanosheet',
  story:
    'Two transistors, one of each kind, sharing a gate. Feed in a 1 and the n-type one connects the output to ground, giving 0. Feed in a 0 and the p-type one connects it to power, giving 1. Current flows only for the instant it flips, which is why chips built this way do not melt. Combine enough of these and you have a computer.',
  facts: [['Transistors', '2'], ['Gate to gate', 'about 48 nm'], ['Time to flip', 'a few picoseconds']],
  parts: [
    { id: 'in', name: 'Input', toggles: 'input', boxes: [[0, 72, 0, 16, 32, 18]], note: 'One wire drives the gate of both transistors. Click to flip it.' },
    { id: 'nmos', name: 'n-type transistor', enter: 'nanosheet', boxes: [[0, 29, N, 44, 58, 40]], note: 'Turns on when the gate is high, and pulls the output down to ground. Go in to see what it is made of.' },
    { id: 'pmos', name: 'p-type transistor', boxes: [[0, 29, P, 44, 58, 40]], note: 'The mirror image: turns on when the gate is low, and pulls the output up to the supply.' },
    { id: 'out', name: 'Output', boxes: [[24, 58, 0, 14, 14, 92]], note: 'Joins both drains. It always holds the opposite of the input.' },
    { id: 'vdd', name: 'Power, 0.7 V', boxes: [[0, 80, 72, 150, 18, 18]], note: 'The supply rail, shared by the whole row of gates.' },
    { id: 'gnd', name: 'Ground', boxes: [[0, 80, -72, 150, 18, 18]], note: 'The return rail, 0 V.' },
  ],
  build(kit) {
    const high = t.uniform(1);
    const out = t.uniform(0);
    kit.boxes([{ p: [0, -12, 0], s: [156, 24, 164] }], { color: '#57607c', metal: 0.4, rough: 0.5 });
    kit.boxes([{ p: [0, 0.5, 0], s: [156, 5, 22] }, { p: [0, 0.5, 72], s: [156, 5, 20] }, { p: [0, 0.5, -72], s: [156, 5, 20] }], { color: '#93b6cc', rough: 0.3 });

    const sheets: BoxItem[] = [N, P].flatMap((z) => sheetBoxes(-72, 72, z, W).map(([x, y, zz, sx, sy, sz]) => ({ p: [x, y, zz] as [number, number, number], s: [sx, sy, sz] as [number, number, number] })));
    kit.boxes(sheets, { color: '#8fb4ff', metal: 0.3, rough: 0.3, opacity: 0.55 });

    const g = (x: number): BoxItem => ({ p: [x, NS.gateTop / 2, 0], s: [NS.gateLength, NS.gateTop, 146] });
    kit.boxes([g(GATES[0]), g(GATES[2])], { color: '#8b7fc0', opacity: 0.35 });
    kit.boxes([g(0)], { color: '#d9a2ff', opacity: 0.45, glow: t.color('#c060ff').mul(high).mul(0.7) });

    const epi = (z: number, c: string): BoxItem[] => [-24, 24].map((x) => ({ p: [x, NS.epiTop / 2 + 1, z], s: [20, NS.epiTop, 36], c }));
    kit.boxes([...epi(N, '#4cc3a0'), ...epi(P, '#e08a4c')], { metal: 0.25, rough: 0.45, opacity: 0.8 });

    const outGlow = t.color('#ffd24a').mul(out).mul(1.1);
    kit.boxes(
      [
        { p: [-24, 58, 52], s: [12, 14, 60] },
        { p: [-24, 58, -52], s: [12, 14, 60] },
        { p: [0, 80, 72], s: [156, 18, 18], c: '#ffb84d' },
        { p: [0, 80, -72], s: [156, 18, 18], c: '#7aa0d8' },
        { p: [-24, 68, 72], s: [12, 8, 12] },
        { p: [-24, 68, -72], s: [12, 8, 12] },
      ],
      { color: '#dcc3a0', metal: 0.95, rough: 0.28 },
    );
    kit.boxes([{ p: [24, 58, 0], s: [12, 14, 92] }, { p: [24, 68, 24], s: [11, 8, 11] }, { p: [44, 80, 24], s: [64, 18, 12] }], { color: '#c9a884', metal: 0.9, rough: 0.3, glow: outGlow });
    kit.boxes([{ p: [0, 65, 0], s: [11, 14, 12] }, { p: [-24, 80, 0], s: [64, 18, 12] }], { color: '#c9a884', metal: 0.9, rough: 0.3, glow: t.color('#c060ff').mul(high).mul(1.6) });

    const nFlow = kit.carriers(sheetBoxes(-24, 24, N, W), 34, { size: 1.8, color: '#5ef2ff' });
    const pFlow = kit.carriers(sheetBoxes(-24, 24, P, W), 34, { size: 1.8, color: '#ff9f5e' });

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
