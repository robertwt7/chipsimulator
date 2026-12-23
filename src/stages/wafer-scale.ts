import * as THREE from 'three/webgpu';
import { hash21, iridescence, type Kit, lines, resolvable, tsl as t } from '../engine/kit';
import type { Vec3 } from '../engine/types';
import type { NodeId } from './nodes';

/** Side of the square cut from the wafer, mm. All three generations share it. */
export const SIDE = 215;
export const DIE_W = SIDE / 12;
export const DIE_D = SIDE / 7;

/** Processors made from one whole wafer. */
export interface WaferChip {
  id: string;
  name: string;
  node: NodeId;
  /** Cores on the whole chip, and the grid of them drawn on one die. */
  cores: number;
  grid: [number, number];
  memory: number;
  transistors: string;
  parent: 'bench' | 'archive';
  at: [x: number, z: number];
}
export const WAFER_CHIPS: WaferChip[] = [
  { id: 'wse-1', name: 'Cerebras WSE-1', node: 'n16', cores: 400_000, grid: [52, 92], memory: 18, transistors: '1.2 trillion', parent: 'archive', at: [545, 60] },
  { id: 'wse-2', name: 'Cerebras WSE-2', node: 'n7', cores: 850_000, grid: [77, 131], memory: 40, transistors: '2.6 trillion', parent: 'archive', at: [800, 60] },
  { id: 'wse-3', name: 'Cerebras WSE-3', node: 'n5', cores: 900_000, grid: [79, 135], memory: 44, transistors: '4 trillion', parent: 'bench', at: [0, 0] },
];
/** Width of one core, µm. */
export const pitchOfCore = (c: WaferChip) => Math.sqrt((SIDE * SIDE * 1e6) / c.cores);
/** Published for the third one. For the others, all of the memory shared out among all of the cores. */
export const memoryEach = (c: WaferChip) => (c.id === 'wse-3' ? '48 KB' : `about ${Math.round((c.memory * 1e6) / c.cores)} KB`);
export const perDie = (c: WaferChip) => c.cores / 84;

/** The whole chip: 12 x 7 dies, seen as blocks with thin seams. */
export function drawWaferChip(kit: Kit, at: Vec3, color = '#b98a4a') {
  const pos = t.positionLocal;
  const die = t.vec2(pos.x.add(SIDE / 2).div(DIE_W), pos.z.add(SIDE / 2).div(DIE_D));
  const seam = t.max(lines(die.x, 0.012), lines(die.y, 0.007));
  const block = t.floor(die.mul(t.vec2(8, 14)));
  const wave = t.sin(t.length(pos.xz.sub(t.vec2(-30, 20))).mul(0.07).sub(kit.time.mul(1.6))).mul(0.5).add(0.5);
  const lit = t.step(0.8, hash21(block.add(t.floor(kit.time.mul(1.3).add(hash21(block).mul(9))))));
  return kit.mesh(new THREE.BoxGeometry(SIDE, 0.8, SIDE), {
    color, metal: 0.85, rough: 0.32,
    shade: (b) => {
      const tone = hash21(block).mul(0.22).add(hash21(t.floor(die)).mul(0.14)).add(0.62);
      const cores = hash21(t.floor(die.mul(t.vec2(40, 68)))).sub(0.5).mul(0.25).mul(resolvable(die.mul(t.vec2(40, 68))));
      const rainbow = iridescence(pos.x.add(pos.z).mul(0.0035));
      return t.mix(b, rainbow, 0.4).mul(tone.add(cores)).mul(seam.mul(-0.75).add(1));
    },
    glow: t.color('#ffb347').mul(lit.mul(wave.pow(3)).mul(0.9)).mul(t.oneMinus(seam)).mul(t.step(0.9, t.normalLocal.y)),
  }, at);
}
