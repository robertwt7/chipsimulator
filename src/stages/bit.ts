import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, Part, StageDef, ToggleControl, Vec3 } from '../engine/types';
import { familiar } from './familiar';
import type { Node, Slot } from './nodes';
import { bodyBoxes, finHeight, gaa } from './shared';

/** One bit's footprint in nm: two gates long, and as wide as its published area then makes it. */
export function bitShape(node: Node): { D: number; W: number } {
  const area = node.sram * 1e6;
  // Older cells are longer than two gates; past this shape the picture would be a thin strip.
  const W = Math.min(area / (2 * node.gatePitch), Math.sqrt(area * 2.6));
  return { D: area / W, W };
}
export const bitSize = (node: Node) => {
  const { D, W } = bitShape(node);
  return (D * 3 + W) * 0.86;
};

/** Heights of the layers in nm, drawn taller than life where they would be too flat to see. */
function layers(node: Node, D: number) {
  const body = node.kind === 'planar' ? D * 0.04 : node.kind === 'finfet' ? finHeight(node) : gaa(node).epiTop;
  const real = node.kind === 'planar' ? node.flat!.gateH : node.kind === 'finfet' ? body + 20 : gaa(node).gateTop;
  const gate = Math.max(real, D * 0.22);
  return { body, gate, stretch: gate / real, local: gate + D * 0.1, m1: gate + D * 0.5, m2: gate + D * 0.85, th: D * 0.07 };
}

const N = '#3fb394';
const P = '#e08a4c';

/** Six transistors that hold one bit, among their neighbours. x runs along the current, z along the word line. */
export const makeBit = (slot: Slot, alone = false): StageDef => {
  const { node } = slot;
  const { D, W } = bitShape(node);
  const h = layers(node, D);
  const cmos = !node.flat || node.flat.logic === 'cmos';
  const pOnly = node.flat?.logic === 'pmos';
  const L = Math.min(node.gateLength, D * 0.16);
  const [wn, wp] = node.kind === 'finfet' ? [node.body, node.body] : [W * 0.17, W * 0.09];
  const metal = node.flat?.metal === 'aluminium' ? '#dfe3ea' : '#ee9a4e';
  /** Box from fractions of the cell: v along the current, u across it, then heights in nm. */
  const at = (v0: number, v1: number, u0: number, u1: number, y0: number, y1: number): Box => [((v0 + v1) / 2) * D, (y0 + y1) / 2, ((u0 + u1) / 2) * W, Math.abs(v1 - v0) * D, y1 - y0, Math.abs(u1 - u0) * W];
  const l = L / D / 2;
  const [n, p] = [wn / W / 2, wp / W / 2];
  const G = { left: at(-0.25 - l, -0.25 + l, -0.46, 0.16, 0, h.gate), right: at(0.25 - l, 0.25 + l, -0.16, 0.46, 0, h.gate) };
  const access = [at(0.25 - l, 0.25 + l, -0.5, -0.26, 0, h.gate), at(-0.25 - l, -0.25 + l, 0.26, 0.5, 0, h.gate)];
  const strap = 0.07;
  const node0 = [at(-strap, strap, -0.38, -0.08, h.gate, h.local + h.th), at(-0.03, 0.27, -0.15, -0.09, h.gate, h.local + h.th)];
  const node1 = [at(-strap, strap, 0.08, 0.38, h.gate, h.local + h.th), at(-0.27, 0.03, 0.09, 0.15, h.gate, h.local + h.th)];
  const lines = {
    bit: [at(-1.5, 1.5, -0.3, -0.25, h.m1, h.m1 + h.th), at(-1.5, 1.5, 0.25, 0.3, h.m1, h.m1 + h.th)],
    vdd: [at(-1.5, 1.5, -0.035, 0.035, h.m1, h.m1 + h.th)],
    gnd: [at(-1.5, 1.5, -0.5, -0.46, h.m1, h.m1 + h.th), at(-1.5, 1.5, 0.46, 0.5, h.m1, h.m1 + h.th)],
    word: [at(-0.06, 0.06, -0.5, 0.5, h.m2, h.m2 + h.th)],
  };
  const channel = (v: number, u: number, w: number) => at(v - l * 1.6, v + l * 1.6, u - w * 1.6, u + w * 1.6, 0, h.gate);
  const S = bitSize(node);
  const thing = familiar(S * 1e-9, 1e-9, [D * 0.7, -D * 0.3, W * 0.95]);
  const parts: Part[] = [
    { id: 'q', name: 'The bit', toggles: 'bit', boxes: node0, note: 'This short wire is what remembers. High means 1, low means 0. It drives the gate of the pair opposite, and they drive it back. Click to write the other value.' },
    { id: 'qb', name: 'Its opposite', boxes: node1, note: 'Always the reverse of the bit. Each side holds the other in place, so the value stays as long as the power is on.' },
    { id: 'access', name: 'Access transistor', boxes: access, note: 'One on each side. They stay off until the word line rises, then connect the bit to the bit lines so it can be read or written.' },
    { id: 'down', name: 'Pull-down', boxes: [channel(-0.25, -0.36, Math.max(n, 0.05)), channel(0.25, 0.36, Math.max(n, 0.05))], note: 'Holds its side at 0. It has to win against the access transistor during a read, or looking at the bit would change it.' },
    { id: 'up', name: cmos ? 'Pull-up' : 'Load', boxes: [channel(-0.25, -0.12, Math.max(p, 0.03)), channel(0.25, 0.12, Math.max(p, 0.03))], note: cmos ? 'Holds its side at 1. It is the weakest of the six, so that a write can overpower it.' : 'Stands in for a resistor and holds its side at 1. It never switches off, so every bit draws a little current all the time.' },
    { id: 'word', name: 'Word line', boxes: lines.word, note: 'Runs across the whole row. Raising it opens every cell in the row at once.' },
    { id: 'bitline', name: 'Bit lines', boxes: lines.bit, note: 'A pair that runs down the column. To read, both start high and the cell pulls one of them down slightly. An amplifier at the end sees which.' },
    { id: 'power', name: 'Power', label: false, boxes: lines.vdd, note: `The supply, ${pOnly ? '−' : ''}${node.volts} V.` },
    { id: 'ground', name: 'Ground', label: false, boxes: lines.gnd, note: 'Shared with the cells on either side.' },
    thing.part,
  ];
  return {
    id: `${slot.chip}/bit`,
    parent: slot.parent,
    title: 'Six transistors that remember',
    short: 'One bit',
    unit: 1e-9,
    size: S,
    model: `bit:${node.id}`,
    anchor: slot.anchor,
    focus: [0, h.gate * 0.6, 0],
    yaw: 0.8,
    pitch: 0.78,
    backdrop: ['#3a2f86', '#0c0a24'],
    story: `${alone ? 'This is one bit of the chip' : 'This is one bit of the memory built in among the logic'}, between the cells above and below it in its column. Two inverters are joined in a loop, each holding the other in place. That takes four transistors, and two more let the outside world in. Caches and other fast memory on a chip are large grids of these.${node.kind === 'finfet' ? ' This is the densest version, with a single fin for each transistor.' : ''}${h.stretch > 1.3 ? ` Heights are stretched about ${+h.stretch.toPrecision(2)} times.` : ''} The arrangement is the usual one for small cells, simplified, and not traced from this chip.`,
    facts: [['Transistors', '6'], ['Area', `about ${node.sram.toLocaleString('en-US', { maximumSignificantDigits: 4 })} µm²`], ['Same area of logic', `about ${+(node.sram * node.density).toPrecision(2)} transistors`]],
    parts,
    build(kit) {
      const q = t.uniform(1);
      const nq = t.uniform(0);
      const word = t.uniform(0);
      const live = t.uniform(1);
      const lineA = t.uniform(1);
      const lineB = t.uniform(1);
      const box = ([x, y, z, a, b, c]: Box, color?: string): BoxItem => ({ p: [x, y, z], s: [a, b, c], c: color });
      /** Neighbours are mirror images, so that they can share contacts at the edges. */
      const all = (make: Box[], columns = [-1, 0, 1]): Box[] => columns.flatMap((j) => make.map(([x, y, z, ...s]): Box => [(j ? -x : x) + j * D, y, z, ...s]));

      const deep = D * 0.3;
      kit.boxes([box([0, -deep / 2 - D * 0.02, 0, D * 3, deep, W * 1.08])], { color: '#8fb4cc', rough: 0.35, edge: 0.15 });

      // Silicon. The n-type strips run on from cell to cell; the p-type ones stop inside each.
      const strips = (u: number, w: number, a: number, b: number): Box[] => {
        const [x0, x1, z] = [a * D, b * D, u * W];
        if (node.kind === 'planar') return [[(x0 + x1) / 2, h.body / 2 - D * 0.01, z, x1 - x0, h.body, w]];
        if (node.kind === 'finfet') return [[(x0 + x1) / 2, h.body / 2, z, x1 - x0, h.body, w]];
        return bodyBoxes(node, x0, x1, z, w) as Box[];
      };
      const nType = all([...strips(-0.36, wn, -0.5, 0.5), ...strips(0.36, wn, -0.5, 0.5)]);
      const pType = all([...strips(-0.12, wp, -0.5, 0.13), ...strips(0.12, wp, -0.13, 0.5)]);
      const lower = cmos ? P : pOnly ? P : N;
      kit.boxes([...nType.map((b) => box(b, pOnly ? P : N)), ...pType.map((b) => box(b, lower))], { metal: 0.3, rough: 0.4, edge: 0.3 });

      const gateColor = node.kind !== 'planar' || node.flat!.highK ? '#8f78c8' : '#b0584a';
      kit.boxes(all([G.left, G.right, ...access], [-1, 1]).map((b) => box(b)), { color: gateColor, opacity: 0.3 });
      const on = (k: unknown, c = '#ffb52e') => t.color(c).mul(k as number).mul(0.75);
      kit.boxes([box(G.left)], { color: gateColor, metal: 0.3, rough: 0.45, opacity: 0.8, glow: on(nq) });
      kit.boxes([box(G.right)], { color: gateColor, metal: 0.3, rough: 0.45, opacity: 0.8, glow: on(q) });
      kit.boxes(access.map((b) => box(b)), { color: gateColor, metal: 0.3, rough: 0.45, opacity: 0.8, glow: on(word, '#5ec8ff') });

      const tungsten = { color: '#aeb6c6', metal: 0.85, rough: 0.35, edge: 0.2 };
      kit.boxes(node0.map((b) => box(b)), { ...tungsten, glow: on(q).mul(1.4) });
      kit.boxes(node1.map((b) => box(b)), { ...tungsten, glow: on(nq).mul(1.4) });

      // Contacts on the edges, each shared by the two cells that meet there.
      const c = 0.05;
      const tall = (v: number, u0: number, u1: number) => at(v - c, v + c, u0, u1, h.body, h.m1);
      kit.boxes([tall(0.5, -0.4, -0.25), tall(-0.5, 0.25, 0.4), tall(-0.5, -0.5, -0.32), tall(0.5, 0.32, 0.5), tall(-0.5, -0.15, -0.03), tall(0.5, 0.03, 0.15), at(0.25 - c, 0.25 + c, -0.5, -0.46, h.gate, h.m1), at(-0.25 - c, -0.25 + c, 0.46, 0.5, h.gate, h.m1)].map((b) => box(b)), tungsten);

      const wires = kit.group(() => {
        const line = { metal: 0.92, rough: 0.3, edge: 0.2, opacity: 0.8 };
        kit.boxes([...lines.vdd.map((b) => box(b, '#ffb84d')), ...lines.gnd.map((b) => box(b, '#8aa8d8'))], line);
        kit.boxes([box(lines.bit[0])], { ...line, color: metal, glow: on(lineA) });
        kit.boxes([box(lines.bit[1])], { ...line, color: metal, glow: on(lineB) });
        kit.boxes([box(lines.word[0])], { ...line, color: metal, glow: on(word, '#5ec8ff').mul(1.6) });
      });
      thing.draw(kit);

      const size = W * 0.011;
      const lane = (v0: number, v1: number, u: number): Box => at(v0, v1, u - Math.max(n, 0.02), u + Math.max(n, 0.02), h.body * 0.3, h.body * 0.9 + size * 2);
      const left = kit.carriers([lane(0, 0.5, -0.36)], 26, { size, color: '#7ee8ff' });
      const right = kit.carriers([lane(-0.5, 0, 0.36)], 26, { size, color: '#7ee8ff' });

      let value = 1;
      let busy = 0;
      let clock = 0;
      let writing = false;
      const open = (write: boolean) => {
        busy = 1;
        writing = write;
      };
      const bit: ToggleControl = {
        id: 'bit', kind: 'toggle', label: 'Bit is 1', value: true,
        set: (v) => {
          bit.value = v;
          if (!power.value) return;
          value = v ? 1 : 0;
          open(true);
        },
        readout: () => {
          if (!power.value) return 'No power. The two sides have drained away, and the bit is gone.';
          if (busy > 0.25) return writing ? `Writing a ${value}. The bit lines force both sides over.` : `Reading. One bit line dips, so this is a ${value}.`;
          return `Holding a ${value}. The word line is off and nothing can reach it.`;
        },
      };
      const power: ToggleControl = {
        id: 'power', kind: 'toggle', label: 'Power', value: true,
        set: (v) => {
          power.value = v;
          if (!v) return;
          // It wakes up in whichever state its slightly uneven transistors favour.
          value = kit.rand() > 0.5 ? 1 : 0;
          bit.value = value === 1;
        },
      };
      const auto: ToggleControl = { id: 'auto', kind: 'toggle', label: 'Read and write by itself', value: true, set: (v) => (auto.value = v) };
      const wired: ToggleControl = {
        id: 'wires', kind: 'toggle', label: 'Show the wires above', value: true,
        set: (v) => {
          wired.value = v;
          wires.visible = v;
        },
      };
      let turn = 0;
      return {
        controls: [bit, power, auto, wired],
        hides: (part) => !wired.value && ['word', 'bitline', 'power', 'ground'].includes(part.id),
        update(dt) {
          if (auto.value && power.value && (clock += dt) > 2.8) {
            clock = 0;
            // Two reads, then a write.
            if (++turn % 3 === 0) bit.set(!bit.value);
            else open(false);
          }
          busy = Math.max(0, busy - dt * 0.7);
          const e = Math.min(1, dt * 8);
          const active = busy > 0.25 && power.value ? 1 : 0;
          const to = (u: { value: number }, v: number, k = e) => (u.value += (v - u.value) * k);
          to(live, power.value ? 1 : 0);
          to(word, active);
          to(q, power.value ? value : 0);
          to(nq, power.value ? 1 - value : 0);
          const dip = writing ? 0 : 0.45;
          to(lineA, power.value ? (active && !value ? dip : 1) * 0.7 : 0);
          to(lineB, power.value ? (active && value ? dip : 1) * 0.7 : 0);
          left.density.value = active * (value && !writing ? 0.15 : 1);
          right.density.value = active * (value || writing ? 1 : 0.15);
          left.phase.value += dt * 0.6;
          right.phase.value += dt * 0.6;
        },
      };
    },
  };
};

/** Middle of the bit nearest to `at`, clear of the gap after every 33rd column. The corner is where the grid starts. */
export function bitSpot(node: Node, corner: [number, number], at: [number, number]): Vec3 {
  const { D, W } = bitShape(node);
  const [dx, dz] = [D / 1000, W / 1000];
  let col = Math.floor((at[0] - corner[0]) / dx);
  while (col > 0 && (col % 33 === 0 || col % 33 > 30)) col--;
  const row = Math.floor((at[1] - corner[1]) / dz);
  return [corner[0] + (Math.max(col, 0) + 0.5) * dx, 0, corner[1] + (row + 0.5) * dz];
}
