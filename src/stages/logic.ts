import { hash21, perBox, tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, StageDef } from '../engine/types';
import { adderShape } from './adder';
import { bitShape, bitSpot } from './bit';
import { familiar } from './familiar';
import { floorsShape, hasFloors } from './floors';
import { flopShape } from './flop';
import type { Node, Slot } from './nodes';

/** Older, taller rows need a wider view. 1 is a modern process, 30 µm across. */
const scaleOf = (node: Node) => (node.flat ? (node.row * 40) / 30 : 1);
export const logicSize = (node: Node) => 30 * scaleOf(node);
/** The block of memory among the gates, µm. */
const sramAt = (node: Node) => {
  const K = scaleOf(node);
  return { x0: 3 * K, x1: 11 * K, z0: -10 * K, z1: -K };
};
/** Where to go in to see one bit of it. */
export const bitDoor = (node: Node) => {
  const { x0, z0 } = sramAt(node);
  // Midway between two of the rails that cross the array.
  return bitSpot(node, [x0, z0], [6 * scaleOf(node), -5.5 * scaleOf(node)]);
};
/** Middle of the core sample that shows every layer. */
export const floorsDoor = (node: Node): [number, number, number] => {
  const { T, below } = floorsShape(node);
  const K = scaleOf(node);
  // Old stacks are low next to their gates, and would hide behind the hair at the front.
  const [x, z] = K > 1.5 ? [-7, -6] : [-9.5, 1.5];
  return [x * K, T / 2000 - below / 1000, z * K];
};
/** Where the adder sits among the gates. */
export const adderDoor = (node: Node): [number, number, number] => [2.5 * scaleOf(node), 0, 6.5 * scaleOf(node)];
/** Chips with only one kind of transistor held bits in other ways, so they do without this stage. */
export const hasFlop = (node: Node) => !node.flat || node.flat.logic === 'cmos';
export const flopDoor = (node: Node): [number, number, number] => [-3.5 * scaleOf(node), 0, -3 * scaleOf(node)];
const KINDS: { c: string; w: [number, number]; p: number }[] = [
  { c: '#1f5fb0', w: [3, 6], p: 0.46 }, // simple gates
  { c: '#c9781a', w: [14, 22], p: 0.09 }, // flip-flops
  { c: '#1a8a8f', w: [6, 12], p: 0.25 }, // complex gates
  { c: '#1b2050', w: [2, 5], p: 0.2 }, // filler
];

export const makeLogic = (slot: Slot): StageDef => {
  const { node } = slot;
  const ROW = node.row;
  const K = scaleOf(node);
  const HALF = 22 * K;
  const SRAM = sramAt(node);
  const bitW = bitShape(node).D / 1000;
  const bitD = bitShape(node).W / 1000;
  const thing = familiar(30e-6 * K, 1e-6, [-5.5 * K, 0.1 * K, 5.5 * K], K === 1 ? 'It covers thousands of transistors.' : '');
  if (K === 1) thing.part.facts = [['Transistors beneath it', `about ${(Math.round((44.2 * node.density) / 100) * 100).toLocaleString('en-US')}`]];
  const dense = node.density >= 1;
  const CPP = node.gatePitch / 1000;
  const sum = adderShape(node);
  const add = adderDoor(node);
  const flop = hasFlop(node) ? { ...flopShape(node), at: flopDoor(node) } : null;
  const shape = hasFloors(node) ? floorsShape(node) : null;
  const tower = shape && { at: floorsDoor(node), T: shape.T / 1000, side: shape.side / 1000 };
  return {
  id: `${slot.chip}/logic`,
  parent: slot.parent,
  title: 'A sea of logic gates',
  short: 'Logic gates',
  unit: 1e-6,
  size: logicSize(node),
  model: `logic:${node.id}`,
  anchor: slot.anchor,
  yaw: 0.55,
  pitch: 0.72,
  backdrop: ['#2b3584', '#090c26'],
  mainChild: `${slot.chip}/wires`,
  story:
    'Software chose the position of every one of these blocks. Each is a logic gate or a one-bit memory, all the same height so they can sit in rows and share power. The flashes are gates switching. We have lifted off the wiring above; on a real chip you would see only metal from here.',
  facts: [['Row height', `about ${+ROW.toPrecision(3)} µm`], [dense ? 'Transistors per µm²' : 'Transistors per mm²', `about ${dense ? node.density : Math.round(node.density * 1e6).toLocaleString('en-US')}`], ...(K === 1 ? [['Green light, one wave', '0.55 µm, wider than most gates'] as [string, string]] : [])],
  parts: [
    { id: 'spot', name: 'Wiring', enter: `${slot.chip}/wires`, boxes: [[0, 0.5 * K, 0, 1.7 * K, 0.85 * K, 1.7 * K]], note: 'Go here to put the metal back and see how these gates are joined together.' },
    { id: 'sram', name: 'SRAM array', enter: `${slot.chip}/bit`, boxes: [[7 * K, 0.06 * K, -5.5 * K, 8 * K, 0.12 * K, 9 * K]], note: 'Memory built from ordinary transistors, six per bit. It shrinks far more slowly than logic does, so newer chips spend more of their area on it. Go in to see how six transistors can remember.', facts: [['One bit', `about ${node.sram} µm²`]] },
    { id: 'adder', name: 'An adder', enter: `${slot.chip}/adder`, boxes: [[add[0], 0.06 * K, add[2], sum.W, 0.12 * K, sum.D]], note: 'Forty gates that add two numbers. Go in to work it yourself.' },
    ...(flop ? [{ id: 'flop', name: 'Flip-flops', enter: `${slot.chip}/flop`, boxes: [[flop.at[0], 0.06 * K, flop.at[2], flop.W, 0.12 * K, flop.D]] as Box[], note: 'Four of the one-bit memories that move everything along in step with the clock. Go in to watch a tick.' }] : []),
    ...(tower ? [{ id: 'floors', name: 'Every layer', enter: `${slot.chip}/floors`, boxes: [[tower.at[0], tower.at[1], tower.at[2], tower.side, tower.T, tower.side]] as Box[], note: 'A core sample through the whole thickness of the chip, wiring and all. Go in to see each layer.' }] : []),
    thing.part,
  ],
  *build(kit) {
    kit.boxes([{ p: [0, -0.02 * K, 0], s: [HALF * 2, 0.03 * K, HALF * 2] }], { color: '#141a3c', rough: 0.7, edge: 0 });
    const cells: BoxItem[] = [];
    for (let r = 0, z = -HALF; z < HALF; z += ROW, r++) {
      if (r % 16 === 0) yield;
      for (let x = -HALF; x < HALF; ) {
        let q = kit.rand();
        const k = KINDS.find((d) => (q -= d.p) < 0) ?? KINDS[0];
        const w = Math.round(k.w[0] + kit.rand() * (k.w[1] - k.w[0])) * CPP;
        const cx = x + w / 2;
        x += w;
        if (cx > SRAM.x0 - 0.3 * K && cx < SRAM.x1 + 0.3 * K && z > SRAM.z0 - ROW && z < SRAM.z1 + ROW) continue;
        if (Math.abs(cx - add[0]) < sum.W / 2 + w / 2 && Math.abs(z - add[2]) < sum.D / 2) continue;
        if (flop && Math.abs(cx - flop.at[0]) < flop.W / 2 + w / 2 && Math.abs(z - flop.at[2]) < flop.D / 2) continue;
        const h = (0.05 + kit.rand() * 0.05) * K;
        cells.push({ p: [cx, h / 2, z], s: [w * 0.93, h, ROW * 0.86], c: k.c });
      }
    }
    yield;
    const seed = t.attribute('aSeed', 'float');
    const beat = kit.time.mul(0.9).add(seed.mul(0.3));
    const fires = t.step(0.86, hash21(t.vec2(seed.mul(313), t.floor(beat))));
    const flash = perBox(t.exp(t.fract(beat).mul(-5)).mul(fires));
    kit.boxes(cells, { metal: 0.35, rough: 0.45, edge: 0.12, glow: t.color('#ffd98a').mul(flash).mul(1.7) });

    yield;
    const adds: BoxItem[] = Array.from({ length: 40 }, (_, i) => ({ p: [add[0] + ((i % 5) - 2) * (sum.W / 5), 0.05 * K, add[2] + (Math.floor(i / 5) - 3.5) * sum.R], s: [(sum.W / 5) * 0.92, 0.1 * K, sum.R * 0.84] }));
    kit.boxes(adds, { color: '#ffb03a', metal: 0.4, rough: 0.4, edge: 0.12, glow: t.color('#ffd98a').mul(flash).mul(0.6) });

    yield;
    if (flop) {
      const steps: BoxItem[] = Array.from({ length: 4 }, (_, i) => ({ p: [flop.at[0], 0.05 * K, flop.at[2] + (i - 1.5) * flop.R], s: [flop.W * 0.97, 0.1 * K, flop.R * 0.84] }));
      kit.boxes(steps, { color: '#a98cf0', metal: 0.4, rough: 0.4, edge: 0.3, glow: t.color('#b49aff').mul(t.step(0.5, t.fract(kit.time.mul(0.33)))).mul(0.35) });
    }

    yield;
    const bits: BoxItem[] = [];
    for (let x = SRAM.x0, i = 0; x < SRAM.x1; x += bitW, i++)
      for (let z = SRAM.z0; z < SRAM.z1; z += bitD) if (i % 33 !== 32) bits.push({ p: [x + bitW / 2, 0.05 * K, z + bitD / 2], s: [bitW * 0.84, 0.09 * K, bitD * 0.88], c: '#4b3fb5' });
    yield;
    const read = t.oneMinus(t.smoothstep(0, 0.25 * K, t.abs(t.positionLocal.z.sub(t.fract(kit.time.mul(0.21)).mul(9 * K).sub(10 * K)))));
    kit.boxes(bits, { metal: 0.4, rough: 0.4, edge: 0.12, glow: t.color('#b7a4ff').mul(read).mul(1.3) });
    yield;
    const aluminium = node.flat?.metal === 'aluminium';
    const rails: BoxItem[] = [];
    for (let x = -20; x <= 20; x += 4) if (Math.abs(x) > 1) rails.push({ p: [x * K, 0.13 * K, 0], s: [0.09 * K, 0.03 * K, HALF * 2], c: aluminium ? '#cfd4dc' : '#e0a060' });
    kit.boxes(rails, { metal: 0.95, rough: 0.3, edge: 0.1 });

    yield;
    // A stub of the wiring that the next stage shows in full.
    kit.boxes([0, 1, 2, 3, 4].map((k) => ({ p: [-k * 0.09 * K, (0.16 + k * 0.17) * K, -k * 0.09 * K], s: [(1.6 - k * 0.2) * K, 0.09 * K, (1.6 - k * 0.2) * K], c: k % 2 ? '#e9a24c' : '#d8745c' })), { metal: 0.95, rough: 0.3, glow: t.color('#ff9a3c', 0.25) });

    if (tower) {
      const band = t.sin(t.positionLocal.y.mul(26 / tower.T)).mul(0.12).add(0.88);
      const up = t.smoothstep(0, tower.T, t.positionLocal.y.sub(tower.at[1] - tower.T / 2));
      kit.boxes([{ p: tower.at, s: [tower.side, tower.T, tower.side] }], { color: '#ffffff', metal: 0.8, rough: 0.35, edge: 0.4, shade: () => t.mix(t.color('#b8584a'), t.color('#f3cf78'), up).mul(band) });
    }
    thing.draw(kit);
  },
};
};
