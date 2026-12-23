import { CATALOGUE, catalogueRoute, toChip } from '../catalogue';
import type { StageDef, Vec3 } from '../engine/types';
import type { Registry } from '../engine/zoom';
import { archive, archiveAnchor } from './archive';
import { bench } from './bench';
import { DIE_TOP } from './bench-layout';
import { CHIPS } from './chips';
import { i4004 } from './i4004';
import { NODES } from './nodes';
import { chipRoute, descend } from './route';
import { droplet, hit } from './scanner/droplet';
import { machine } from './scanner/machine';
import { mask } from './scanner/mask';
import { dust, maskLines } from './scanner/mask-close';
import { mirror, mirrorAtoms } from './scanner/mask-stack';
import { room } from './scanner/room';
import { source } from './scanner/source';
import { wafer } from './wafer';
import { makeWaferCores, WAFER_DOOR } from './wafer-cores';
import { makeWaferDie } from './wafer-die';
import { WAFER_CHIPS } from './wafer-scale';

const all: StageDef[] = [
  room, machine, source, droplet, hit, mask, dust, maskLines, mirror, mirrorAtoms,
  archive,
  bench,
  wafer,
  ...CHIPS.flatMap((c) => chipRoute(c, [c.at[0], DIE_TOP, c.at[1]] as Vec3)),
  ...WAFER_CHIPS.flatMap((c) => [makeWaferDie(c), makeWaferCores(c), ...descend(c.id, `${c.id}/cores`, WAFER_DOOR, NODES[c.node])]),
  i4004, ...descend('i4004', 'i4004', [-0.98, 0.012, -0.5], NODES.p10000, 'wires'),
];
const curated = new Map(all.map((s) => [s.id, s]));
if (curated.size !== all.length) throw new Error('Two stages share an id');

/** The outermost view. */
export const ROOT = room.id;
/** Where a visit starts. */
export const HOME = bench.id;

const find = (id: string) => curated.get(id) ?? catalogueRoute(id.split('/')[0], archiveAnchor)?.get(id);

/** Catalogue chips get their stages the first time they are looked up. `values` lists only the hand-made ones. */
export const registry: Registry & { values: () => IterableIterator<StageDef> } = { get: find, has: (id) => !!find(id), values: () => curated.values() };

/** A few catalogue chips that between them use every process, floorplan and package. */
export function showcase(): string[] {
  const seen = new Set<string>();
  return CATALOGUE.filter((e) => {
    const c = toChip(e);
    const traits = [c.node, `${c.plan.kind}${'old' in c.plan && c.plan.old ? '-old' : ''}${'simple' in c.plan && c.plan.simple ? '-simple' : ''}${'role' in c.plan ? c.plan.role : ''}${('work' in c.plan && c.plan.work) || ''}${'cell' in c.plan ? c.plan.cell : ''}${c.plan.kind === 'sensor' ? `${c.plan.lit}${c.plan.path ?? ''}${c.plan.phases ?? ''}${c.plan.mono ?? ''}` : ''}${'circuit' in c.plan ? c.plan.circuit : ''}`, c.package.wired ? `${c.package.wired}${c.package.ceramic}${c.package.glass}` : c.package.cover];
    const fresh = traits.filter((k) => !seen.has(k));
    fresh.forEach((k) => seen.add(k));
    return fresh.length > 0;
  }).map((e) => e.id);
}
