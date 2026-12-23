import type * as THREE from 'three/webgpu';
import { dieShade, tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { Box, Part, RangeControl, StageDef, Vec3 } from '../../engine/types';
import type { Chip, Die } from '../chips';
import { makeArray } from './array';
import { makeTallDram } from './dram';

const BASE = 0.06;
const JOINT = 0.012;
/** Smallest feature of the memory in these packages, nm: the 1z generation and later. */
const F = 17;

/** The memory that shares a package with a processor. Heights in mm, down from the top of the uppermost die. */
function makeMemoryStack(chip: Chip, m: Die, inside: string): StageDef {
  const { dies, tall: TALL } = chip.package.stack ?? { dies: 4, tall: 0 };
  const hbm = !!chip.package.stack;
  const [w, d] = hbm ? [m.w, m.d] : [m.w * 0.72, m.d * 0.8];
  const S = Math.max(m.w, m.d);
  // The top die is left thicker, to fill the stack out to its full height.
  const thick = hbm ? (TALL - BASE - JOINT * dies) / (dies + 1.5) : 0.1;
  const step = hbm ? 0 : m.w * 0.045;
  const tops = Array.from({ length: dies }, (_, i) => (i ? -thick * (hbm ? 2.5 : 1) - (i - 1) * thick - i * JOINT : 0));
  const deep = (i: number) => (i || !hbm ? thick : thick * 2.5);
  const floor = tops[dies - 1] - deep(dies - 1) - JOINT;
  const gap = hbm ? (S * 0.62) / dies : 0;
  const size = S * (hbm ? 1.75 : 1.4);
  const boxOf = (i: number): Box => [-i * step, tops[i] - deep(i) / 2, 0, w, deep(i), d];
  type Placed = Part & { level: number };
  const parts: Placed[] = [
    { level: 0, id: 'die', name: 'Memory die', enter: inside, boxes: [boxOf(0)], note: 'One of the memory chips. Almost all of it is cells, in blocks called banks that can each be busy with something different. Go in to see one bit. The picture turns over, so the cells are on top.' },
    ...(hbm ? [
      { level: 0, id: 'vias', name: 'Wires through the silicon', boxes: [[0, 0.02, 0, w * 0.9, 0.04, d * 0.09]] as Box[], note: 'Copper posts that run straight down through every die. A stack has thousands of them, of which only a few are drawn. Short, plentiful wires are what make this memory fast.' },
      { level: 1, id: 'more', name: 'The dies below', boxes: [boxOf(1)], note: `${dies} memory dies in all, most of them ground down to about ${Math.round((thick * 1000) / 5) * 5} µm, thinner than a hair. At that thickness silicon bends like paper.` },
      { level: dies, id: 'base', name: 'Base die', boxes: [[0, floor - BASE / 2, 0, m.w, BASE, m.d]] as Box[], note: 'Holds no memory. It gathers the signals from every die above and passes them to the processor.' },
    ] : [
      { level: 0, id: 'wires', name: 'Bond wires', boxes: [[w / 2 + 0.25, floor / 2, 0, 0.6, -floor, d * 0.9]] as Box[], note: 'Gold threads from the edge of each die to the package. The dies are set back like stairs to leave room for them.' },
      { level: 0, id: 'base', name: 'Package base', boxes: [[0, floor - 0.1, 0, m.w, 0.2, m.d]] as Box[], note: 'A small circuit board that joins the wires to the solder underneath.' },
    ]),
  ];
  return {
    id: `${chip.id}/memory`, parent: `${chip.id}/package`, anchor: [m.x, 0, m.z],
    title: hbm ? `${dies} memory chips in one stack` : 'Main memory, opened up', short: hbm ? 'Memory stack' : 'Main memory',
    unit: 1e-3, size, focus: [0, hbm ? -S * 0.27 : floor / 2, 0], yaw: 0.6, pitch: hbm ? 0.42 : 0.55, backdrop: ['#3a3f7a', '#0b0c1f'], linger: 0.4, mainChild: inside,
    story: hbm
      ? `A processor this fast would starve on ordinary memory. So the memory is built upwards, right beside it, and wired straight down through the silicon. The whole stack is under a millimetre tall. Slide to spread the dies apart. The number of dies is an estimate from its capacity, and the details are typical of this kind of memory.`
      : 'Under the black plastic, several memory chips are stacked and joined to the package with wires. Being next to the processor keeps the path short, which saves power. The plastic is left out here. The number of dies and their arrangement are typical, not traced from this one.',
    facts: [['Dies in the stack', hbm ? `${dies}, and a base` : 'typically 2 to 8'], ...(hbm ? [['Height', `about ${TALL} mm`] as [string, string]] : [])],
    parts,
    build(kit) {
      const groups: THREE.Group[] = [];
      const [cols, rows] = [8, 4];
      for (let i = 0; i < dies; i++)
        groups.push(kit.group(() => {
          const x0 = -i * step;
          kit.boxes([{ p: [x0, tops[i] - deep(i) / 2, 0], s: [w, deep(i), d] }], { color: '#3c4666', metal: 0.75, rough: 0.35, edge: 0.6 });
          const banks: BoxItem[] = [];
          for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
            const side = r < rows / 2 ? -1 : 1;
            const z = side * d * (0.07 + 0.205 * ((r < rows / 2 ? rows / 2 - 1 - r : r - rows / 2) + 0.5) * (4 / rows));
            banks.push({ p: [x0 + ((c + 0.5) / cols - 0.5) * w * 0.94, tops[i] + 0.004, z], s: [(w * 0.94 * 0.93) / cols, 0.012, d * 0.19] });
          }
          const awake = t.vertexStage(t.sin(kit.time.mul(1.9).add(t.attribute('aSeed', 'float').mul(40))).mul(0.5).add(0.5).pow(9));
          kit.boxes(banks, { color: '#6a72d8', metal: 0.6, rough: 0.38, edge: 0.3, shade: dieShade([4, 16, 60], 0.14), glow: t.color('#ffd98a').mul(awake).mul(0.18) });
          if (hbm) {
            const posts: BoxItem[] = [];
            for (let q = 0; q < 56; q++) for (const z of [-0.03, 0, 0.03]) posts.push({ p: [((q + 0.5) / 56 - 0.5) * w * 0.88, tops[i] + 0.008, z * d], s: [w * 0.007, 0.03, w * 0.007] });
            kit.boxes(posts, { color: '#f0a860', metal: 0.95, rough: 0.25, edge: 0 });
          }
        }));
      if (hbm) groups.push(kit.group(() => {
        kit.boxes([{ p: [0, floor - BASE / 2, 0], s: [m.w, BASE, m.d] }], { color: '#8a6fb0', metal: 0.7, rough: 0.35, shade: dieShade([1.2, 5, 20], 0.25), edge: 0.5 });
      }));
      else {
        kit.boxes([{ p: [0, floor - 0.1, 0], s: [m.w, 0.2, m.d] }], { color: '#2f7458', rough: 0.5, edge: 0.4 });
        const rods: { a: Vec3; b: Vec3; r: number }[] = [];
        const pads: BoxItem[] = [];
        for (let i = 0; i < dies; i++) for (let q = 0; q < 26; q++) {
          const z = ((q + 0.5 + i * 0.2) / 27 - 0.5) * d * 0.92;
          const from: Vec3 = [-i * step + w / 2 - step * 0.35, tops[i], z];
          const out = w / 2 + 0.18 + (dies - 1 - i) * 0.13;
          const top: Vec3 = [w / 2 - i * step * 0.4 + 0.05, tops[i] + 0.1, z];
          rods.push({ a: from, b: top, r: 0.012 }, { a: top, b: [out, floor + 0.01, z], r: 0.012 });
          pads.push({ p: [out, floor + 0.005, z], s: [0.09, 0.02, 0.07] });
        }
        kit.rods(rods, { color: '#f0c860', metal: 0.95, rough: 0.25 });
        kit.boxes(pads, { color: '#f0c860', metal: 0.95, rough: 0.25, edge: 0 });
      }
      if (!hbm) return;

      const reach = t.uniform(1);
      const lanes = Array.from({ length: 44 }, () => {
        const x = (kit.rand() - 0.5) * w * 0.86;
        const z = (Math.floor(kit.rand() * 3) - 1) * 0.03 * d;
        // Each lane starts at one of the dies and ends in the base.
        const lo: Vec3 = [x, 1, z];
        const hi: Vec3 = [x, Math.floor(kit.rand() * dies) / dies, z];
        return kit.rand() > 0.4 ? { a: hi, b: lo, n: 2 } : { a: lo, b: hi, n: 2 };
      });
      kit.packets(lanes, { size: S * 0.009, speed: 0.4, color: '#ffce6b', gain: 2.6, place: (p) => t.vec3(p.x, p.y.mul(reach).negate(), p.z) });
      let live = 0;
      let seen = -1;
      const apart: RangeControl = { id: 'apart', kind: 'range', label: 'Spread the dies', min: 0, max: 100, step: 1, value: 80, format: (v) => (v < 1 ? 'Assembled' : `${Math.round(v)}%`), set: (v) => (apart.value = v) };
      const shift = (level: number) => -level * gap * live * live * (3 - 2 * live);
      const place = () => {
        groups.forEach((g, i) => (g.position.y = shift(i)));
        reach.value = -floor - shift(dies);
      };
      place();
      return {
        controls: [apart],
        moves: (p) => [0, shift((p as Placed).level), 0],
        update(dt, time) {
          if (time - seen > 1) live = 0;
          seen = time;
          live += (apart.value / 100 - live) * Math.min(1, dt * 2.2);
          place();
        },
      };
    },
  };
}

/** From the memory beside a processor down to its cells. Empty when the package holds none. */
export function besideRoute(chip: Chip): StageDef[] {
  const m = memoryOf(chip)[0];
  if (!m) return [];
  const [array, cells] = [`${chip.id}/array`, `${chip.id}/cells`];
  const top = makeMemoryStack(chip, m, array);
  const make = (above: string, where: Vec3) => makeTallDram({ id: cells, parent: above, anchor: where, f: F });
  const width = make(array, [0, 0, 0]).size / 1000;
  const size = Math.sqrt(top.size * 1000 * width);
  // One of the banks near the front.
  const bank = top.parts[0].boxes[0];
  const spot: Vec3 = [(0.5 / 8) * bank[3] * 0.94, 0.012, bank[5] * (0.07 + 0.205 * 0.5)];
  return [top, makeArray(array, top.id, spot, 'dram', size, [F * 2, F * 2], cells), make(array, [0, size * 0.008, 0])];
}

export const memoryOf = (chip: Chip) => chip.dies.filter((x) => x.tint === '#2b2f38');
