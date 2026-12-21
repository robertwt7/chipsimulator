import { tsl as t } from '../engine/kit';
import type { StageDef, ToggleControl } from '../engine/types';

export const planar: StageDef = {
  id: 'planar',
  parent: 'i4004',
  title: 'A transistor you could nearly see',
  short: '1971 transistor',
  unit: 1e-6,
  size: 72,
  anchor: [-0.98, 0.012, -0.5],
  focus: [0, 0, 0],
  yaw: 0.6,
  pitch: 0.52,
  backdrop: ['#4c5a22', '#141a07'],
  story:
    'The same idea as today, 700 times longer. A voltage on the gate pulls charge to the surface beneath it and joins the two doped islands. The gate only controls the channel from above, which works until the channel gets short. Then current leaks underneath, and designers had to wrap the gate around it.',
  facts: [['Gate length', '10 µm'], ['Gate length, 2 nm class', 'about 14 nm'], ['2 nm transistors that fit on this gate', 'about 78,000']],
  parts: [
    { id: 'gate', name: 'Gate', toggles: 'gate', boxes: [[0, 1.6, 0, 10, 2, 25]], note: 'Polysilicon, on a thin glass layer drawn thicker here so you can see it. Click to switch it.', facts: [['Size', '10 × 25 µm']] },
    { id: 'source', name: 'Source', boxes: [[-12, -0.9, 0, 14, 2.2, 25]], note: 'Silicon doped with boron, so it carries positive charge: missing electrons, called holes.' },
    { id: 'drain', name: 'Drain', boxes: [[12, -0.9, 0, 14, 2.2, 25]], note: 'Charge leaves the channel here when the switch is on.' },
    { id: 'patch', name: '313 modern transistors', boxes: [[0, 2.75, 7, 1, 0.3, 1]], note: 'This 1 µm square is to scale. At the density of 2 nm logic it holds about 313 transistors.' },
  ],
  build(kit) {
    kit.boxes([{ p: [0, -6, 0], s: [60, 12, 46] }], { color: '#5d6a78', metal: 0.4, rough: 0.5, edge: 0.2 });
    kit.boxes([{ p: [-12, -0.9, 0], s: [14, 2.2, 25] }, { p: [12, -0.9, 0], s: [14, 2.2, 25] }], { color: '#3fa58b', metal: 0.3, rough: 0.45 });
    kit.boxes([{ p: [0, 0.3, 0], s: [11, 0.6, 26] }], { color: '#bfe6f2', rough: 0.1 });
    const on = t.uniform(1);
    kit.boxes([{ p: [0, 1.6, 0], s: [10, 2, 25] }], { color: '#c0503c', metal: 0.3, rough: 0.45, glow: t.color('#ff5a2c').mul(on).mul(0.35) });
    kit.boxes(
      [-13, 13].flatMap((x) => [
        { p: [x, 1.4, 0] as [number, number, number], s: [7, 2.4, 18] as [number, number, number] },
        { p: [x * 1.5, 2.9, 0] as [number, number, number], s: [20, 1, 20] as [number, number, number] },
      ]),
      { color: '#dfe3ea', metal: 0.95, rough: 0.28 },
    );
    kit.boxes([{ p: [0, 2.75, 7], s: [1, 0.3, 1] }], { color: '#ffd24a', glow: t.color('#ffd24a').mul(1.2) });
    const flow = kit.carriers([[0, 0.32, 0, 12, 0.2, 27]], 160, { size: 0.55, color: '#7dffd0' });
    // The channel is buried, so also draw carriers along the exposed front face.
    const face = kit.carriers([[0, -0.35, 13.1, 16, 0.6, 0.3]], 60, { size: 0.5, color: '#7dffd0' });
    const gate: ToggleControl = {
      id: 'gate', kind: 'toggle', label: 'Gate switched on', value: true,
      set: (v) => (gate.value = v),
      readout: () => (gate.value ? 'Holes stream from source to drain under the gate.' : 'No channel, no current.'),
    };
    return {
      controls: [gate],
      update(dt) {
        const target = gate.value ? 1 : 0;
        on.value += (target - on.value) * Math.min(1, dt * 6);
        for (const f of [flow, face]) {
          f.density.value = on.value;
          f.phase.value += dt * 0.35;
        }
      },
    };
  },
};
