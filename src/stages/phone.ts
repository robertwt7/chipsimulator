import { dieShade, tsl as t } from '../engine/kit';
import type { Box, StageDef, Vec3 } from '../engine/types';
import { item, slab } from './shared';

const H = 0.05;
const R = (x0: number, z0: number, x1: number, z1: number, h = H) => slab(x0, z0, x1, z1, 0, h);

const pcores = [R(-4.4, -4.2, -2.45, -2.7), R(-2.35, -4.2, -0.4, -2.7)];
const pl2 = R(-4.4, -2.62, -0.4, -1.6);
const ecores = [0, 1, 2, 3].map((i) => R(-4.4 + i * 1.01, -1.5, -3.47 + i * 1.01, -0.6));
const el2 = R(-4.4, -0.52, -0.4, -0.05);
const slc = [R(-4.4, 0.1, -2.75, 2.4), R(-2.65, 0.1, -1.2, 2.4)];
const gpu = [0, 1, 2, 3, 4, 5].map((i) => R(-0.25 + (i % 3) * 1.63, i < 3 ? -4.2 : -1.95, 1.3 + (i % 3) * 1.63, i < 3 ? -2.45 : -0.2));
const gpuMid = R(-0.25, -2.38, 4.56, -2.02);
const npu = Array.from({ length: 16 }, (_, i) => R(-1.05 + (i % 4) * 0.78, -0.08 + Math.floor(i / 4) * 0.63, -0.33 + (i % 4) * 0.78, 0.5 + Math.floor(i / 4) * 0.63));
const media = [R(2.2, -0.08, 4.56, 1.1), R(2.2, 1.18, 4.56, 2.44)];
const misc = [R(-4.4, 2.55, -2.9, 4.2), R(-2.8, 2.55, -1.5, 4.2), R(-1.4, 2.55, 0.6, 4.2), R(0.7, 2.55, 2.4, 4.2), R(2.5, 2.55, 4.56, 4.2)];
const io = [R(-5.05, -4.75, -4.5, 4.75), R(4.66, -4.75, 5.05, 4.75), R(-4.45, -4.75, 4.6, -4.3), R(-4.45, 4.3, 4.6, 4.75)];

export const phone: StageDef = {
  id: 'phone',
  parent: 'bench',
  title: 'A 2 nm phone processor',
  short: 'Phone chip',
  unit: 1e-3,
  size: 14.5,
  anchor: [182, 1.5, -20],
  yaw: 0.5,
  pitch: 0.85,
  backdrop: ['#1f5a58', '#07191d'],
  mainChild: 'core',
  linger: 0.3,
  story:
    'A thumbnail of silicon holding tens of billions of transistors. A chip this size is a small city of specialists: a few big general-purpose cores, many small ones, and separate districts for graphics, AI and memory. The floorplan is representative, not traced from a real die, and heights are exaggerated.',
  facts: [['Die', '10.2 × 9.6 mm'], ['Process', '2 nm class, nanosheet'], ['Takes the most area', 'graphics']],
  parts: [
    { id: 'pcore', name: 'Performance core', enter: 'core', boxes: pcores, note: 'The fastest cores, used when you are waiting for something. Each runs at around 4 GHz and tries to do eight or more things every tick.', facts: [['Core area', 'about 3 mm²'], ['One tick at 4 GHz', '0.25 ns']] },
    { id: 'gpu', name: 'Graphics', boxes: [slab(-0.25, -4.2, 4.56, -0.2, 0, H)], note: 'Six large cores that run the same small program on thousands of pixels at once.' },
    { id: 'npu', name: 'AI engine', boxes: [slab(-1.05, -0.08, 2.0, 2.4, 0, H)], note: 'Sixteen blocks of multipliers for neural networks: photos, speech, on-device models.' },
    { id: 'slc', name: 'Shared memory', boxes: slc, note: 'SRAM that every block can use. Reaching it costs a small fraction of the energy of going out to main memory.' },
    { id: 'ecore', name: 'Efficiency cores', boxes: ecores, note: 'Small cores that handle most of the day on very little power.' },
    { id: 'media', name: 'Camera and video', boxes: media, note: 'Fixed circuits that process camera images and encode video far more cheaply than a general core could.' },
    { id: 'io', name: 'Memory interface', boxes: [io[0]], note: 'Analog circuits at the edge that drive signals off the chip to DRAM. They barely shrink from one process to the next.' },
  ],
  build(kit) {
    const metal = { metal: 0.7, rough: 0.36 };
    const all = (list: Box[], color: string, freqs: number[], glow = 0) =>
      kit.boxes(list.map((b) => item(b)), {
        color, ...metal, shade: dieShade(freqs, 0.2),
        glow: glow ? t.color(color).mul(t.sin(kit.time.mul(1.7).add(t.attribute('aSeed', 'float').mul(20))).mul(0.5).add(0.5).pow(3)).mul(glow) : undefined,
      });
    kit.boxes([{ p: [0, 0.004, 0], s: [10.2, 0.008, 9.63] }], { color: '#22383f', metal: 0.6, rough: 0.5, edge: 0 });
    all(pcores, '#f0a640', [9, 34, 130, 520], 0.25);
    all([pl2, el2], '#7f6fd6', [7, 40, 160]);
    all(ecores, '#e6cf5c', [7, 30, 120], 0.2);
    all(slc, '#6a78e0', [9, 45, 180]);
    all(gpu, '#3fb59a', [10, 36, 140], 0.3);
    all([gpuMid], '#7f6fd6', [9, 40, 160]);
    all(npu, '#e0628a', [14, 48, 160], 0.35);
    all(media, '#58a8d8', [8, 30, 120]);
    all(misc, '#8fa3a0', [8, 30, 120]);
    all(io, '#b98d62', [9, 30, 120]);
    const y = H + 0.05;
    const hub: Vec3 = [-0.35, y, -0.1];
    const ends: Vec3[] = [[-0.35, y, -4.25], [-4.45, y, 0.03], [4.6, y, -0.14], [2.1, y, 2.5], [-1.12, y, 2.48], [-4.45, y, 2.48]];
    kit.packets(ends.flatMap((e) => {
      const corner: Vec3 = [e[0], y, hub[2]];
      return [{ a: hub, b: corner, n: 6 }, { a: corner, b: e, n: 6 }].filter((r) => Math.hypot(r.a[0] - r.b[0], r.a[2] - r.b[2]) > 0.1);
    }), { size: 0.07, speed: 1.1, color: '#ffe08a' });
  },
};
