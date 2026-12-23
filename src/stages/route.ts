import type { StageDef, Vec3 } from '../engine/types';
import { makeAdder } from './adder';
import { atomRoute } from './atom';
import { bipolarRoute } from './bipolar';
import { makeBit } from './bit';
import { makeCell, pairAt } from './cell';
import { frontCell, makeChannel } from './channel';
import type { Chip } from './chips';
import { coreDoor, makeCore } from './core';
import { makeDie } from './die';
import { makeFab } from './fab';
import { makeFinfet } from './finfet';
import { makeFlatCell, flatPair } from './flat/cell';
import { EDGE_FROM } from './flat/dims';
import { makeEdge } from './flat/edge';
import { makeFlatFab } from './flat/fab';
import { flatLattice, flatSliceOrigin, makeFlatSlice } from './flat/slice';
import { makeFlatTransistor } from './flat/transistor';
import { H } from './floorplan';
import { hasFloors, makeFloors } from './floors';
import { makeFlop } from './flop';
import { gpuCoreDoor, makeGpuCore } from './gpu-core';
import { makeInside } from './inside';
import { atomSite, makeLattice } from './lattice';
import { adderDoor, bitDoor, floorsDoor, flopDoor, hasFlop, logicSize, makeLogic } from './logic';
import { memoryDoor, memoryRoute } from './memory';
import { besideRoute } from './memory/stack';
import { makeNanosheet } from './nanosheet';
import { NODES, type Node } from './nodes';
import { makePackage } from './package';
import { makeRim, RIM_IN } from './rim';
import { makeWiredPackage } from './package-wired';
import type { Lie } from './shared';
import { makeQueue } from './chores/queue';
import { makeSerial } from './chores/serial';
import { makeTimer } from './chores/timer';
import { makeMatrix } from './matrix/grid';
import { makeFilter } from './signal/filter';
import { sensorRoute } from './sensor';
import { makeNote } from './sound/note';
import { makeSprites } from './picture/sprites';
import { makeSlice, sliceOrigin } from './slice';
import { makePrint } from './print';
import { makeWires, printDoor, wiresDoor } from './wires';

/** The first stage below a die or core that is `view` metres wide. Small old chips have no room for a sea of logic. */
export type Entry = 'core' | 'logic' | 'wires';
export const entryFor = (view: number, node: Node): Exclude<Entry, 'core'> => (view / (logicSize(node) * 1e-6) > 1.9 ? 'logic' : 'wires');

/** Everything below a core or die, for any chip on a given process. */
export function descend(chip: string, parent: string, anchor: Vec3, node: Node, from: Exclude<Entry, 'core'> = 'logic'): StageDef[] {
  const at = (key: string) => `${chip}/${key}`;
  const slot = (above: string, where: Vec3) => ({ chip, node, parent: above, anchor: where });
  const top = from === 'logic' ? [makeLogic(slot(parent, anchor)), makeBit(slot(at('logic'), bitDoor(node))), makeAdder(slot(at('logic'), adderDoor(node))), ...(hasFlop(node) ? [makeFlop(slot(at('logic'), flopDoor(node)))] : []), ...(hasFloors(node) ? [makeFloors(slot(at('logic'), floorsDoor(node)))] : []), makeWires(slot(at('logic'), [0, 0, 0]))] : [makeWires(slot(parent, anchor))];
  top.push(makePrint(slot(at('wires'), printDoor(node))));
  const here = slot(at('wires'), wiresDoor(node));

  if (node.kind === 'planar') {
    const pair = flatPair(node);
    const edge = node.gateLength >= EDGE_FROM;
    const above = slot(at(edge ? 'edge' : 'transistor'), flatSliceOrigin(here));
    return [
      ...top,
      makeFlatCell(here),
      makeFlatTransistor(slot(at('cell'), pair.driver)),
      makeFlatFab(slot(at('cell'), pair.load)),
      ...(edge ? [makeEdge(slot(at('transistor'), [node.gateLength / 2, 0, 0]))] : []),
      makeFlatSlice(above),
      makeLattice(slot(at('slice'), flatLattice(here))),
      ...atomRoute(slot(at('lattice'), atomSite('sheet'))),
    ];
  }

  const fin = node.kind === 'finfet';
  const lie: Lie = fin ? 'fin' : 'sheet';
  return [
    ...top,
    makeCell(here),
    (fin ? makeFinfet : makeNanosheet)(slot(at('cell'), [0, 0, -pairAt(node)])),
    makeFab(slot(at('cell'), [0, 0, pairAt(node)])),
    makeSlice(slot(at('transistor'), sliceOrigin(here))),
    makeChannel(slot(at('slice'), [0, 0, 0])),
    makeLattice(slot(at('channel'), frontCell(lie))),
    ...atomRoute(slot(at('lattice'), atomSite(lie))),
  ];
}

/** Package to atom for one chip. `anchor` is the centre of its package on whatever it lies on, level with the top of the die. */
export function chipRoute(chip: Chip, anchor: Vec3): StageDef[] {
  const node = NODES[chip.node];
  if (chip.plan.kind === 'bipolar') return [makeWiredPackage(chip, anchor), ...bipolarRoute(chip, chip.plan.circuit, [chip.dies[0].x, 0, chip.dies[0].z])];
  const { w, d } = chip.dies[0];
  const at = (key: string) => `${chip.id}/${key}`;
  // A block's stage is about 1.45 times as wide as the block.
  const below = (mm: number) => entryFor(mm * 1.45e-3, node);
  const plan = chip.plan.kind === 'memory' ? chip.plan : null;
  const { stage, door, inner, side, rim } = makeDie(chip, [chip.dies[0].x, 0, chip.dies[0].z], (kind) => at(kind === 'sensor' ? 'pixels' : kind ? 'core' : entryFor(Math.max(w, d) * 1.42e-3, node)), (plan && memoryDoor(chip.id, plan)) ?? undefined);
  const cells = plan && side ? memoryRoute(chip.id, plan, node, chip.id, [side[0], H + 0.001, side[2]], stage.size) : chip.package.wired ? [] : besideRoute(chip);
  if (rim) cells.push(makeRim({ chip: chip.id, node, parent: chip.id, anchor: [rim[0] - rim[3] / 2 + Math.min(RIM_IN, rim[3] / 2), H + 0.001, rim[2]] }, !!chip.package.wired, stage.size));
  const top: Vec3 = [door[0], H + 0.001, door[2]];
  const lid = (chip.package.wired ? makeWiredPackage : makePackage)(chip, anchor);
  if (!inner) return [lid, stage, ...cells, ...descend(chip.id, chip.id, top, node, entryFor(Math.max(w, d) * 1.42e-3, node))];
  if (chip.plan.kind === 'sensor') return [lid, stage, ...cells, ...sensorRoute(chip.id, chip.plan, node, top, stage.size)];
  if (inner === 'sensor') throw new Error('Only a sensor has pixels');
  const [cw, cd] = [Math.round(door[3] * 1000), Math.round(door[5] * 1000)];
  const slot = { chip: chip.id, node, parent: chip.id, anchor: top };
  const from = below(Math.max(door[3], door[5]));
  if (inner !== 'cpu' && inner !== 'gpu') {
    const block = inner === 'voice' ? makeNote(slot, cw, cd, at(from)) : inner === 'filter' ? makeFilter(slot, cw, cd, at(from)) : inner === 'timer' ? makeTimer(slot, cw, cd, at(from)) : inner === 'queue' ? makeQueue(slot, cw, cd, at(from)) : inner === 'serial' || inner === 'serial16' ? makeSerial(slot, cw, cd, at(from), inner === 'serial' ? 3 : 16) : inner === 'sprites' ? makeSprites(slot, cw, cd, at(from)) : inner === 'matrix' ? makeMatrix(slot, cw, cd, at(from)) : makeInside(slot, inner, cw, cd, at(from));
    return [lid, stage, ...cells, block.stage, ...descend(chip.id, at('core'), block.door, node, from)];
  }
  const core = inner === 'cpu' ? makeCore(slot, cw, cd) : makeGpuCore(slot, cw, cd);
  return [lid, stage, ...cells, core, ...descend(chip.id, core.id, inner === 'cpu' ? coreDoor(cw, cd) : gpuCoreDoor(cw, cd), node)];
}
