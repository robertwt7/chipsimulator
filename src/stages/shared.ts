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

/** Diamond-cubic sites inside a box centred on the origin. A unit cell is centred there too. */
export function siliconSites(sx: number, sy: number, sz: number): { p: Vec3; b: boolean }[] {
  const out: { p: Vec3; b: boolean }[] = [];
  const e = 1e-6;
  const n = [sx, sy, sz].map((s) => Math.ceil(s / A / 2) + 1);
  for (let i = -n[0]; i <= n[0]; i++)
    for (let j = -n[1]; j <= n[1]; j++)
      for (let k = -n[2]; k <= n[2]; k++)
        for (const f of BASIS)
          for (const b of [false, true]) {
            const q = b ? 0.25 : 0;
            const p: Vec3 = [(i + f[0] + q - 0.5) * A, (j + f[1] + q - 0.5) * A, (k + f[2] + q - 0.5) * A];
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

/** Shared nanosheet dimensions, nm. Representative of published 2 nm-class devices. */
export const NS = {
  gateLength: 14,
  spacer: 5,
  thickness: 5,
  sheetY: [13, 28, 43] as const,
  highK: 1.7,
  gateTop: 58,
  epiTop: 50,
};

export function sheetBoxes(x0: number, x1: number, z: number, width: number): Box[] {
  return NS.sheetY.map((y) => [(x0 + x1) / 2, y, z, x1 - x0, NS.thickness, width]);
}

/** Fin height, nm. */
export const FIN_H = 50;
export function finBoxes(node: Node, x0: number, x1: number, z: number): Box[] {
  return [-1, 1].map((s) => [(x0 + x1) / 2, FIN_H / 2, z + (s * node.finPitch) / 2, x1 - x0, FIN_H, node.body]);
}
/** The silicon a transistor conducts through: a stack of sheets, or a pair of fins. */
export const bodyBoxes = (node: Node, x0: number, x1: number, z: number, width: number) =>
  node.kind === 'finfet' ? finBoxes(node, x0, x1, z) : sheetBoxes(x0, x1, z, width);

export const roundedPlate = (w: number, d: number, r: number, h: number) => {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = d / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
};
