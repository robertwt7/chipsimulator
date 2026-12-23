import type { StageDef, Vec3 } from '../engine/types';
import { makeAtom } from './atom';
import { makeCell } from './cell';
import { frontCell, makeChannel } from './channel';
import type { Chip } from './chips';
import { coreDoor, makeCore } from './core';
import { H, makeDie } from './die';
import { makeFab } from './fab';
import { makeFinfet } from './finfet';
import { gpuCoreDoor, makeGpuCore } from './gpu-core';
import { atomSite, makeLattice } from './lattice';
import { makeLogic } from './logic';
import { makeNanosheet } from './nanosheet';
import { NODES, type Node } from './nodes';
import { makePackage } from './package';
import type { Lie } from './shared';
import { makeSlice, sliceOrigin } from './slice';
import { makeWires } from './wires';

/** Everything below a core, for any chip on a given process. */
export function descend(chip: string, parent: string, anchor: Vec3, node: Node): StageDef[] {
  const at = (key: string) => `${chip}/${key}`;
  const slot = (from: string, where: Vec3) => ({ chip, node, parent: from, anchor: where });
  const fin = node.kind === 'finfet';
  const lie: Lie = fin ? 'fin' : 'sheet';
  return [
    makeLogic(slot(parent, anchor)),
    makeWires(slot(at('logic'), [0, 0, 0])),
    makeCell(slot(at('wires'), [500, 0, 500])),
    (fin ? makeFinfet : makeNanosheet)(slot(at('cell'), [0, 0, -34])),
    makeFab(slot(at('cell'), [0, 0, 34])),
    makeSlice(slot(at('transistor'), sliceOrigin({ chip, node, parent, anchor }))),
    makeChannel(slot(at('slice'), [0, 0, 0])),
    makeLattice(slot(at('channel'), frontCell(lie))),
    makeAtom(slot(at('lattice'), atomSite(lie))),
  ];
}

/** Bench to atom for one chip. `anchor` is the centre of its package on the bench, level with the top of the die. */
export function chipRoute(chip: Chip, anchor: Vec3): StageDef[] {
  const node = NODES[chip.node];
  const { stage, door, inner } = makeDie(chip, [chip.dies[0].x, 0, chip.dies[0].z]);
  const [w, d] = [door[3] * 1000, door[5] * 1000];
  const slot = { chip: chip.id, node, parent: chip.id, anchor: [door[0], H + 0.001, door[2]] as Vec3 };
  const core = inner === 'cpu' ? makeCore(slot, w, d) : makeGpuCore(slot, w, d);
  const next = inner === 'cpu' ? coreDoor(w, d) : gpuCoreDoor(w, d);
  return [makePackage(chip, anchor), stage, core, ...descend(chip.id, core.id, next, node)];
}
