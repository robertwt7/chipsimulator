import * as THREE from 'three/webgpu';
import { type Kit, tsl as t } from '../engine/kit';
import type { Box, Vec3 } from '../engine/types';

/** Lays rectangles out on a block of `w` by `d`: [u0, v0, u1, v1] as fractions, `h` tall. */
export const plot = (w: number, d: number, h: number) => (u0: number, v0: number, u1: number, v1: number, tall = h): Box => [((u0 + u1) / 2 - 0.5) * w, tall / 2, ((v0 + v1) / 2 - 0.5) * d, (u1 - u0) * w, tall, (v1 - v0) * d];

/** Rows of small blocks that light up one by one. Lay them all out first, then `draw`, then set lights. */
export class Lamps {
  private cells: { p: Vec3; s: Vec3; c: string }[] = [];
  private live: THREE.Vector4[] = [];

  /** Fills a box with `cols` by `rows` lamps and returns the number of the first. */
  lay([x, , z, sx, h, sz]: Box, cols: number, rows: number, c: string, fill: [number, number] = [0.86, 0.86]): number {
    const from = this.cells.length;
    for (let i = 0; i < cols * rows; i++) this.cells.push({ p: [x + (((i % cols) + 0.5) / cols - 0.5) * sx, h / 2, z + ((Math.floor(i / cols) + 0.5) / rows - 0.5) * sz], s: [(sx / cols) * fill[0], h, (sz / rows) * fill[1]], c });
    return from;
  }

  draw(kit: Kit) {
    this.live = this.cells.map(() => new THREE.Vector4());
    const c = t.vertexStage(t.uniformArray(this.live, 'vec4').element(t.int(t.instanceIndex)));
    kit.boxes(this.cells, { metal: 0.45, rough: 0.4, edge: 0.3, glow: c.xyz.mul(c.w) });
  }

  set(i: number, on: number, tone: Vec3) {
    this.live[i].set(...tone, on);
  }
  /** Moves a light part of the way, `up` when it brightens and `down` when it fades. */
  ease(i: number, on: number, tone: Vec3, up: number, down = up) {
    const v = this.live[i];
    v.set(...tone, v.w + (on - v.w) * (on > v.w ? up : down));
  }
  /** Shows a number in binary, largest bit first. */
  bits(from: number, n: number, value: number, tone: Vec3, on = 0.9) {
    for (let k = 0; k < n; k++) this.set(from + k, Math.floor(value / 2 ** (n - 1 - k)) & 1 ? on : 0, tone);
  }
}
