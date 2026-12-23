import * as THREE from 'three/webgpu';
import { hash21, resolvable, tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { StageDef, ToggleControl, Vec3 } from '../../engine/types';
import { familiar } from '../familiar';
import { MASK_AT } from './mask';
import { LEAN } from './mirror';

export const [BRIGHT, BLACK] = ['#8f7fd8', '#1d1829'];
/** mm. The film hangs this far above the mask. */
const HIGH = 2.5;
const SPECK = 0.05;
/** The lens takes in light within this angle of its middle line, seen from the mask: 0.33 on the wafer, four times less here. */
const SPREAD = Math.tan(Math.asin(0.33 / 4));
/** How wide the light for one point of the mask is where it crosses the film. */
export const BLUR = 2 * HIGH * SPREAD;
const LINES_AT: Vec3 = [-0.42, 0, 0.36];

const hairAt = familiar(4.2e-3, 1e-3, [-1.1, 0, 1.3]);

/** The film that keeps dust off the mask. */
export const dust: StageDef = {
  id: 'dust',
  parent: 'mask',
  mainChild: 'mask-lines',
  title: 'A film to catch the dust',
  short: 'Dust film',
  unit: 1e-3,
  size: 4.2,
  anchor: MASK_AT,
  focus: [0, 1.15, 0],
  yaw: 0.34,
  pitch: 0.3,
  backdrop: ['#3a3168', '#0c0a18'],
  story:
    'Dust on the mask would be printed on every chip. So a film thinner than a soap bubble is stretched above it, and the dust lands there instead. That works because of focus. The light for any one point of the mask is spread over a wide circle where it crosses the film, so a speck up there takes away only a sliver of it. Not every mask wears one, because the film also costs light.',
  facts: [['Film', 'about 50 nm thick'], ['Height above the mask', 'about 2.5 mm'], ['Light lost', 'about a fifth, crossing twice']],
  parts: [
    { id: 'film', name: 'Film', boxes: [[0, HIGH, 0, 4.4, 0.05, 4.4]], note: 'About 50 nanometres of silicon, stretched over a frame. It is drawn thicker than it is. Every pulse of light heats it.' },
    { id: 'speck', name: 'Speck of dust', boxes: [[0.42, HIGH + SPECK / 2, 0.5, 0.16, 0.16, 0.16]], note: 'About 50 µm across, a big one for a cleanroom.' },
    { id: 'cone', name: 'Light for one point', boxes: [[0.2, HIGH * 0.5, 0.5, 0.75, HIGH * 0.9, 0.42]], note: `It comes down in one cone and leaves in another. Each is about ${BLUR.toFixed(1)} mm wide at the film and a point at the mask.` },
    { id: 'lines', name: 'The pattern', enter: 'mask-lines', boxes: [[LINES_AT[0], 0, LINES_AT[2], 0.5, 0.05, 0.5]], note: 'Dark film on a bright mirror. Go closer to see single lines.' },
    hairAt.part,
  ],
  build(kit) {
    const picture = (p: any) => {
      const big = t.floor(p.div(t.vec2(0.55, 0.42)));
      const kind = hash21(big.add(7));
      const cell = p.div(t.mix(t.vec2(0.045, 0.012), t.vec2(0.012, 0.06), t.step(0.5, kind)));
      const f = t.fract(p.div(t.vec2(0.55, 0.42)));
      const lane = t.step(0.04, f.x).mul(t.step(0.05, f.y));
      return t.mix(0.5, t.step(0.45, hash21(t.floor(cell))), resolvable(cell)).mul(lane);
    };
    kit.boxes([{ p: [0, -0.15, 0], s: [7, 0.3, 7] }], { metal: 0.6, rough: 0.22, edge: 0.3, shade: () => t.mix(t.color(BLACK), t.color(BRIGHT), picture(t.positionLocal.xz)) });
    const film = kit.boxes([{ p: [0, HIGH, 0], s: [4.4, 0.008, 4.4] }], { color: '#a9d4ff', metal: 0.2, rough: 0.05, opacity: 0.2, edge: 0.8 });
    // Dust: a few lumps stuck together.
    const speck = kit.group(() => {
      kit.balls(Array.from({ length: 7 }, (_, i) => ({ p: [(kit.rand() - 0.5) * SPECK * 0.6, SPECK * 0.42 + (kit.rand() - 0.5) * SPECK * 0.3, (kit.rand() - 0.5) * SPECK * 0.6] as Vec3, r: SPECK * (0.22 + kit.rand() * 0.14), c: i % 2 ? '#b0895e' : '#8a6a48' })), { rough: 0.95 });
    });
    const lit = t.uniform(1);
    const cone = (x: number, z: number) => {
      for (const side of [-1, 1]) {
        const geo = new THREE.ConeGeometry(HIGH * SPREAD * 1.12, HIGH * 1.12, 40, 1, true).rotateX(Math.PI).translate(0, HIGH * 0.56, 0).rotateZ(-side * LEAN);
        kit.mesh(geo, { color: '#2b1d52', opacity: 0.3, shadow: false, glow: t.color(side < 0 ? '#b48cff' : '#7fb4ff').mul(t.sin(t.positionLocal.y.mul(9 * side).sub(kit.time.mul(5))).mul(0.25).add(0.45)).mul(lit) }, [x, 0.004, z]);
      }
    };
    const point: Vec3 = [0.42 - HIGH * Math.tan(LEAN), 0, 0.5];
    cone(point[0], point[2]);
    cone(-1.25, -0.7);
    cone(1.1, -1.1);
    hairAt.draw(kit);

    let [y, on] = [HIGH, 1];
    const off: ToggleControl = {
      id: 'film', kind: 'toggle', label: 'Take the film away', value: false,
      set: (v) => (off.value = v),
      readout: () => off.value
        ? `Now the dust sits in focus. It prints a dark patch ${SPECK * 250} µm wide in the same place on every chip, wider than two hundred wires.`
        : `The speck covers ${Math.round((SPECK / BLUR) ** 2 * 1000) / 10}% of the light for the points below it. They print as if nothing were there.`,
    };
    return {
      controls: [off],
      moves: (part) => (part.id === 'speck' ? [(y / HIGH - 1) * HIGH * Math.tan(LEAN), y - HIGH, 0] : null),
      hides: (part) => part.id === 'film' && off.value,
      update(dt) {
        const k = Math.min(1, dt * 3);
        on += ((off.value ? 0 : 1) - on) * k;
        film.visible = on > 0.4;
        y += ((off.value ? 0 : HIGH) - y) * k;
        // It drops along the line of the light, so it lands on the point it was shading.
        speck.position.set(point[0] + y * Math.tan(LEAN), y, point[2]);
      },
    };
  },
};

/** µm. A line on the mask, four times the 16 nm it prints, and the height of the dark film. */
export const LINE = 0.064;
const TALL = 0.062;
const VIEW = 30;

/** The dark lines themselves. */
export const maskLines: StageDef = {
  id: 'mask-lines',
  parent: 'dust',
  mainChild: 'mirror',
  title: 'Dark lines on a mirror',
  short: 'Mask pattern',
  unit: 1e-6,
  size: VIEW,
  anchor: LINES_AT,
  yaw: 0.3,
  pitch: 0.8,
  backdrop: ['#3d2f73', '#0d0918'],
  story:
    'Nothing here is see-through, because every solid swallows this light. A mask for extreme ultraviolet is a mirror with a dark film on it. The film is cut away wherever light should reach the wafer. Many of these lines are 64 nanometres wide, so they print 16 nanometres wide. The pattern is made up.',
  facts: [['Fine line on the mask', '64 nm'], ['The same line on the wafer', '16 nm'], ['Height of the dark film', 'about 60 nm']],
  parts: [
    { id: 'mirror', name: 'Mirror', enter: 'mirror', boxes: [[0, 0, 0, VIEW * 0.5, 0.3, VIEW * 0.4]], note: 'It looks like one smooth surface. It is about 40 pairs of layers, and none of them would do much alone.' },
    { id: 'dark', name: 'Dark film', boxes: [[-8.5, TALL / 2, 4, 5, TALL * 3, 5]], note: 'A compound of tantalum, boron and nitrogen. Light that lands on it is turned into heat.' },
    { id: 'light', name: 'Light', boxes: [[4, 3.4, -3, 5, 6, 4]], note: 'It comes in slightly from the side, about 5 degrees from upright. Straight down would send it back into the beam it came from.' },
    familiar(VIEW * 1e-6, 1e-6, [6.2, TALL, 6.4]).part,
  ],
  build(kit) {
    const W = VIEW * 1.5;
    kit.boxes([{ p: [0, -0.5, 0], s: [W, 1, W * 0.8] }], { color: BRIGHT, metal: 0.75, rough: 0.16, edge: 0.3 });
    // Rows of blocks: a strip of fine lines cut to random lengths, with a wide line between strips.
    const dark: BoxItem[] = [];
    const bar = (x0: number, x1: number, z: number, d: number) => dark.push({ p: [(x0 + x1) / 2, TALL / 2, z], s: [x1 - x0, TALL, d] });
    const open: [number, number][] = [];
    const fine = LINE * 2;
    for (let row = 0, z = -W * 0.38; z < W * 0.38; row++) {
      const wide = 0.3 + (row % 3 === 0 ? 0.35 : 0);
      bar(-W / 2 + 0.4, W / 2 - 0.4, z, wide);
      z += wide / 2 + LINE * 1.5;
      for (let i = 0; i < 5; i++, z += fine) {
        for (let x = -W / 2 + 0.4 + kit.rand() * 1.5; x < W / 2 - 1; ) {
          const l = 0.6 + kit.rand() ** 2 * 9;
          const end = Math.min(x + l, W / 2 - 0.4);
          bar(x, end, z, LINE);
          open.push([end + 0.1, z]);
          x = end + 0.2 + (kit.rand() < 0.12 ? 1.6 : 0);
        }
      }
      z += LINE + 0.15;
    }
    kit.boxes(dark, { color: BLACK, metal: 0.2, rough: 0.6, edge: 0.25 });
    // Light that finds the mirror goes back up. The rest stops at the film.
    const up = 9;
    const lean = up * Math.tan(LEAN);
    const spots = Array.from({ length: 30 }, () => { const [x, z] = open[Math.floor(kit.rand() * open.length)]; return [x, z]; }).filter(([x, z]) => Math.abs(x) < 11 && Math.abs(z) < 9);
    kit.packets(spots.map(([x, z]) => ({ a: [x - lean, up, z], b: [x, 0, z], n: 3 })), { size: 0.16, speed: 4, color: '#b48cff', gain: 2.4 });
    kit.packets(spots.map(([x, z]) => ({ a: [x, 0, z], b: [x + lean, up, z], n: 2 })), { size: 0.16, speed: 4, color: '#7fb4ff', gain: 2.2 });
    const stopped = Array.from({ length: 14 }, () => dark[Math.floor(kit.rand() * dark.length)]).map((b) => [Math.max(-10, Math.min(10, b.p[0])), b.p[2]]).filter(([, z]) => Math.abs(z) < 9);
    kit.packets(stopped.map(([x, z]) => ({ a: [x - lean, up, z], b: [x, TALL, z], n: 3 })), { size: 0.16, speed: 4, color: '#b48cff', gain: 2.4 });
    familiar(VIEW * 1e-6, 1e-6, [6.2, TALL, 6.4]).draw(kit);
  },
};
