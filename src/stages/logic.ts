import * as THREE from 'three/webgpu';
import { hash21, perBox, tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { StageDef, Vec3 } from '../engine/types';

const ROW = 0.15;
const CPP = 0.048;
const HALF = 22;
const SRAM = { x0: 3, x1: 11, z0: -10, z1: -1 };
const KINDS: { c: string; w: [number, number]; p: number }[] = [
  { c: '#1f5fb0', w: [3, 6], p: 0.46 }, // simple gates
  { c: '#c9781a', w: [14, 22], p: 0.09 }, // flip-flops
  { c: '#1a8a8f', w: [6, 12], p: 0.25 }, // complex gates
  { c: '#1b2050', w: [2, 5], p: 0.2 }, // filler
];

export const logic: StageDef = {
  id: 'logic',
  parent: 'core',
  title: 'A sea of logic gates',
  short: 'Logic gates',
  unit: 1e-6,
  size: 25,
  anchor: [20, 32, -460],
  yaw: 0.55,
  pitch: 0.72,
  backdrop: ['#2b3584', '#090c26'],
  mainChild: 'wires',
  story:
    'Software chose the position of every one of these blocks. Each is a logic gate or a one-bit memory, all the same height so they can sit in rows and share power. The flashes are gates switching. We have lifted off the wiring above; on a real chip you would see only metal from here.',
  facts: [['Row height', 'about 0.15 µm'], ['Gates in this view', 'about 30,000'], ['Green light, one wave', '0.55 µm, wider than most gates']],
  parts: [
    { id: 'spot', name: 'Wiring', enter: 'wires', boxes: [[0, 0.5, 0, 1.7, 0.85, 1.7]], note: 'Go here to put the metal back and see how these gates are joined together.' },
    { id: 'sram', name: 'SRAM array', boxes: [[7, 0.06, -5.5, 8, 0.12, 9]], note: 'Memory built from logic transistors, six per bit. TSMC reports a cell of about 0.0175 µm² at 2 nm.', facts: [['Bits per mm²', 'about 38 million']] },
    { id: 'rbc', name: 'Red blood cell', companion: true, boxes: [[-5.5, 1.15, 5.5, 7.5, 2.1, 7.5]], note: '7.5 µm across. It covers thousands of logic gates.', facts: [['Transistors beneath it', 'about 14,000']] },
  ],
  build(kit) {
    kit.boxes([{ p: [0, -0.02, 0], s: [HALF * 2, 0.03, HALF * 2] }], { color: '#141a3c', rough: 0.7, edge: 0 });
    const cells: BoxItem[] = [];
    for (let r = 0, z = -HALF; z < HALF; z += ROW, r++)
      for (let x = -HALF; x < HALF; ) {
        let q = kit.rand();
        const k = KINDS.find((d) => (q -= d.p) < 0) ?? KINDS[0];
        const w = Math.round(k.w[0] + kit.rand() * (k.w[1] - k.w[0])) * CPP;
        const cx = x + w / 2;
        x += w;
        if (cx > SRAM.x0 - 0.3 && cx < SRAM.x1 + 0.3 && z > SRAM.z0 - 0.2 && z < SRAM.z1 + 0.2) continue;
        const h = 0.05 + kit.rand() * 0.05;
        cells.push({ p: [cx, h / 2, z], s: [w * 0.93, h, ROW * 0.86], c: k.c });
      }
    const seed = t.attribute('aSeed', 'float');
    const beat = kit.time.mul(0.9).add(seed.mul(0.3));
    const fires = t.step(0.86, hash21(t.vec2(seed.mul(313), t.floor(beat))));
    const flash = perBox(t.exp(t.fract(beat).mul(-5)).mul(fires));
    kit.boxes(cells, { metal: 0.35, rough: 0.45, edge: 0.12, glow: t.color('#ffd98a').mul(flash).mul(1.7) });

    const bits: BoxItem[] = [];
    for (let x = SRAM.x0; x < SRAM.x1; x += 0.2)
      for (let z = SRAM.z0; z < SRAM.z1; z += 0.35)
        if (Math.floor((x - SRAM.x0) / 0.2) % 20 !== 19) bits.push({ p: [x + 0.1, 0.05, z + 0.175], s: [0.17, 0.09, 0.31], c: '#4b3fb5' });
    const read = t.oneMinus(t.smoothstep(0, 0.25, t.abs(t.positionLocal.z.sub(t.fract(kit.time.mul(0.21)).mul(9).sub(10)))));
    kit.boxes(bits, { metal: 0.4, rough: 0.4, edge: 0.12, glow: t.color('#b7a4ff').mul(read).mul(1.3) });
    const rails: BoxItem[] = [];
    for (let x = -20; x <= 20; x += 4) if (Math.abs(x) > 1) rails.push({ p: [x, 0.13, 0], s: [0.09, 0.03, HALF * 2], c: '#e0a060' });
    kit.boxes(rails, { metal: 0.95, rough: 0.3, edge: 0.1 });

    // A stub of the wiring that the next stage shows in full.
    kit.boxes([0, 1, 2, 3, 4].map((k) => ({ p: [-k * 0.09, 0.16 + k * 0.17, -k * 0.09], s: [1.6 - k * 0.2, 0.09, 1.6 - k * 0.2], c: k % 2 ? '#e9a24c' : '#d8745c' })), { metal: 0.95, rough: 0.3, glow: t.color('#ff9a3c').mul(0.25) });

    kit.companion(() => {
      // Biconcave disc, 7.5 µm across and 2 µm at the rim.
      const prof: THREE.Vector2[] = [];
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI;
        const r = Math.sin(a) * 3.75;
        const q = (r / 3.75) ** 2;
        const y = 0.5 * Math.sqrt(Math.max(0, 1 - q)) * (0.81 + 7.83 * q - 4.39 * q * q) * 0.72;
        prof.push(new THREE.Vector2(Math.max(r, 1e-4), a < Math.PI / 2 ? -y : y));
      }
      const at: Vec3 = [-5.5, 1.15, 5.5];
      kit.mesh(new THREE.LatheGeometry(prof, 64), { color: '#c8202f', rough: 0.4, glow: t.color('#c8202f').mul(0.08) }, at);
    });
  },
};
