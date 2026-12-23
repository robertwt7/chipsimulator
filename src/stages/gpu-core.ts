import { dieShade, tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, StageDef, Vec3 } from '../engine/types';
import type { Slot } from './nodes';
import { Picture } from './picture/picture';
import { picturePart } from './picture/screen';
import { item, slab } from './shared';

function blocks(w: number, d: number) {
  const B = (u0: number, v0: number, u1: number, v1: number, h = 26): Box =>
    slab((u0 - 0.5) * w, (v0 - 0.5) * d, (u1 - 0.5) * w, (v1 - 0.5) * d, 0, h);
  const quads: [number, number][] = [[0.01, 0.12], [0.505, 0.12], [0.01, 0.48], [0.505, 0.48]];
  return {
    sched: B(0.01, 0.01, 0.99, 0.11),
    regs: quads.map(([u, v]) => B(u, v, u + 0.485, v + 0.07, 34)),
    lanes: quads.map(([u, v]) => B(u, v + 0.08, u + 0.32, v + 0.35, 20)),
    tensor: quads.map(([u, v]) => B(u + 0.33, v + 0.08, u + 0.485, v + 0.35, 30)),
    l1: B(0.01, 0.84, 0.64, 0.99, 34),
    ray: B(0.65, 0.84, 0.99, 0.99),
  };
}

/** Where the logic stage opens: one arithmetic lane. */
export const gpuCoreDoor = (w: number, d: number): Vec3 => {
  const [x, , z, , h] = blocks(w, d).lanes[0];
  return [x, h, z];
};

/** A graphics shader core. `w` and `d` are its size on the die, in µm. */
export const makeGpuCore = (slot: Slot, w: number, d: number): StageDef => {
  const b = blocks(w, d);
  return {
    id: `${slot.chip}/core`,
    parent: slot.parent,
    title: 'Inside one shader core',
    short: 'Shader core',
    unit: 1e-6,
    size: Math.max(w * 1.5, d * 1.7),
    // Room for the picture behind.
    focus: [0, 0, -d * 0.2],
    model: `gpu-core:${w.toFixed(0)}x${d.toFixed(0)}`,
    anchor: slot.anchor,
    yaw: 0.42,
    pitch: 0.82,
    backdrop: ['#1d5a4c', '#061713'],
    mainChild: `${slot.chip}/logic`,
    linger: 1.6,
    story:
      'A CPU core spends its area guessing what comes next. This spends it on arithmetic: rows of identical lanes that all perform the same step at the same moment, each on a different number. Here they are drawing a cube, a block of pixels at a time. The same trick of doing one thing to many numbers at once is why graphics chips are good at AI.',
    facts: [['Size as drawn', `${(w / 1000).toFixed(1)} × ${(d / 1000).toFixed(1)} mm`], ['Arithmetic lanes', '128'], ['Work in flight', 'thousands of threads']],
    parts: [
      { id: 'lanes', name: 'Arithmetic lanes', enter: `${slot.chip}/logic`, boxes: b.lanes, note: 'Each small tile multiplies and adds. All the tiles in a group follow one instruction in lockstep.' },
      { id: 'tensor', name: 'Matrix units', boxes: b.tensor, note: 'Multiply whole grids of numbers at once, which is most of what a neural network needs.' },
      { id: 'regs', name: 'Register files', boxes: b.regs, note: 'Hold the working numbers for thousands of threads, so the core can switch to another one instantly while the first waits for memory.' },
      { id: 'sched', name: 'Scheduler', boxes: [b.sched], note: 'Picks which group of threads runs next.' },
      { id: 'l1', name: 'Local memory', boxes: [b.l1], note: 'Fast memory shared by the whole shader core.' },
      { id: 'ray', name: 'Ray tracing unit', boxes: [b.ray], note: 'Finds what a ray of light hits. Used for reflections and shadows in games.' },
      picturePart(w, d),
    ],
    build(kit) {
      const m = { metal: 0.65, rough: 0.38 };
      kit.boxes([{ p: [0, 1, 0], s: [w, 2, d] }], { color: '#16302a', rough: 0.6, edge: 0 });
      const plain = (boxes: Box[], color: string, freqs: number[]) => kit.boxes(boxes.map((x) => item(x)), { color, ...m, shade: dieShade(freqs, 0.16) });
      plain([b.sched], '#e3b04e', [0.045, 0.16, 0.6, 2.4]);
      plain(b.regs, '#6d7ff0', [0.06, 0.24, 0.9]);
      plain([b.l1], '#6d7ff0', [0.05, 0.2, 0.9]);
      plain([b.ray], '#58b7c9', [0.045, 0.16, 0.6]);

      // 32 lanes per quadrant, lit a row at a time.
      const lanes: BoxItem[] = [];
      for (const [x, , z, sx, sy, sz] of b.lanes)
        for (let i = 0; i < 32; i++) {
          const u = ((i % 8) + 0.5) / 8 - 0.5;
          const v = (Math.floor(i / 8) + 0.5) / 4 - 0.5;
          lanes.push({ p: [x + u * sx, sy / 2, z + v * sz], s: [(sx / 8) * 0.88, sy, (sz / 4) * 0.88] });
        }
      const pos = t.positionLocal;
      const picture = new Picture(kit, w, d, b.lanes.length);
      kit.boxes(lanes, { color: '#3fb58c', ...m, ...picture.look(dieShade([0.09, 0.35, 1.4, 6], 0.14)) });
      const mats: BoxItem[] = [];
      for (const [x, , z, sx, sy, sz] of b.tensor)
        for (let i = 0; i < 16; i++) mats.push({ p: [x + (((i % 4) + 0.5) / 4 - 0.5) * sx, sy / 2, z + ((Math.floor(i / 4) + 0.5) / 4 - 0.5) * sz], s: [(sx / 4) * 0.86, sy, (sz / 4) * 0.92] });
      const sweep = t.fract(pos.x.div(w).add(pos.z.div(d)).mul(3).sub(kit.time.mul(0.6)));
      kit.boxes(mats, { color: '#e0628a', ...m, shade: dieShade([0.09, 0.35, 1.4], 0.14), glow: t.color('#ff7aa8').mul(t.smoothstep(0.8, 1, sweep)).mul(0.9) });

      const y = 60;
      const routes = b.regs.flatMap((r, q) => {
        const lane = b.lanes[q];
        return Array.from({ length: 8 }, (_, i) => {
          const x = lane[0] + ((i + 0.5) / 8 - 0.5) * lane[3];
          return { a: [x, y, r[2]] as Vec3, b: [x, y, lane[2] + lane[5] / 2] as Vec3, n: 3 };
        });
      });
      kit.packets(routes, { size: w * 0.008, speed: d * 0.16, color: '#d8ffe8' });
      return { controls: picture.controls, update: (dt) => picture.update(dt) };
    },
  };
};
