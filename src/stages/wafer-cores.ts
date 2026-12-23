import { dieShade } from '../engine/kit';
import type { StageDef, Vec3 } from '../engine/types';
import { memoryEach, pitchOfCore, type WaferChip } from './wafer-scale';

/** Width of a core, in the units used here. Older chips have larger cores, so their unit is larger. */
const P = 227;

/** Where the logic stage opens, on top of the middle core's arithmetic block. */
export const WAFER_DOOR: Vec3 = [56, 20, 34];

export const makeWaferCores = (c: WaferChip): StageDef => ({
  id: `${c.id}/cores`,
  parent: c.id,
  title: 'A sheet of tiny computers',
  short: 'Wafer cores',
  unit: (pitchOfCore(c) / P) * 1e-6,
  size: 850,
  anchor: [0, 0.056, 0],
  yaw: 0.6,
  pitch: 0.72,
  backdrop: ['#5a1e3c', '#1a0814'],
  mainChild: `${c.id}/logic`,
  linger: 1.6,
  story:
    'Every core talks only to its four neighbours. Data hops from router to router across the wafer like foot traffic on a street grid, and nothing has to leave the silicon.',
  facts: [['Core pitch', `about ${(pitchOfCore(c) / 1000).toFixed(2)} mm`], ['Memory per core', memoryEach(c)], ['Human hair', `80 µm, a ${pitchOfCore(c) > 300 ? 'quarter' : 'third'} of a core`]],
  parts: [
    { id: 'sram', name: 'Core memory', boxes: [[-45, 9, 0, 104, 14, 196]], note: 'About half of each core is SRAM. Keeping weights beside the arithmetic avoids trips to outside memory, the slow step in most AI hardware.' },
    { id: 'compute', name: 'Arithmetic', enter: `${c.id}/logic`, boxes: [[56, 11, 34, 82, 18, 128]], note: 'Multiply-and-add units, working on several numbers per clock cycle.' },
    { id: 'router', name: 'Router', boxes: [[56, 14, -70, 82, 24, 56]], note: 'Five ports: north, south, east, west, and the core itself.' },
  ],
  build(kit) {
    const sram = [], logic = [], router = [];
    const routes: { a: Vec3; b: Vec3; n: number }[] = [];
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        const x = i * P;
        const z = j * P;
        for (let k = 0; k < 6; k++) sram.push({ p: [x - 79 + (k % 2) * 52 + 8, 9, z - 65 + Math.floor(k / 2) * 65] as Vec3, s: [48, 14, 61] as Vec3 });
        logic.push({ p: [x + 56, 11, z + 34] as Vec3, s: [82, 18, 128] as Vec3 });
        router.push({ p: [x + 56, 14, z - 70] as Vec3, s: [82, 24, 56] as Vec3 });
        const c: Vec3 = [x + 56, 34, z - 70];
        const flip = kit.rand() > 0.5;
        const e: Vec3 = [c[0] + P, 34, c[2]];
        const s: Vec3 = [c[0], 34, c[2] + P];
        routes.push(flip ? { a: c, b: e, n: 3 } : { a: e, b: c, n: 3 }, kit.rand() > 0.5 ? { a: c, b: s, n: 3 } : { a: s, b: c, n: 3 });
      }
    kit.boxes([{ p: [0, 1, 0], s: [P * 9, 2, P * 9] }], { color: '#3a2238', rough: 0.7, edge: 0 });
    kit.boxes(sram, { color: '#8a5fb8', metal: 0.6, rough: 0.4, shade: dieShade([0.12, 0.5], 0.15) });
    kit.boxes(logic, { color: '#d9774f', metal: 0.6, rough: 0.4, shade: dieShade([0.07, 0.3], 0.15) });
    kit.boxes(router, { color: '#e0b04a', metal: 0.7, rough: 0.35, shade: dieShade([0.1, 0.4], 0.1) });
    kit.packets(routes, { size: 13, speed: 130, color: '#ffd27a', gain: 3 });
  },
});
