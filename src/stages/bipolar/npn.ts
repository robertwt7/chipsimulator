import type { BoxItem } from '../../engine/kit';
import type { RangeControl, StageDef, Vec3 } from '../../engine/types';
import type { Slot } from '../nodes';
import { gain } from './circuits';
import { INK } from './die';

/** Heights are stretched, or the layers would be too thin to see. */
const V = 2;
const y = (um: number) => -um * V;
/** Depths in µm below the surface. */
const DEEP = { emitter: 2, base: 3, tub: 10, buried: 14 };
const BACK = -40;
/** The middle of the emitter, where the base is thinnest. */
export const BASE_AT: Vec3 = [-40, y(2.5), 0];

/** One npn transistor, cut through the middle. x matches the die: emitter, base, collector. */
export const makeNpn = (slot: Slot): StageDef => ({
  id: `${slot.chip}/npn`,
  parent: slot.parent,
  title: 'A bipolar transistor',
  short: 'Transistor',
  unit: 1e-6,
  size: 215,
  model: 'npn',
  anchor: slot.anchor,
  focus: [0, -4, -14],
  yaw: 0.3,
  pitch: 0.5,
  backdrop: ['#4d2a5c', '#130819'],
  mainChild: `${slot.chip}/base`,
  story:
    'This is the older kind of transistor, cut through the middle. There is no gate here, and no insulator. A small current into the base lets a large one flow from emitter to collector. It is quick and strong, but it keeps drawing current, which is why chips with millions of parts had to change to another kind. Heights are stretched two times.',
  facts: [['Emitter depth', 'about 2 µm'], ['Base left under it', 'about 1 µm'], ['Invented', '1948']],
  parts: [
    { id: 'base', name: 'Thin part of the base', enter: `${slot.chip}/base`, boxes: [[BASE_AT[0], BASE_AT[1], -6, 26, 4, 14]], note: 'Only about a micrometre of silicon separates the emitter from the collector here. Everything this transistor can do depends on that gap being thin. Go in to see why.' },
    { id: 'emitter', name: 'Emitter', boxes: [[-40, 3, -20, 28, 5, 36]], note: 'Silicon packed with phosphorus, so it is full of free electrons. It sends them out.' },
    { id: 'contact', name: 'Base contact', boxes: [[0, 3, -20, 14, 5, 36]], note: 'The input. The base is doped with boron, so it is short of electrons. The small current that enters here controls the large one.' },
    { id: 'collector', name: 'Collector', boxes: [[42, 3, -20, 24, 5, 36]], note: 'Gathers the electrons that made it across.' },
    { id: 'tub', name: 'Lightly doped silicon', boxes: [[24, y(7), -20, 74, 10, 40]], note: 'Grown on top of the wafer as a perfect continuation of its crystal. Being lightly doped lets it withstand higher voltages.' },
    { id: 'buried', name: 'Buried layer', boxes: [[0, y(12), -20, 118, 8, 40]], note: 'A heavily doped layer put in place before the silicon above it was grown. It gives the current an easy road sideways to the collector contact.' },
    { id: 'ring', name: 'Isolation', boxes: [[-79, y(6), -20, 16, 24, 40], [77, y(6), -20, 16, 24, 40]], note: 'A wall of the opposite kind of silicon around every part. Current cannot cross from one to the other in this direction, so each transistor sits in its own island.' },
  ],
  build(kit) {
    const solid: BoxItem[] = [];
    // Later boxes stand a hair proud, so they cover what they were made in.
    let lift = 0;
    const add = (c: string, x0: number, x1: number, d0: number, d1: number, front = 0) => {
      lift += 0.05;
      solid.push({ p: [(x0 + x1) / 2, (y(d0) + y(d1)) / 2 + lift, (BACK - lift + front + lift) / 2], s: [x1 - x0, y(d0) - y(d1), front - BACK + lift * 2], c });
    };
    add(INK.p, -90, 90, 10, 26);
    add(INK.tub, -71, 69, 0, DEEP.tub);
    add('#3f9f86', -62, 60, DEEP.tub, DEEP.buried);
    add('#a06aa8', -87, -71, 0, DEEP.tub + 2);
    add('#a06aa8', 69, 85, 0, DEEP.tub + 2);
    add(INK.base, -62, 16, 0, DEEP.base);
    add(INK.emitter, -54, -26, 0, DEEP.emitter);
    add(INK.emitter, 30, 54, 0, DEEP.emitter);
    kit.boxes(solid, { metal: 0.3, rough: 0.45, edge: 0.4 });
    // Glass on top, open where the metal comes down.
    const holes = [[-87, -48], [-32, -7], [7, 34], [50, 85]];
    kit.boxes(holes.map(([a, b]) => ({ p: [(a + b) / 2, 1.2, BACK / 2] as Vec3, s: [b - a, 1.6, -BACK] as Vec3 })), { color: INK.glass, opacity: 0.4, rough: 0.1, edge: 0.6 });
    const metal = kit.boxes([-40, 0, 42].flatMap((x): BoxItem[] => [{ p: [x, 1.3, BACK / 2], s: [14, 2, 34] }, { p: [x, 3.4, BACK / 2], s: [22, 2.4, 38] }]), { color: INK.metal, metal: 0.9, rough: 0.3, edge: 0.3 });
    metal.receiveShadow = true;

    const z = 0.8;
    const flow = (path: [number, number][], n: number, color: string, size: number) =>
      path.slice(1).map((q, i) => kit.packets(Array.from({ length: n }, () => { const s = (kit.rand() - 0.5) * 6; return { a: [path[i][0] + s, path[i][1], z] as Vec3, b: [q[0] + s, q[1], z] as Vec3, n: Math.max(1, Math.round(Math.hypot(q[0] - path[i][0], q[1] - path[i][1]) / 16)) }; }), { size, speed: 26, color, gain: 2.4 }));
    const big = [1, 2, 3].map(() => flow([[-40, 0], [-40, y(12)], [42, y(12)], [42, 0]], 3, '#7df6ff', 1.9));
    const small = flow([[0, 0], [0, y(2.4)], [-28, y(2.4)]], 1, '#ffc08a', 1.7);
    const base: RangeControl = {
      id: 'base', kind: 'range', label: 'Current into the base', min: 0, max: 50, step: 1, value: 20, format: (v) => `${v} µA`, set: (v) => (base.value = v),
      readout: () => (base.value ? `About ${((base.value * gain(1)) / 1000).toFixed(1)} mA flows through, ${Math.round(gain(1) / 10) * 10} times as much.` : 'Nothing flows from emitter to collector.'),
    };
    return {
      controls: [base],
      update() {
        big.forEach((g, i) => g.forEach((m) => (m.visible = base.value > i * 16)));
        small.forEach((m) => (m.visible = base.value > 0));
      },
    };
  },
});
