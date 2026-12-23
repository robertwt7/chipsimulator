/** A tiny renderer that works the way a graphics chip does. No drawing code, so tests run it alone. */
export const [WIDE, HIGH] = [64, 40];
/** Lanes in one group, and so pixels coloured together: 8 wide, 4 high. */
export const [TILE_W, TILE_H] = [8, 4];
export const TILES = (WIDE / TILE_W) * (HIGH / TILE_H);

type P3 = [number, number, number];
export interface Triangle {
  /** Corners on the screen, in pixels, with the distance from the eye. */
  at: [P3, P3, P3];
  /** Where each corner lies on the face, for the pattern. */
  uv: [[number, number], [number, number], [number, number]];
  /** How squarely the face meets the light, 0 to 1. */
  light: number;
  face: number;
}

const CORNERS: P3[] = Array.from({ length: 8 }, (_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
/** Corners of each face, in order round its edge, seen from outside. */
const FACES = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
const PAINT: P3[] = [[255, 122, 92], [255, 200, 80], [120, 220, 150], [96, 180, 255], [190, 140, 255], [255, 130, 190]];
const UV: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** First job: turn the corners and lay them on the screen. */
export function place(angle: number): Triangle[] {
  const [c, s, cx, sx] = [Math.cos(angle), Math.sin(angle), Math.cos(0.55), -Math.sin(0.55)];
  const spin = ([x, y, z]: P3): P3 => {
    const [a, b] = [x * c + z * s, -x * s + z * c];
    return [a, y * cx - b * sx, y * sx + b * cx];
  };
  const seen = CORNERS.map(spin);
  const screen = seen.map(([x, y, z]): P3 => [WIDE / 2 + (x / (z + 5)) * 55, HIGH / 2 - 0.8 - (y / (z + 5)) * 55, z + 5]);
  return FACES.flatMap((f, face) => {
    const [a, b, d] = [seen[f[0]], seen[f[1]], seen[f[3]]];
    const [u, v] = [b.map((q, i) => q - a[i]), d.map((q, i) => q - a[i])];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n);
    // Light from the upper left, a little towards the eye.
    const light = Math.max(0, (n[0] * -0.45 + n[1] * 0.65 + n[2] * -0.6) / len);
    return [[0, 1, 2], [0, 2, 3]].map((t): Triangle => ({ at: t.map((k) => screen[f[k]]) as Triangle['at'], uv: t.map((k) => UV[k]) as Triangle['uv'], light, face }));
  }).filter(({ at: [a, b, d] }) => edge(a, b, d[0], d[1]) > 0);
}

const edge = (a: P3, b: P3, x: number, y: number) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);

/** Second job: is the middle of this pixel inside, and how far away? */
export function covers({ at: [a, b, c] }: Triangle, x: number, y: number): { near: number; w: P3 } | null {
  const all = edge(a, b, c[0], c[1]);
  const w: P3 = [edge(b, c, x, y) / all, edge(c, a, x, y) / all, edge(a, b, x, y) / all];
  if (w.some((q) => q < 0)) return null;
  // What changes evenly across the screen is one over the distance.
  return { near: w[0] / a[2] + w[1] / b[2] + w[2] / c[2], w };
}

export const BACK: P3 = [30, 40, 70];
/** Third job: the colour. Every lane runs this same program, each for its own pixel. */
export function colour(list: Triangle[], px: number, py: number): { rgb: P3; hit: number; near: number } {
  let best = 0;
  let out = { rgb: BACK, hit: -1, near: 0 };
  list.forEach((tri, i) => {
    const c = covers(tri, px + 0.5, py + 0.5);
    if (!c || c.near <= best) return;
    best = c.near;
    const [u, v] = [0, 1].map((k) => tri.uv.reduce((s, q, j) => s + (q[k] * c.w[j]) / tri.at[j][2], 0) / c.near);
    const check = (Math.floor(u * 4) + Math.floor(v * 4)) % 2 ? 1 : 0.62;
    const lit = (0.3 + 0.8 * tri.light) * check;
    out = { rgb: PAINT[tri.face].map((q) => Math.min(255, Math.round(q * lit))) as P3, hit: i, near: c.near };
  });
  return out;
}

/** Which blocks of pixels each triangle touches. Empty blocks are never given to a lane. */
export function busyTiles(list: Triangle[]): number[] {
  const out: number[] = [];
  for (let k = 0; k < TILES; k++) {
    const [x0, y0] = corner(k);
    let any = false;
    for (let i = 0; i < TILE_W * TILE_H && !any; i++) any = list.some((t) => covers(t, x0 + (i % TILE_W) + 0.5, y0 + Math.floor(i / TILE_W) + 0.5));
    if (any) out.push(k);
  }
  return out;
}
export const corner = (k: number): [number, number] => [(k % (WIDE / TILE_W)) * TILE_W, Math.floor(k / (WIDE / TILE_W)) * TILE_H];
