import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, StageDef, ToggleControl, Vec3 } from '../engine/types';
import { flip, given, LINKS, makeChain, settle } from './chain';
import type { Node, Slot } from './nodes';

/** Widths in steps of one transistor column. The usual cell has 24 transistors, in pairs. */
const BLOCKS = [
  { id: 'in', w: 2, c: '#3d6fc0' },
  { id: 'door1', w: 2, c: '#e0628a' },
  { id: 'keep1', w: 5, c: '#c9781a' },
  { id: 'door2', w: 2, c: '#58c9b0' },
  { id: 'keep2', w: 5, c: '#c9781a' },
  { id: 'out', w: 2, c: '#3d6fc0' },
  { id: 'clock', w: 3, c: '#8a6ad8' },
] as const;
type Id = (typeof BLOCKS)[number]['id'];
export const FLOP_TRANSISTORS = 24;

/** µm. Rows are one gate tall. */
export function flopShape(node: Node) {
  const [R, C] = [node.row, node.gatePitch / 1000];
  const W = BLOCKS.reduce((s, b) => s + b.w, 0) * C;
  const D = R * LINKS;
  return { R, C, W, D, size: Math.max(W * 1.75, D * 1.85) };
}

/** Four flip-flops passing bits along, one place for each tick of the clock. */
export const makeFlop = (slot: Slot): StageDef => {
  const { node } = slot;
  const { R, C, W, D, size } = flopShape(node);
  const h = R * 0.3;
  /** A clock speed typical of the time. */
  const [speed, tick] = node.nm <= 90 ? ['5 GHz', '0.2'] : node.nm <= 250 ? ['500 MHz', '2'] : ['25 MHz', '40'];
  let x = -W / 2;
  const span = Object.fromEntries(BLOCKS.map((b) => {
    const from = x;
    x += b.w * C;
    return [b.id, [from, x] as [number, number]];
  })) as Record<Id, [number, number]>;
  const mid = (id: Id) => (span[id][0] + span[id][1]) / 2;
  const row = (i: number) => (i - (LINKS - 1) / 2) * R;
  const lamp = R * 0.5;
  const [xi, xo] = [-W / 2 - R * 0.95, W / 2 + R * 0.55];
  const each = (id: Id, y = h / 2, tall = h): Box[] => Array.from({ length: LINKS }, (_, i) => [mid(id), y, row(i), span[id][1] - span[id][0], tall, R * 0.86]);
  return {
    id: `${slot.chip}/flop`, parent: slot.parent, anchor: slot.anchor,
    title: 'What a tick of the clock does', short: 'Flip-flops',
    unit: 1e-6, size, model: `flop:${node.id}`, yaw: 0.34, pitch: 0.84, backdrop: ['#4a2f6e', '#0f0819'],
    story:
      `Each row is a flip-flop, which holds one bit until the clock says otherwise. It has two memories with a door in front of each, and the clock never leaves both doors open. So on every tick a bit moves exactly one place, however fast or slow the gates around it are. This is what “${node.nm <= 90 ? 'gigahertz” counts: billions' : 'megahertz” counts: millions'} of these ticks a second. Here one takes three seconds.`,
    facts: [['Transistors in one', `about ${FLOP_TRANSISTORS}`], ['Size of one', `about ${+W.toPrecision(2)} × ${+R.toPrecision(2)} µm`], [`One tick at ${speed}`, `${tick} billionths of a second`]],
    parts: [
      { id: 'input', name: 'Input', toggles: 'input', boxes: [[xi, h / 2, row(0), lamp, h, lamp]], note: 'Click to change it. Nothing happens to the chain until the clock ticks.' },
      { id: 'door1', name: 'First door', boxes: each('door1', h, h * 2), note: 'Two transistors side by side. Open while the clock is low, so the first memory follows the input.' },
      { id: 'keep1', name: 'First memory', boxes: each('keep1'), note: 'Two inverters in a ring, each telling the other what it already is. It keeps its value for as long as the door is shut.' },
      { id: 'door2', name: 'Second door', boxes: each('door2', h, h * 2), note: 'Works the opposite way: open while the clock is high.' },
      { id: 'keep2', name: 'Second memory', boxes: each('keep2'), note: 'What the rest of the chip sees. It changes only at the moment the clock rises.' },
      { id: 'clock', name: 'Clock', boxes: [[mid('clock'), h * 1.1, 0, span.clock[1] - span.clock[0], h * 2.2, D]], note: 'One signal for every flip-flop, repeated inside each one so that it arrives crisp. It never rests, which is why it takes a large share of a chip’s power.' },
    ],
    build(kit) {
      const lit = t.uniformArray(new Array(LINKS * 3).fill(0), 'float');
      const [low, high] = [t.uniform(1), t.uniform(0)];
      kit.boxes([{ p: [0, -h * 0.12, 0], s: [W + R * 3, h * 0.2, D * 1.2] }], { color: '#1d1438', rough: 0.7, edge: 0.2 });
      const cells: BoxItem[] = [];
      for (let i = 0; i < LINKS; i++)
        for (const b of BLOCKS) for (let k = 0; k < b.w; k++) cells.push({ p: [span[b.id][0] + (k + 0.5) * C, h * 0.42, row(i)], s: [C * 0.86, h * (k % 2 ? 0.72 : 0.84), R * 0.86], c: b.c });
      kit.boxes(cells, { metal: 0.35, rough: 0.45, edge: 0.14 });
      kit.boxes(Array.from({ length: LINKS + 1 }, (_, i) => ({ p: [0, h * 0.95, (i - LINKS / 2) * R] as Vec3, s: [W, h * 0.14, R * 0.08] as Vec3, c: i % 2 ? '#ffb84d' : '#8aa8d8' })), { metal: 0.9, rough: 0.3, edge: 0.1 });

      // Wires, one mesh for each kind of signal, one lamp value for each row.
      const y = h * 1.35;
      const fine = R * 0.09;
      const run = (i: number, x0: number, x1: number, up = y): BoxItem => ({ p: [(x0 + x1) / 2, up, row(i)], s: [Math.abs(x1 - x0) + fine, h * 0.2, fine] });
      const cube = (i: number, at: number): BoxItem => ({ p: [at, h * 0.5, row(i)], s: [lamp, h, lamp] });
      const wall = (id: Id) => [span[id][0], span[id][1]];
      const over = h * 3.1;
      const back = (i: number): BoxItem[] => i < LINKS - 1
        // Out at the right, up, back across the top and down into the next row.
        ? [{ p: [xo, (y + over) / 2, row(i)], s: [fine, over - y, fine] }, { p: [xo, over, row(i) + R / 2], s: [fine, h * 0.2, R + fine] }, run(i + 1, xo, xi, over), { p: [xi, (y + over) / 2, row(i + 1)], s: [fine, over - y, fine] }]
        : [cube(i, xo + lamp), cube(i, xo + lamp), cube(i, xo + lamp), cube(i, xo + lamp)];
      const loop = (i: number, id: Id): BoxItem[] => {
        const [a, b] = [span[id][0] + C * 0.6, span[id][1] - C * 0.6];
        const z = R * 0.26;
        return [
          ...[-1, 1].map((s): BoxItem => ({ p: [(a + b) / 2, y, row(i) + s * z], s: [b - a + fine, h * 0.24, fine] })),
          ...[a, b].map((at): BoxItem => ({ p: [at, y, row(i)], s: [fine, h * 0.24, z * 2 + fine] })),
        ];
      };
      const signal = (k: number, color: string, of: (i: number) => BoxItem[]) => {
        const items = Array.from({ length: LINKS }, (_, i) => of(i));
        const on = t.vertexStage(lit.element(t.int(t.instanceIndex).div(items[0].length).add(k * LINKS)));
        kit.boxes(items.flat(), { color: '#8d97ab', metal: 0.7, rough: 0.35, edge: 0.15, glow: t.color(color).mul(on).mul(1.3) });
      };
      signal(0, '#ffd24a', (i) => [i ? run(i, xi, xi + fine) : cube(0, xi), run(i, xi, wall('door1')[0])]);
      signal(1, '#ff8a5c', (i) => [run(i, wall('door1')[1], span.keep1[0] + C * 0.6), ...loop(i, 'keep1'), run(i, span.keep1[1] - C * 0.6, wall('door2')[0])]);
      signal(2, '#8dffb0', (i) => [run(i, wall('door2')[1], span.keep2[0] + C * 0.6), ...loop(i, 'keep2'), run(i, span.keep2[1] - C * 0.6, xo), ...back(i)]);

      // Doors drop into the gap in the wire when shut, and a bridge glows across it when open.
      const doors = (id: 'door1' | 'door2', color: string, open: any) => {
        kit.boxes(Array.from({ length: LINKS }, (_, i) => run(i, ...(wall(id) as [number, number]))), { color: '#2a2140', metal: 0.4, rough: 0.5, edge: 0, glow: t.color(color).mul(open).mul(0.9) });
        return kit.group(() => kit.boxes(Array.from({ length: LINKS }, (_, i) => ({ p: [mid(id), 0, row(i)] as Vec3, s: [C * 0.7, h * 1.1, R * 0.62] as Vec3 })), { color, metal: 0.3, rough: 0.4, edge: 0.4 }));
      };
      const [one, two] = [doors('door1', '#ff7ab0', low), doors('door2', '#58e0c0', high)];
      // The clock comes in along one side and crosses to the doors over the top.
      const spine = (at: number, up: number, color: string, u: any) => kit.boxes([{ p: [at, up, 0], s: [fine * 1.7, h * 0.22, D * 1.08] }, { p: [(at + mid('clock')) / 2, up, D * 0.54], s: [mid('clock') - at + fine, h * 0.22, fine * 1.7] }], { color: '#5d5480', metal: 0.7, rough: 0.35, edge: 0.15, glow: t.color(color).mul(u).mul(1.2) });
      spine(mid('door1'), h * 3.7, '#ff7ab0', low);
      spine(mid('door2'), h * 4.2, '#58e0c0', high);
      kit.boxes([{ p: [mid('clock'), h * 1.6, 0], s: [C * 1.4, h * 1.5, D * 1.1] }], { color: '#8a6ad8', metal: 0.5, rough: 0.35, edge: 0.4, glow: t.color('#b49aff').mul(high).mul(0.8) });

      const chain = makeChain();
      const input: ToggleControl = { id: 'input', kind: 'toggle', label: 'Input', value: true, set: (v) => { input.value = v; auto.value = false; }, readout: () => (chain.clock ? 'Clock high. The first doors are shut and the second are open: each bit has just moved on, and the input is ignored.' : 'Clock low. The first doors are open and each first memory takes in what is before it. The second memories hold still.') };
      const auto: ToggleControl = { id: 'auto', kind: 'toggle', label: 'Feed it bits by itself', value: true, set: (v) => (auto.value = v) };
      const ticking: ToggleControl = { id: 'tick', kind: 'toggle', label: 'Let the clock run', value: true, set: (v) => (ticking.value = v) };
      const sent = [1, 0, 0, 1, 1, 0, 1, 0];
      const shown = new Array(LINKS * 3).fill(0);
      let [clock, turn, up1, up2] = [0, 0, 1, 0];
      return {
        controls: [input, auto, ticking],
        update(dt) {
          if (ticking.value) clock += dt;
          const bit = input.value ? 1 : 0;
          if (clock > 1.5) {
            clock = 0;
            flip(chain, bit);
            // A new bit arrives while the clock is high and nobody is looking.
            if (chain.clock && auto.value) input.value = !!sent[++turn % sent.length];
          }
          settle(chain, input.value ? 1 : 0);
          const e = Math.min(1, dt * 12);
          [given(chain, input.value ? 1 : 0), chain.first, chain.second].forEach((set, k) => set.forEach((v, i) => (shown[k * LINKS + i] += (v - shown[k * LINKS + i]) * e)));
          lit.array.splice(0, shown.length, ...shown);
          up1 += ((chain.clock ? 0 : 1) - up1) * e;
          up2 += ((chain.clock ? 1 : 0) - up2) * e;
          [low.value, high.value] = [up1, up2];
          one.position.y = h * (1.3 + up1 * 1.05);
          two.position.y = h * (1.3 + up2 * 1.05);
        },
      };
    },
  };
};
