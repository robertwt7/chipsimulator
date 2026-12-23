import type { StageDef, Vec3 } from '../../engine/types';
import { atomRoute } from '../atom';
import type { Chip } from '../chips';
import { atomSite, makeLattice } from '../lattice';
import { NODES } from '../nodes';
import { BASE_AT, makeNpn } from './npn';
import { DOPANTS_AT, makeBase } from './base';
import type { CircuitId } from './circuits';
import { makeBipolarDie } from './die';
import { CELL_AT, makeDopants } from './dopants';

/** From the die of a bipolar chip down to an atom. */
export function bipolarRoute(chip: Chip, circuit: CircuitId, anchor: Vec3): StageDef[] {
  const { stage, door } = makeBipolarDie(chip, circuit, anchor);
  const slot = (above: string, where: Vec3) => ({ chip: chip.id, node: NODES[chip.node], parent: above, anchor: where });
  const at = (key: string) => `${chip.id}/${key}`;
  return [
    stage,
    makeNpn(slot(chip.id, door)),
    makeBase(slot(at('npn'), BASE_AT)),
    makeDopants(slot(at('base'), DOPANTS_AT)),
    makeLattice(slot(at('dopants'), CELL_AT)),
    ...atomRoute(slot(at('lattice'), atomSite('sheet'))),
  ];
}
