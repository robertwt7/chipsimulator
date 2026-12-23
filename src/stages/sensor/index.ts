import type { StageDef, Vec3 } from '../../engine/types';
import { atomRoute } from '../atom';
import { EDGE_FROM } from '../flat/dims';
import { makeEdge } from '../flat/edge';
import { flatLattice, flatSliceOrigin, makeFlatSlice } from '../flat/slice';
import { makeFlatTransistor } from '../flat/transistor';
import { atomSite, makeLattice } from '../lattice';
import type { Node } from '../nodes';
import { makeOutput } from './ccd/output';
import { cornerOf, makeRows } from './ccd/rows';
import { makePixel } from './pixel';
import { makePixels, type Sensor } from './pixels';

export type { Sensor } from './pixels';

/** From a die `view` mm wide, by way of its pixels, down to the nucleus. */
export function sensorRoute(chip: string, s: Sensor, node: Node, anchor: Vec3, view: number): StageDef[] {
  const at = (key: string) => `${chip}/${key}`;
  const slot = (above: string, where: Vec3) => ({ chip, node, parent: above, anchor: where });
  // The charge of a CCD comes out at a corner, so that is where its route goes in.
  const [w, d] = cornerOf(s);
  const corner: Vec3 = [anchor[0] + (s.px[0] * s.um - w) / 2000, anchor[1], anchor[2] + (s.px[1] * (s.uy ?? s.um) - d) / 2000];
  const pixels = s.path ? makeRows({ chip, parent: chip, anchor: corner }, s, view * 1000, at('pixel')) : makePixels({ chip, parent: chip, anchor }, s, view * 1000, at('pixel'));
  const edge = node.gateLength >= EDGE_FROM;
  const pixel = (s.path ? makeOutput : makePixel)({ chip, parent: at('pixels'), anchor: pixels.door }, s, at('transistor'));
  const wide = slot(at('pixel'), pixel.door);
  const above = slot(at(edge ? 'edge' : 'transistor'), flatSliceOrigin(wide));
  return [
    pixels.stage,
    pixel.stage,
    makeFlatTransistor(wide),
    ...(edge ? [makeEdge(slot(at('transistor'), [node.gateLength / 2, 0, 0]))] : []),
    makeFlatSlice(above),
    makeLattice(slot(at('slice'), flatLattice(above))),
    ...atomRoute(slot(at('lattice'), atomSite('sheet'))),
  ];
}
