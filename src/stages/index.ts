import type { StageDef, Vec3 } from '../engine/types';
import { bench } from './bench';
import { DIE_TOP } from './bench-layout';
import { CHIPS } from './chips';
import { i4004 } from './i4004';
import { NODES } from './nodes';
import { chipRoute, descend } from './route';
import { WAFER_DOOR, waferCores } from './wafer-cores';
import { waferDie } from './wafer-die';

const all: StageDef[] = [
  bench,
  ...CHIPS.flatMap((c) => chipRoute(c, [c.at[0], DIE_TOP, c.at[1]] as Vec3)),
  waferDie, waferCores, ...descend('wse-3', waferCores.id, WAFER_DOOR, NODES.n5),
  i4004, ...descend('i4004', 'i4004', [-0.98, 0.012, -0.5], NODES.p10000, 'wires'),
];

export const ROOT = bench.id;
export const registry = new Map(all.map((s) => [s.id, s]));
if (registry.size !== all.length) throw new Error('Two stages share an id');
