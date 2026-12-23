import * as THREE from 'three/webgpu';
import { type Kit, tsl as t } from '../../engine/kit';
import type { Box, ChoiceControl, Control, Part, ToggleControl, Vec3 } from '../../engine/types';
import { BACK, busyTiles, colour, corner, HIGH, place, TILE_H, TILE_W, type Triangle, WIDE } from './raster';

const LANES = TILE_W * TILE_H;
/** Seconds on screen for one round of work, which takes a real core well under a millionth of one. */
const ROUND = 0.45;
const GROUP: Vec3[] = [[95, 220, 160], [255, 200, 90], [120, 170, 255], [255, 125, 170]];
const TILT = 0.62;
/** Narrow blocks get a picture wider than themselves, or it would be too small to see. */
const frame = (w: number, d: number) => {
  const wide = Math.max(w * 0.62, d * 0.42);
  return { w: wide, h: (wide * HIGH) / WIDE };
};

/** The picture stands behind the core, leaning back towards the eye. */
export function pictureBox(w: number, d: number): Box {
  const f = frame(w, d);
  const [up, deep] = [f.h * Math.cos(TILT), f.h * Math.sin(TILT)];
  return [0, up / 2, -d / 2 - f.w * 0.06 - deep / 2, f.w, up, deep];
}
export const picturePart = (w: number, d: number): Part => ({
  id: 'picture', name: 'The picture', boxes: [pictureBox(w, d)],
  note: 'Not part of the chip. It stands here so that you can see what all the arithmetic is for. The finished colours really go to memory, and from there to a screen.',
});

/** Pixels a pipeline finishes in a second on screen. */
const STREAM = 45;

/** Draws a turning cube with `groups` groups of 32 lanes, a block of pixels at a time. No groups means a pipeline: one pixel after another. */
export class Picture {
  readonly controls: Control[];
  private lanes: THREE.Vector4[];
  private live: any;
  private pixels = new Uint8Array(WIDE * HIGH * 4);
  private owner = new Int8Array(WIDE * HIGH).fill(-1);
  private texture: THREE.DataTexture;
  private angle = 0.7;
  private list: Triangle[] = [];
  private queue: number[] = [];
  private work: { x: number; y: number; lane: number }[] = [];
  private phase: 'corners' | 'blocks' | 'colour' | 'done' = 'corners';
  private clock = 0;
  private count = 0;
  private single = 0;
  private all: ToggleControl;
  private show: ChoiceControl;

  constructor(kit: Kit, w: number, d: number, private groups: number) {
    this.lanes = Array.from({ length: Math.max(1, groups) * LANES }, () => new THREE.Vector4());
    this.live = t.uniformArray(this.lanes, 'vec4');
    this.texture = new THREE.DataTexture(this.pixels, WIDE, HIGH);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const [x, y, z] = pictureBox(w, d);
    const f = frame(w, d);
    const uv = t.vec2(t.positionGeometry.x.div(f.w).add(0.5), t.float(0.5).sub(t.positionGeometry.y.div(f.h)));
    const front = t.step(0.5, t.normalGeometry.z);
    const image = t.texture(this.texture, uv).rgb;
    const board = kit.mesh(new THREE.BoxGeometry(f.w, f.h, f.w * 0.02), { color: '#101418', rough: 0.9, shade: (b) => t.mix(b, image.mul(0.25), front), glow: image.mul(front).mul(0.75) }, [x, y, z]);
    board.rotation.x = -TILT;

    this.all = {
      id: 'lanes', kind: 'toggle', label: 'Use every lane', value: groups > 0,
      set: (v) => { this.all.value = v; this.begin(); },
      readout: () => this.words(),
    };
    this.show = { id: 'show', kind: 'choice', label: 'Show', options: [{ label: 'The picture' }, { label: 'Distance' }, ...(groups ? [{ label: 'Which group drew it' }] : [])], value: 0, set: (v) => { this.show.value = v; this.repaint(); }, ...(groups ? {} : { readout: () => this.words() }) };
    this.controls = groups ? [this.all, this.show] : [this.show];
    this.begin();
  }

  /** How a lane looks while it works, by its place in the list of instances: its own colour gives way to the pixel's. */
  look(shade: (base: any) => any) {
    const c = t.vertexStage(this.live.element(t.int(t.instanceIndex)));
    return { shade: (b: any) => shade(b).mul(t.mix(1, 0.12, t.saturate(c.w.mul(2)))), glow: c.xyz.mul(c.w) };
  }

  private words(): string {
    const total = this.queue.length * LANES;
    const rounds = this.all.value ? Math.ceil(this.queue.length / this.groups) : total;
    if (this.phase === 'corners') return `First the corners are turned and placed: ${this.list.length} triangles face the eye.`;
    if (this.phase === 'blocks') return `Then the screen is cut into blocks of ${LANES} pixels. ${this.queue.length} of them have something in them.`;
    if (!this.groups) return `Then one pixel after another goes down the line. ${total.toLocaleString('en-US')} of them make this picture.`;
    return this.all.value
      ? `${(this.groups * LANES).toLocaleString('en-US')} pixels at a time, so this picture takes ${rounds} rounds.`
      : `One pixel at a time, so this picture takes ${rounds.toLocaleString('en-US')} rounds. At this pace that is ${Math.round((rounds * ROUND) / 60)} minutes.`;
  }

  private begin() {
    this.list = place(this.angle);
    this.queue = busyTiles(this.list);
    this.phase = 'corners';
    this.clock = this.count = this.single = 0;
    this.work = [];
    this.owner.fill(-1);
    for (let i = 0; i < WIDE * HIGH; i++) this.dot(i, BACK);
    // Edges only: where the corners have been put.
    for (const { at } of this.list)
      at.forEach((a, k) => {
        const b = at[(k + 1) % 3];
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.5);
        for (let q = 0; q <= n; q++) this.dot(Math.floor(a[1] + ((b[1] - a[1]) * q) / n) * WIDE + Math.floor(a[0] + ((b[0] - a[0]) * q) / n), [190, 215, 255]);
      });
    this.dim(0);
  }
  private dot(i: number, [r, g, b]: Vec3) {
    if (i < 0 || i >= WIDE * HIGH) return;
    this.pixels.set([r, g, b, 255], i * 4);
    this.texture.needsUpdate = true;
  }
  private dim(level: number) {
    this.lanes.forEach((v) => (v.w = level));
  }
  private paint(i: number) {
    const { rgb, near } = colour(this.list, i % WIDE, Math.floor(i / WIDE));
    const g = GROUP[Math.max(0, this.owner[i]) % GROUP.length];
    // The cube lies between 3.3 and 6.7 from the eye. Nearer is lighter.
    const far = near ? Math.max(0.08, Math.min(1, (near - 1 / 6.7) / (1 / 3.3 - 1 / 6.7))) : 0;
    this.dot(i, this.show.value === 0 ? rgb : this.show.value === 1 ? [255 * far, 245 * far, 215 * far] : (g.map((c, k) => c * 0.6 + rgb[k] * 0.4) as Vec3));
  }
  private repaint() {
    for (let i = 0; i < WIDE * HIGH; i++) if (this.owner[i] >= 0) this.paint(i);
  }

  /** Hands the next blocks to the lanes. */
  private deal(): boolean {
    this.work = [];
    const give = (tile: number, i: number, lane: number) => {
      const [x0, y0] = corner(this.queue[tile]);
      const [x, y] = [x0 + (i % TILE_W), y0 + Math.floor(i / TILE_W)];
      this.work.push({ x, y, lane });
    };
    if (this.all.value) {
      for (let g = 0; g < this.groups && this.count + g < this.queue.length; g++) for (let i = 0; i < LANES; i++) give(this.count + g, i, g * LANES + i);
      this.count += this.groups;
    } else if (this.single < this.queue.length * LANES) {
      give(Math.floor(this.single / LANES), this.single % LANES, 0);
      this.single++;
    }
    this.dim(0);
    for (const { x, y, lane } of this.work) this.lanes[lane].set(...(colour(this.list, x, y).rgb.map((c) => (c / 255) ** 2.2) as Vec3), 0.5);
    return this.work.length > 0;
  }
  private deliver() {
    for (const { x, y, lane } of this.work) {
      this.owner[y * WIDE + x] = Math.floor(lane / LANES);
      this.paint(y * WIDE + x);
    }
  }

  update(dt: number) {
    this.clock += dt;
    if (this.phase === 'colour' && !this.groups) {
      for (; this.clock > 1 / STREAM && this.phase === 'colour'; this.clock -= 1 / STREAM) {
        this.deliver();
        if (!this.deal()) this.phase = 'done';
        // The colour is worked out by several circuits in a row, all lit by this pixel.
        else this.lanes.forEach((v, i) => { if (i) v.copy(this.lanes[0]); v.w = 0.9; });
      }
      return;
    }
    if (this.phase === 'colour') {
      const k = Math.min(1, this.clock / ROUND);
      // Bright when a lane has its answer.
      for (const { lane } of this.work) this.lanes[lane].w = 0.35 + 1.1 * k * k;
      if (k < 1) return;
      this.clock = 0;
      this.deliver();
      if (!this.deal()) this.phase = 'done';
      return;
    }
    if (this.clock < { corners: 1.4, blocks: 1.4, done: 2 }[this.phase]) return;
    this.clock = 0;
    if (this.phase === 'corners') {
      this.phase = 'blocks';
      for (let i = 0; i < WIDE * HIGH; i++) this.dot(i, BACK);
      for (const k of this.queue) {
        const [x0, y0] = corner(k);
        const odd = ((k % 8) + Math.floor(k / 8)) % 2;
        for (let i = 0; i < LANES; i++) this.dot((y0 + Math.floor(i / TILE_W)) * WIDE + x0 + (i % TILE_W), odd ? [62, 78, 122] : [76, 94, 142]);
      }
    } else if (this.phase === 'blocks') {
      this.phase = 'colour';
      this.deal();
    } else {
      this.angle += 0.55;
      this.begin();
    }
  }
}
