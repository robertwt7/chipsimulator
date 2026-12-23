import type { BoxItem } from '../../engine/kit';
import type { Box } from '../../engine/types';
import type { Flat, Node } from '../nodes';

export const flatOf = (node: Node): Flat => node.flat!;

/** Shape of one flat transistor in nm. x runs along the current, and y = 0 is the silicon surface. Heights include `stretch`. */
export function dims(node: Node) {
  const f = flatOf(node);
  const v = f.stretch;
  const L = node.gateLength / 2;
  const G = node.gatePitch;
  const SP = L + f.spacer;
  /** Contact plug, centred halfway to the next gate. */
  const plug = Math.max(node.gateLength * 0.5, (G - 2 * SP) * 0.5);
  return {
    f, v, L, G, SP, plug,
    /** Where the silicon ends and the isolation starts. */
    edge: G / 2 + plug * 0.95,
    oxide: f.oxide * v,
    gate: f.gateH * v,
    junction: f.junction * v,
    /** The shallow part that reaches under the spacer. */
    tip: (f.spacer ? f.junction * 0.35 : f.junction) * v,
    iso: f.isolationDepth * v,
    /** How far down small transistors are drawn. Their isolation goes deeper than the view has room for. */
    cut: Math.max(G * 0.5, f.junction * v * 1.5),
    /** Bottom and top of the first metal. */
    m0: f.gateH * 2.1 * v,
    m1: (f.gateH * 2.1 + Math.min(f.stack[0][1], f.gateH * 2.2)) * v,
    /** How much of the transistor's width is drawn behind the cut. */
    deep: G * 0.8,
    size: G * 2.46,
  };
}
export type Dims = ReturnType<typeof dims>;

export const flatSize = (node: Node) => dims(node).size;

/** Box from corners. */
export const span = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c?: string): BoxItem => ({
  p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0], c,
});
export const hit = (b: BoxItem): Box => [...b.p, ...b.s];

/** Plain reading of a length given in nm. */
export const len = (nm: number) => (nm >= 1000 ? `${+(nm / 1000).toPrecision(2)} µm` : `${+nm.toPrecision(3)} nm`);

/** Long gates need a stop between the transistor and its atoms. */
export const EDGE_FROM = 400;
export const edgeSize = (node: Node) => Math.sqrt(flatSize(node) * 60);

export const INK = {
  body: '#5d6a88', n: '#3fb394', p: '#e08a4c', glass: '#a9cfe2', gate: '#c25a48', metalGate: '#b183e8',
  spacer: '#5fd0b4', silicide: '#c98f5a', tungsten: '#c3cbd8', aluminium: '#dfe3ea', copper: '#ee9a4e',
};
