import type { Box, Part, Vec3 } from './types';

/** Distance along the ray to a box, or null. Slab method. */
export function hitBox(o: Vec3, d: Vec3, [cx, cy, cz, sx, sy, sz]: Box): number | null {
  let near = -Infinity;
  let far = Infinity;
  const c = [cx, cy, cz];
  const s = [sx, sy, sz];
  for (let i = 0; i < 3; i++) {
    const inv = 1 / d[i];
    let t0 = (c[i] - s[i] / 2 - o[i]) * inv;
    let t1 = (c[i] + s[i] / 2 - o[i]) * inv;
    if (t0 > t1) [t0, t1] = [t1, t0];
    near = Math.max(near, t0);
    far = Math.min(far, t1);
  }
  return far >= Math.max(near, 0) ? Math.max(near, 0) : null;
}

const volume = (b: Box) => b[3] * b[4] * b[5];

/** Nearest part hit; when boxes are nested or touching, the smaller one wins. */
export function pickPart(parts: Part[], o: Vec3, d: Vec3, tolerance: number, minSize = 0): Part | null {
  let best: { part: Part; t: number; v: number } | null = null;
  for (const part of parts)
    for (const box of part.boxes) {
      // Very small things get a comfortable minimum target.
      const [x, y, z, sx, sy, sz] = box;
      const t = hitBox(o, d, [x, y, z, Math.max(sx, minSize), sy, Math.max(sz, minSize)]);
      if (t === null) continue;
      const v = volume(box);
      const closer = !best || t < best.t - tolerance;
      const smallerTie = best && Math.abs(t - best.t) <= tolerance && v < best.v;
      if (closer || smallerTie) best = { part, t, v };
    }
  return best?.part ?? null;
}
