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

/** How far the ray passes from a box, measured across the floor at the height of the box. */
function miss(o: Vec3, d: Vec3, [x, y, z, sx, , sz]: Box): number {
  const t = Math.abs(d[1]) > 1e-6 ? (y - o[1]) / d[1] : (x - o[0]) * d[0] + (z - o[2]) * d[2];
  return Math.hypot(Math.max(0, Math.abs(o[0] + d[0] * t - x) - sx / 2), Math.max(0, Math.abs(o[2] + d[2] * t - z) - sz / 2));
}

/**
 * Nearest part hit; when boxes are nested or touching, the smaller one wins. Very small things get a
 * comfortable target of `minSize`. Where such targets overlap, the box closest to the pointer wins, and
 * one that is really under the pointer beats them all.
 */
export function pickPart(parts: Part[], o: Vec3, d: Vec3, tolerance: number, minSize = 0, boxesOf = (p: Part) => p.boxes): Part | null {
  type Hit = { part: Part; t: number; v: number; box: Box };
  let hit: Hit | null = null;
  let near: (Hit & { gap: number }) | null = null;
  const beats = (a: Hit, b: Hit | null) => !b || a.t < b.t - tolerance || (Math.abs(a.t - b.t) <= tolerance && a.v < b.v);
  for (const part of parts)
    for (const box of boxesOf(part)) {
      const [x, y, z, sx, sy, sz] = box;
      const small = sx < minSize || sz < minSize;
      const wide = small ? hitBox(o, d, [x, y, z, Math.max(sx, minSize), sy, Math.max(sz, minSize)]) : null;
      if (small && wide === null) continue;
      const t = hitBox(o, d, box);
      if (t !== null) {
        const h = { part, t, v: volume(box), box };
        if (beats(h, hit)) hit = h;
      } else if (wide !== null) {
        const gap = miss(o, d, box);
        if (!near || gap < near.gap) near = { part, t: wide, v: volume(box), box, gap };
      }
    }
  if (!hit || !near) return (hit ?? near)?.part ?? null;
  const small = hit.box[3] < minSize || hit.box[5] < minSize;
  return (!small && beats(near, hit) ? near : hit).part;
}
