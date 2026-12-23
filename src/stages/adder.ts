import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, Part, RangeControl, StageDef, ToggleControl } from '../engine/types';
import type { Node, Slot } from './nodes';

const BITS = 8;
/** Gate widths in steps of one transistor column. */
const GATES = [
  { id: 'xor1', name: 'First XOR', w: 9, c: '#1a8a8f' },
  { id: 'and1', name: 'First AND', w: 5, c: '#1f5fb0' },
  { id: 'xor2', name: 'Second XOR', w: 9, c: '#1a8a8f' },
  { id: 'and2', name: 'Second AND', w: 5, c: '#1f5fb0' },
  { id: 'or', name: 'OR', w: 5, c: '#c9781a' },
] as const;
type Wire = 'a' | 'b' | 'p' | 'g' | 's' | 'h' | 'c';
const WIRES: Wire[] = ['a', 'b', 'p', 'g', 's', 'h', 'c'];

/** µm. Rows are one gate tall, and there is one row for each bit. */
export function adderShape(node: Node) {
  const [R, C] = [node.row, node.gatePitch / 1000];
  const W = GATES.reduce((s, g) => s + g.w, 0) * C;
  const D = R * BITS;
  return { R, C, W, D, size: Math.max(W * 1.9, D * 1.75) };
}

/** Eight one-bit adders in a column, worked out gate by gate as you watch. */
export const makeAdder = (slot: Slot): StageDef => {
  const { node } = slot;
  const { R, C, W, D, size } = adderShape(node);
  const h = R * 0.3;
  const side = W * 0.2;
  let x = -W / 2;
  const span = Object.fromEntries(GATES.map((g) => {
    const from = x;
    x += g.w * C;
    return [g.id, [from, x] as [number, number]];
  })) as Record<(typeof GATES)[number]['id'], [number, number]>;
  const mid = (id: keyof typeof span) => (span[id][0] + span[id][1]) / 2;
  /** Bit 0 is nearest, so the carry runs away from the viewer. */
  const row = (bit: number) => D / 2 - (bit + 0.5) * R;
  const lamp = R * 0.52;
  const [xa, xb, xs] = [-W / 2 - side * 1.9, -W / 2 - side * 0.9, W / 2 + side * 1.25];
  const xc = W / 2 + side * 0.35;
  const all = (g: (typeof GATES)[number]): Box[] => Array.from({ length: BITS }, (_, i) => [mid(g.id), h / 2, row(i), g.w * C, h, R * 0.86]);
  const parts: Part[] = [
    { id: 'a', name: 'First number', boxes: [[xa, h / 2, 0, lamp, h, D]], note: 'Eight bits, lit where the bit is 1. The nearest is worth 1, the next 2, then 4, and so on up to 128.' },
    { id: 'b', name: 'Second number', boxes: [[xb, h / 2, 0, lamp, h, D]], note: 'Written the same way.' },
    { id: 'xor1', name: 'XOR', boxes: [...all(GATES[0]), ...all(GATES[2])], note: 'Gives 1 when its two inputs differ. Two of them in a row work out the digit: this bit of the first number, this bit of the second, and whatever was carried in.' },
    { id: 'and1', name: 'AND', boxes: [...all(GATES[1]), ...all(GATES[3])], note: 'Gives 1 only when both inputs are 1. That is when there is something to carry.' },
    { id: 'or', name: 'OR', boxes: all(GATES[4]), note: 'Gives 1 if either AND did. Its output is the carry, which goes to the next bit.' },
    { id: 'carry', name: 'Carry', boxes: [[xc, h * 2, 0, side * 0.3, h * 0.6, D]], note: 'The “carry the one” of school arithmetic. Each bit has to wait for the one before it, so a wrong answer stands for a moment until the carry has run the whole length.' },
    { id: 's', name: 'Sum', boxes: [[xs, h / 2, -R / 2, lamp, h, D + R]], note: 'The answer, one bit longer than the numbers that went in.' },
  ];
  return {
    id: `${slot.chip}/adder`, parent: slot.parent, anchor: slot.anchor,
    title: 'Gates that add', short: 'An adder',
    unit: 1e-6, size, model: `adder:${node.id}`, focus: [0, 0, 0], yaw: 0.36, pitch: 0.86, backdrop: ['#234a6e', '#08131f'],
    story: 'This is where a chip does arithmetic. Each row adds one bit, with five gates. Nothing in here knows what a number is: every gate only looks at its own two wires. Change a number and watch the carry run along the rows. It is slowed down a great deal. Real processors add 64 bits at once and use extra gates to work out the carries ahead of time.',
    facts: [['Gates', String(BITS * GATES.length)], ['Transistors', `about ${BITS * 38}`], ['Size', `about ${+W.toPrecision(2)} × ${+D.toPrecision(2)} µm`]],
    parts,
    build(kit) {
      const values = t.uniformArray(new Array(WIRES.length * BITS).fill(0), 'float');
      kit.boxes([{ p: [0, -h * 0.12, 0], s: [W + side * 5, h * 0.2, D * 1.14] }], { color: '#141a3c', rough: 0.7, edge: 0.2 });

      const cells: BoxItem[] = [];
      for (let i = 0; i < BITS; i++) for (const g of GATES) for (let k = 0; k < g.w; k++) cells.push({ p: [span[g.id][0] + (k + 0.5) * C, h / 2 - (k % 2 ? h * 0.06 : 0), row(i)], s: [C * (k ? 0.94 : 0.8), h * (k % 2 ? 0.88 : 1), R * 0.86], c: g.c });
      kit.boxes(cells, { metal: 0.35, rough: 0.45, edge: 0.14 });
      const rails: BoxItem[] = Array.from({ length: BITS + 1 }, (_, i) => ({ p: [0, h * 1.12, D / 2 - i * R], s: [W, h * 0.16, R * 0.08], c: i % 2 ? '#ffb84d' : '#8aa8d8' }));
      kit.boxes(rails, { metal: 0.9, rough: 0.3, edge: 0.1 });

      // Wires. Everything that belongs to one signal lights up with it.
      const y = h * 1.55;
      const fine = R * 0.075;
      const run = (bit: number, x0: number, x1: number, v: number): BoxItem => ({ p: [(x0 + x1) / 2, y, row(bit) + v * R], s: [Math.abs(x1 - x0) + fine, h * 0.2, fine] });
      const drop = (bit: number, at: number, v: number): BoxItem => ({ p: [at, h * 1.2, row(bit) + v * R], s: [fine, h * 0.8, fine] });
      const cube = (bit: number, at: number): BoxItem => ({ p: [at, h * 0.6, row(bit)], s: [lamp, h * 1.2, lamp] });
      const of: Record<Wire, (bit: number) => BoxItem[]> = {
        a: (i) => [cube(i, xa), run(i, xa, mid('and1') - C, -0.3), drop(i, mid('xor1') - C * 2, -0.3), drop(i, mid('and1') - C, -0.3)],
        b: (i) => [cube(i, xb), run(i, xb, mid('and1') + C, 0.3), drop(i, mid('xor1') + C * 2, 0.3), drop(i, mid('and1') + C, 0.3)],
        p: (i) => [run(i, mid('xor1'), mid('and2') - C, 0), drop(i, mid('xor1'), 0), drop(i, mid('xor2') - C * 2, 0), drop(i, mid('and2') - C, 0)],
        g: (i) => [run(i, mid('and1'), mid('or') - C, 0.16), drop(i, mid('and1'), 0.16), drop(i, mid('or') - C, 0.16)],
        h: (i) => [run(i, mid('and2'), mid('or') + C, -0.14), drop(i, mid('and2'), -0.14), drop(i, mid('or') + C, -0.14)],
        s: (i) => [cube(i, xs), run(i, mid('xor2') + C * 2, xs, 0.3), drop(i, mid('xor2') + C * 2, 0.3)],
        // The carry out of a bit crosses to the next row, and the last one becomes the ninth bit of the answer.
        c: (i) => [
          run(i, mid('or'), xc, 0), drop(i, mid('or'), 0),
          { p: [xc, h * 2, row(i) - R * 0.34], s: [fine * 1.6, h * 0.5, R * 0.72] },
          i < BITS - 1 ? run(i + 1, mid('xor2') + C, xc, 0.36) : run(i + 1, xc, xs, 0.32),
          i < BITS - 1 ? drop(i + 1, mid('and2') + C, 0.36) : cube(i + 1, xs),
        ],
      };
      WIRES.forEach((w, k) => {
        const items = Array.from({ length: BITS }, (_, i) => of[w](i));
        const each = items[0].length;
        const on = t.vertexStage(values.element(t.int(t.instanceIndex).div(each).add(k * BITS)));
        const color = w === 'c' ? '#ff7a4d' : w === 's' ? '#8dffb0' : '#ffd24a';
        kit.boxes(items.flat(), { color: '#8d97ab', metal: 0.7, rough: 0.35, edge: 0.15, glow: t.color(color).mul(on).mul(1.25) });
      });

      // One tick is one gate's delay.
      const now = Object.fromEntries(WIRES.map((w) => [w, new Array(BITS).fill(0)])) as Record<Wire, number[]>;
      const tick = () => {
        const was = structuredClone(now);
        for (let i = 0; i < BITS; i++) {
          now.a[i] = (first.value >> i) & 1;
          now.b[i] = (second.value >> i) & 1;
          const carry = i ? was.c[i - 1] : 0;
          now.p[i] = was.a[i] ^ was.b[i];
          now.g[i] = was.a[i] & was.b[i];
          now.s[i] = was.p[i] ^ carry;
          now.h[i] = was.p[i] & carry;
          now.c[i] = was.g[i] | was.h[i];
        }
      };
      const sum = () => now.s.reduce((v, bit, i) => v + (bit << i), now.c[BITS - 1] << BITS);
      const number = (id: string, label: string, value: number): RangeControl => ({ id, kind: 'range', label, min: 0, max: 255, step: 1, value, format: String, set: () => {} });
      const first = number('first', 'First number', 85);
      const second = number('second', 'Second number', 42);
      first.set = (v) => void (first.value = Math.round(v));
      second.set = (v) => void (second.value = Math.round(v));
      second.readout = () => {
        const [got, right] = [sum(), first.value + second.value];
        return `${first.value} + ${second.value} = ${got}${got === right ? '' : ', still working'}`;
      };
      const auto: ToggleControl = { id: 'auto', kind: 'toggle', label: 'Change the numbers by itself', value: true, set: (v) => (auto.value = v) };
      // The last one sends a carry through every bit.
      const sums = [[85, 42], [127, 1], [200, 100], [19, 23], [255, 1]];
      let [clock, hold, turn] = [0, 0, 0];
      const shown = new Array(WIRES.length * BITS).fill(0);
      return {
        controls: [first, second, auto],
        update(dt) {
          clock += dt;
          if (clock > 0.16) {
            clock = 0;
            tick();
          }
          if (auto.value && (hold += dt) > 6) {
            hold = 0;
            [first.value, second.value] = sums[++turn % sums.length];
          }
          const e = Math.min(1, dt * 14);
          WIRES.forEach((w, k) => now[w].forEach((v, i) => (shown[k * BITS + i] += (v - shown[k * BITS + i]) * e)));
          values.array.splice(0, shown.length, ...shown);
        },
      };
    },
  };
};
