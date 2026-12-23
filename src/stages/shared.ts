import * as THREE from 'three/webgpu';
import type { BoxItem, Kit } from '../engine/kit';
import type { Box, Vec3 } from '../engine/types';
import type { Node } from './nodes';

/** Box from corner extents, for floorplans drawn as [x0, z0, x1, z1]. */
export const slab = (x0: number, z0: number, x1: number, z1: number, y0: number, h: number): Box => [
  (x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0,
];
export const item = ([x, y, z, sx, sy, sz]: Box, c?: string): BoxItem => ({ p: [x, y, z], s: [sx, sy, sz], c });

/** Silicon lattice constant, nm. */
export const A = 0.5431;
const BASIS: Vec3[] = [[0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]];
/** Bond directions from sublattice A to B, in units of a/4. */
export const BONDS: Vec3[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];

/**
 * How the crystal sits in a transistor. Wafers are cut so the cube's top face is up,
 * and channels run along its diagonal, <110>. A fin is drawn lying on its side.
 */
export type Lie = 'sheet' | 'fin';
export const orient = ([x, y, z]: Vec3, lie: Lie): Vec3 => {
  const u = (x + z) / Math.SQRT2;
  const v = (z - x) / Math.SQRT2;
  return lie === 'fin' ? [u, v, -y] : [u, y, v];
};

/** Diamond-cubic sites inside a box centred on the origin. A unit cell is centred there too. */
export function siliconSites(sx: number, sy: number, sz: number, lie?: Lie): { p: Vec3; b: boolean }[] {
  const out: { p: Vec3; b: boolean }[] = [];
  const e = 1e-6;
  const reach = lie ? Math.hypot(sx, lie === 'fin' ? sy : sz) : 0;
  const n = (lie ? [reach, lie === 'fin' ? sz : sy, reach] : [sx, sy, sz]).map((s) => Math.ceil(s / A / 2) + 1);
  for (let i = -n[0]; i <= n[0]; i++)
    for (let j = -n[1]; j <= n[1]; j++)
      for (let k = -n[2]; k <= n[2]; k++)
        for (const f of BASIS)
          for (const b of [false, true]) {
            const q = b ? 0.25 : 0;
            const cube: Vec3 = [(i + f[0] + q - 0.5) * A, (j + f[1] + q - 0.5) * A, (k + f[2] + q - 0.5) * A];
            const p = lie ? orient(cube, lie) : cube;
            if (Math.abs(p[0]) <= sx / 2 + e && Math.abs(p[1]) <= sy / 2 + e && Math.abs(p[2]) <= sz / 2 + e) out.push({ p, b });
          }
  return out;
}

/** B-form DNA in nm: 2 nm wide, one turn every 3.4 nm. */
export function dna(kit: Kit, centre: Vec3, length: number, axis: 'x' | 'y') {
  const at = (s: number, ang: number, r: number): Vec3 => {
    const u = Math.cos(ang) * r;
    const v = Math.sin(ang) * r;
    return axis === 'x' ? [centre[0] + s, centre[1] + u, centre[2] + v] : [centre[0] + u, centre[1] + s, centre[2] + v];
  };
  const balls: { p: Vec3; r: number; c: string }[] = [];
  const rungs: { a: Vec3; b: Vec3; r: number; c: string }[] = [];
  const pairs = ['#ff8f6b', '#6bd0ff', '#ffe27a', '#8df0a8'];
  for (let i = 0, s = -length / 2; s <= length / 2; i++, s += 0.34) {
    const ang = (s / 3.4) * Math.PI * 2;
    const a = at(s, ang, 0.85);
    const b = at(s, ang + 2.5, 0.85);
    balls.push({ p: a, r: 0.19, c: '#e8527a' }, { p: b, r: 0.19, c: '#e8527a' });
    rungs.push({ a, b, r: 0.07, c: pairs[Math.floor(kit.rand() * 4)] });
  }
  kit.balls(balls, { detail: 2 });
  kit.rods(rungs);
}

/** Nanosheet dimensions, nm. Representative of published 2 nm-class devices. */
export const NS = { spacer: 5, highK: 1.7 };
export const gaa = (node: Node) => {
  const topSheet = node.sheetY[node.sheetY.length - 1] ?? finHeight(node) - 7;
  return { ...NS, gateLength: node.gateLength, thickness: node.body, sheetY: node.sheetY, gateTop: topSheet + 15, epiTop: topSheet + 7 };
};

export function sheetBoxes(node: Node, x0: number, x1: number, z: number, width: number): Box[] {
  return node.sheetY.map((y) => [(x0 + x1) / 2, y, z, x1 - x0, node.body, width]);
}

/** Fin height, nm. */
export const finHeight = (node: Node) => node.finH ?? 50;
export function finBoxes(node: Node, x0: number, x1: number, z: number): Box[] {
  return [-1, 1].map((s) => [(x0 + x1) / 2, finHeight(node) / 2, z + (s * node.finPitch) / 2, x1 - x0, finHeight(node), node.body]);
}
/** The silicon a transistor conducts through: a stack of sheets, or a pair of fins. */
export const bodyBoxes = (node: Node, x0: number, x1: number, z: number, width: number) =>
  node.kind === 'finfet' ? finBoxes(node, x0, x1, z) : sheetBoxes(node, x0, x1, z, width);

export const roundedPlate = (w: number, d: number, r: number, h: number) => {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = d / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
};
