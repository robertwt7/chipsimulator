import * as THREE from 'three/webgpu';
import { type Kit, tsl as t } from '../../engine/kit';
import type { Box, Part, Vec3 } from '../../engine/types';
import { HIGH, WIDE } from './raster';

const TILT = 0.62;
/** Narrow blocks get a picture wider than themselves, or it would be too small to see. */
const frame = (w: number, d: number) => {
  const wide = Math.max(w * 0.62, d * 0.42);
  return { w: wide, h: (wide * HIGH) / WIDE };
};

/** The picture stands behind the block, leaning back towards the eye. */
export function pictureBox(w: number, d: number): Box {
  const f = frame(w, d);
  const [up, deep] = [f.h * Math.cos(TILT), f.h * Math.sin(TILT)];
  return [0, up / 2, -d / 2 - f.w * 0.06 - deep / 2, f.w, up, deep];
}
export const picturePart = (w: number, d: number, note = 'Not part of the chip. It stands here so that you can see what all the arithmetic is for. The finished colours really go to memory, and from there to a screen.'): Part => ({ id: 'picture', name: 'The picture', boxes: [pictureBox(w, d)], note });

/** A board of coloured dots, 64 by 40. */
export class Screen {
  private pixels = new Uint8Array(WIDE * HIGH * 4);
  private texture = new THREE.DataTexture(this.pixels, WIDE, HIGH);

  constructor(kit: Kit, w: number, d: number) {
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const [x, y, z] = pictureBox(w, d);
    const f = frame(w, d);
    const uv = t.vec2(t.positionGeometry.x.div(f.w).add(0.5), t.float(0.5).sub(t.positionGeometry.y.div(f.h)));
    const front = t.step(0.5, t.normalGeometry.z);
    const image = t.texture(this.texture, uv).rgb;
    const board = kit.mesh(new THREE.BoxGeometry(f.w, f.h, f.w * 0.02), { color: '#101418', rough: 0.9, shade: (b) => t.mix(b, image.mul(0.25), front), glow: image.mul(front).mul(0.75) }, [x, y, z]);
    board.rotation.x = -TILT;
  }

  dot(i: number, [r, g, b]: Vec3) {
    if (i < 0 || i >= WIDE * HIGH) return;
    this.pixels.set([r, g, b, 255], i * 4);
    this.texture.needsUpdate = true;
  }
}
