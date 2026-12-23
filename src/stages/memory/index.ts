import type { StageDef, Vec3 } from '../../engine/types';
import { makeBit } from '../bit';
import type { MemoryCell } from '../floorplan';
import type { Node } from '../nodes';
import { makeArray } from './array';
import { makeFlatDram, makeTallDram, makeThreeDram } from './dram';
import { makeStack, makeStackCells, makeTrapCells } from './flash';

export interface Memory {
  cell: MemoryCell;
  /** Smallest feature, nm. */
  f: number;
  /** Metal layers, for 3D flash. */
  layers?: number;
}

/** The first stage inside a memory array `view` mm wide, or null for kinds with no picture of their own. */
export const memoryDoor = (chip: string, m: Memory) => (m.cell === 'rram' ? null : `${chip}/array`);

/** From a die `view` mm wide down to the cells. */
export function memoryRoute(chip: string, m: Memory, node: Node, parent: string, anchor: Vec3, view: number): StageDef[] {
  if (m.cell === 'rram') return [];
  const [top, inside] = [`${chip}/array`, `${chip}/cells`];
  const make = (id: string, above: string, where: Vec3): StageDef[] => {
    const slot = { id, parent: above, anchor: where, f: m.f };
    switch (m.cell) {
      case 'dram3': return [makeThreeDram(slot)];
      case 'dram-flat': return [makeFlatDram(slot)];
      case 'dram': return [makeTallDram(slot)];
      case 'sram': return [{ ...makeBit({ chip, node, parent: above, anchor: where }, true), id }];
      case 'vnand': {
        const { stage, door } = makeStack({ ...slot, id }, m.layers ?? 64, `${chip}/string`);
        return [stage, makeStackCells({ id: `${chip}/string`, parent: id, anchor: door, f: m.f }, m.layers ?? 64)];
      }
      default: return [makeTrapCells(slot, m.cell as 'eprom' | 'nor' | 'nand' | 'rom')];
    }
  };
  // Straight in when the cells are large enough to find; otherwise by way of a patch of the array.
  const direct = make(top, parent, anchor);
  const width = direct[0].size * direct[0].unit * 1e6;
  if ((view * 1000) / width < 45) return direct;
  const size = Math.sqrt(view * 1000 * width);
  const pitch: [number, number] = m.cell === 'vnand' ? [145, 125] : m.cell === 'sram' ? [node.gatePitch * 2, Math.sqrt(node.sram * 1e6 * 1.6)] : [m.f * 2, m.f * 2];
  return [makeArray(top, parent, anchor, m.cell, size, pitch, inside), ...make(inside, top, [0, size * 0.008, 0])];
}
