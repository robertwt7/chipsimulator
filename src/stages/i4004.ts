import { dieShade } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { StageDef, Vec3 } from '../engine/types';
import { I4004_ANCHOR } from './bench-layout';
import { item, slab } from './shared';

const Y = 0.012;
const blocks = {
  registers: slab(-1.6, -1.1, -0.35, 0.1, 0, Y),
  stack: slab(-0.2, -1.1, 0.75, 0.1, 0, Y),
  alu: slab(-1.6, 0.25, -0.35, 1.1, 0, Y),
  control: slab(-0.2, 0.25, 1.6, 1.1, 0, Y),
  timing: slab(0.9, -1.1, 1.6, 0.1, 0, Y),
};

export const i4004: StageDef = {
  id: 'i4004',
  parent: 'bench',
  title: 'Intel 4004, 1971',
  short: 'Intel 4004',
  unit: 1e-3,
  size: 4.9,
  anchor: I4004_ANCHOR,
  yaw: 0.35,
  pitch: 0.85,
  backdrop: ['#75571d', '#231604'],
  mainChild: 'i4004/wires',
  linger: 1.6,
  story:
    'The whole processor is 2,300 transistors, few enough that we can draw every one: each pale fleck is a single transistor. The layout was drawn by hand and cut from red film. The arrangement here is simplified, not a trace of the real die.',
  facts: [['Transistors', '2,300'], ['Word size', '4 bits'], ['Smallest line', '10 µm'], ['Same area in N2 logic', 'about 3.8 billion transistors']],
  parts: [
    { id: 'one', name: 'A few logic gates', enter: 'i4004/wires', boxes: [[-0.98, 0.02, -0.5, 0.3, 0.03, 0.3]], note: 'Go in and see how different a 1971 transistor is from the one in the phone chip.' },
    { id: 'reg', name: 'Registers', boxes: [blocks.registers], note: 'Sixteen 4-bit registers: 8 bytes of storage.' },
    { id: 'alu', name: 'Adder', boxes: [blocks.alu], note: 'Adds two 4-bit numbers. Bigger numbers were added one digit at a time.' },
    { id: 'ctl', name: 'Instruction decoder', boxes: [blocks.control], note: 'Turns 46 different instructions into control signals.' },
    { id: 'stack', name: 'Address stack', boxes: [blocks.stack], note: 'Remembers where to return after a subroutine, up to three levels deep.' },
  ],
  build(kit) {
    kit.boxes(Object.values(blocks).map((b) => item(b)), { color: '#4d5a3c', metal: 0.5, rough: 0.45, shade: dieShade([7, 24, 90], 0.25) });
    // Every transistor, spread over the blocks by area.
    const list = Object.values(blocks);
    const area = list.reduce((s, b) => s + b[3] * b[5], 0);
    const fets: BoxItem[] = [];
    list.forEach((b, i) => {
      const n = i === list.length - 1 ? 2300 - fets.length : Math.round((2300 * b[3] * b[5]) / area);
      const cols = Math.ceil(Math.sqrt((n * b[3]) / b[5]));
      const rows = Math.ceil(n / cols);
      for (let k = 0; k < n; k++)
        fets.push({
          p: [b[0] + (((k % cols) + 0.5) / cols - 0.5) * b[3] * 0.96, Y + 0.004, b[2] + ((Math.floor(k / cols) + 0.5) / rows - 0.5) * b[5] * 0.96],
          s: kit.rand() > 0.5 ? [0.03, 0.008, 0.014] : [0.014, 0.008, 0.03],
          c: '#f0e2ae',
        });
    });
    kit.boxes(fets, { metal: 0.3, rough: 0.5, edge: 0.2 });
    const pads: BoxItem[] = [];
    for (let k = 0; k < 16; k++) {
      const side = Math.floor(k / 4);
      const u = ((k % 4) + 0.5) / 4 - 0.5;
      const p: Vec3 = side < 2 ? [u * 3.2, 0.01, side ? 1.33 : -1.33] : [side === 2 ? -1.83 : 1.83, 0.01, u * 2.2];
      pads.push({ p, s: [0.15, 0.02, 0.15], c: '#e6e6ea' });
      const inward: Vec3 = side < 2 ? [p[0], 0.012, p[2] * 0.9] : [p[0] * 0.92, 0.012, p[2]];
      pads.push({ p: inward, s: side < 2 ? [0.02, 0.01, 0.24] : [0.3, 0.01, 0.02], c: '#d5d5dc' });
    }
    kit.boxes(pads, { metal: 0.95, rough: 0.25 });
    const g = [slab(-1.72, 0.13, 1.72, 0.2, 0, 0.014), slab(-0.31, -1.2, -0.24, 1.2, 0, 0.014), slab(-1.72, -1.2, 1.72, -1.15, 0, 0.014)];
    kit.boxes(g.map((b) => item(b, '#d5d5dc')), { metal: 0.95, rough: 0.25 });
    kit.packets(
      [
        { a: [-1.7, 0.03, 0.165], b: [1.7, 0.03, 0.165], n: 5 },
        { a: [-0.275, 0.03, 1.15], b: [-0.275, 0.03, -1.15], n: 4 },
      ],
      { size: 0.03, speed: 0.5, color: '#ffc94f' },
    );
  },
};
