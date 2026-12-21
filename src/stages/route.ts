import type { StageDef, Vec3 } from '../engine/types';
import { makeAtom } from './atom';
import { makeCell } from './cell';
import { FRONT_CELL, makeChannel } from './channel';
import type { Chip } from './chips';
import { coreDoor, makeCore } from './core';
import { H, makeDie } from './die';
import { makeFinfet } from './finfet';
import { gpuCoreDoor, makeGpuCore } from './gpu-core';
import { ATOM_SITE, makeLattice } from './lattice';
import { makeLogic } from './logic';
import { makeNanosheet } from './nanosheet';
import { NODES, type Node } from './nodes';
import { FIN_H, NS } from './shared';
import { makeWires } from './wires';

/** Everything below a core, for any chip on a given process. */
export function descend(chip: string, parent: string, anchor: Vec3, node: Node): StageDef[] {
  const at = (key: string) => `${chip}/${key}`;
  const slot = (from: string, where: Vec3) => ({ chip, node, parent: from, anchor: where });
  const fin = node.kind === 'finfet';
  return [
    makeLogic(slot(parent, anchor)),
    makeWires(slot(at('logic'), [0, 0, 0])),
    makeCell(slot(at('wires'), [500, 0, 500])),
    (fin ? makeFinfet : makeNanosheet)(slot(at('cell'), [0, 0, -34])),
    makeChannel(slot(at('transistor'), fin ? [0, FIN_H * 0.6, node.finPitch / 2] : [0, NS.sheetY[1], 12])),
    makeLattice(slot(at('channel'), FRONT_CELL)),
    makeAtom(slot(at('lattice'), ATOM_SITE)),
  ];
}

/** Bench to atom for one chip. `anchor` is the top of its main die on the bench. */
export function chipRoute(chip: Chip, anchor: Vec3): StageDef[] {
  const node = NODES[chip.node];
  const { stage, door, inner } = makeDie(chip, anchor);
  const [w, d] = [door[3] * 1000, door[5] * 1000];
  const slot = { chip: chip.id, node, parent: chip.id, anchor: [door[0], H + 0.001, door[2]] as Vec3 };
  const core = inner === 'cpu' ? makeCore(slot, w, d) : makeGpuCore(slot, w, d);
  const next = inner === 'cpu' ? coreDoor(w, d) : gpuCoreDoor(w, d);
  return [stage, core, ...descend(chip.id, core.id, next, node)];
}
