import { tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { Box, StageDef, Vec3 } from '../../engine/types';
import type { Chip } from '../chips';
import { CIRCUITS, draw, PAD, PIECES, simulate, tally, type CircuitId, type Kind } from './circuits';

export const INK = { p: '#8a6f9e', tub: '#4f6f9c', base: '#d58a5a', emitter: '#46b894', ring: '#2d3148', metal: '#dfe3ea', glass: '#a9cfe2' };
const WIRE = 13;

/** The whole chip, few enough parts to draw every one. */
export function makeBipolarDie(chip: Chip, circuit: CircuitId, anchor: Vec3): { stage: StageDef; door: Vec3 } {
  const [W, D] = [chip.dies[0].w * 1000, chip.dies[0].d * 1000];
  const spec = CIRCUITS[circuit];
  const plan = draw(circuit, W, D);
  const first = plan.pieces.find((p) => p.kind === 'n')!;
  const door: Vec3 = [first.x, 0, first.z];
  const n = tally(circuit);
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  const around = (g: number): Box => {
    const own = plan.pieces.filter((p) => p.group === g);
    const lo = (f: (p: (typeof own)[number]) => number) => Math.min(...own.map(f));
    const [x0, x1, z0, z1] = [lo((p) => p.x - PIECES[p.kind].w / 2), -lo((p) => -p.x - PIECES[p.kind].w / 2), lo((p) => p.z - PIECES[p.kind].d / 2), -lo((p) => -p.z - PIECES[p.kind].d / 2)];
    return [(x0 + x1) / 2, 6, (z0 + z1) / 2, x1 - x0, 12, z1 - z0];
  };
  const stage: StageDef = {
    id: chip.id,
    parent: `${chip.id}/package`,
    title: chip.name,
    short: chip.name,
    unit: 1e-6,
    size: Math.max(W, D) * 1.42,
    anchor,
    yaw: 0.34,
    pitch: 0.95,
    backdrop: ['#5c4a1e', '#1a1405'],
    mainChild: `${chip.id}/npn`,
    story: chip.story,
    facts: [...chip.facts.filter(([k]) => k !== 'Process' && k !== 'Transistors'), ['Transistors', String(n.transistors)], ['Resistors', String(n.resistors)], ...(n.diodes ? [['Diodes', String(n.diodes)] as [string, string]] : []), ...(n.capacitors ? [['Capacitors', String(n.capacitors)] as [string, string]] : []), ['Transistor type', 'bipolar']],
    parts: [
      { id: 'npn', name: 'One transistor', enter: `${chip.id}/npn`, boxes: [[door[0], 8, door[2], 140, 16, 70]], note: 'Large enough to see with a magnifying glass. It works on a different principle from the switches in a modern processor. Go in to see how.' },
      ...spec.groups.map((g, i) => ({ id: g.id, name: g.name, note: g.note, boxes: [around(i)] })),
      ...plan.pads.map(({ x, z }, i) => ({ id: `pad${i + 1}`, name: cap(spec.pads[i][0]), label: false, boxes: [[x, 8, z, PAD, 16, PAD]] as Box[], note: `Pin ${i + 1}. A gold wire runs from this square of bare metal to the package.` })),
    ],
    build(kit) {
      kit.boxes([{ p: [0, -14, 0], s: [W, 28, D] }], { color: INK.ring, metal: 0.4, rough: 0.55, edge: 0.2 });
      const solid: BoxItem[] = [];
      const metal: BoxItem[] = [];
      const at = (into: BoxItem[], c: string, x: number, z: number, w: number, d: number, h: number, y = 0) => into.push({ p: [x, y + h / 2, z], s: [w, h, d], c });
      const contact = (x: number, z: number) => at(metal, INK.metal, x, z, 13, 13, WIRE);
      const shape: Record<Kind, (x: number, z: number) => void> = {
        n(x, z) {
          at(solid, INK.tub, x - 2, z, 136, 64, 3);
          at(solid, INK.base, x - 23, z, 78, 48, 5);
          at(solid, INK.emitter, x - 40, z, 28, 32, 7);
          at(solid, INK.emitter, x + 42, z, 24, 48, 5);
        },
        m(x, z) {
          at(solid, INK.tub, x, z, 156, 64, 3);
          at(solid, INK.base, x - 21, z, 112, 48, 5);
          at(solid, INK.emitter, x - 60, z, 24, 30, 7);
          at(solid, INK.emitter, x + 20, z, 24, 30, 7);
          at(solid, INK.emitter, x + 62, z, 24, 48, 5);
        },
        p(x, z) {
          at(solid, INK.tub, x + 2, z, 136, 84, 3);
          at(solid, INK.base, x, z, 100, 74, 5);
          at(solid, INK.tub, x, z, 58, 44, 5.4);
          at(solid, INK.base, x, z, 28, 26, 7);
          at(solid, INK.emitter, x + 60, z, 16, 60, 5);
        },
        d(x, z) {
          at(solid, INK.base, x, z, 84, 54, 4);
          at(solid, INK.emitter, x + 20, z, 32, 36, 6);
        },
        r(x, z) {
          at(solid, INK.tub, x, z, 138, 58, 2);
          for (const v of [-20, 0, 20]) at(solid, INK.base, x, z + v, 128, 10, 4.5);
          at(solid, INK.base, x + 59, z - 10, 10, 30, 4.5);
          at(solid, INK.base, x - 59, z + 10, 10, 30, 4.5);
        },
        c(x, z) {
          at(solid, INK.emitter, x, z, 238, 296, 4);
          at(solid, INK.glass, x, z, 226, 286, 6);
          at(metal, INK.metal, x, z, 212, 276, 11);
          contact(x - 112, z);
          contact(x + 112, z);
        },
      };
      for (const p of plan.pieces) {
        shape[p.kind](p.x, p.z);
        for (const [x, z] of PIECES[p.kind].pins) contact(p.x + x, p.z + z);
      }
      kit.boxes(solid, { metal: 0.45, rough: 0.4, edge: 0.3 });
      kit.boxes(metal, { metal: 0.9, rough: 0.3, edge: 0.2 });

      // Each wire is as bright as what it carries: its pad, or the block it belongs to.
      const groups = spec.groups.length;
      const levels = t.uniformArray(new Array(groups + plan.pads.length).fill(0), 'float');
      const glow = '#ffce6b';
      plan.pads.length && kit.boxes(plan.pads.map(({ x, z }) => ({ p: [x, WIRE / 2, z] as Vec3, s: [PAD, WIRE + 3, PAD] as Vec3 })), { color: INK.metal, metal: 0.9, rough: 0.32, edge: 0.4, glow: t.color(glow).mul(t.vertexStage(levels.element(t.int(t.instanceIndex).add(groups)))).mul(0.9) });
      for (let k = 0; k < groups + plan.pads.length; k++) {
        const runs = plan.wires.filter((w) => (w.pad === undefined ? w.group : groups + w.pad) === k).flatMap((w) => w.runs.map((r) => ({ ...r, wide: w.pad !== undefined })));
        if (!runs.length) continue;
        const lit = levels.element(t.int(k));
        const draw = (under: boolean, color: string, y: number, h: number, metal: number) => {
          const items = runs.filter((r) => r.under === under).map((r): BoxItem => {
            const w = r.wide ? 12 : 8;
            return { p: [(r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2], s: [Math.abs(r.x1 - r.x0) + w, h, Math.abs(r.z1 - r.z0) + w] };
          });
          if (items.length) kit.boxes(items, { color, metal, rough: 0.35, edge: 0.15, glow: t.color(glow).mul(lit).mul(under ? 0.25 : 0.8) });
        };
        draw(false, INK.metal, WIRE + 1.5, 4, 0.9);
        // A dive under another wire, through a strip of doped silicon.
        draw(true, INK.emitter, 5, 6, 0.4);
      }
      const sim = simulate(circuit);
      const shown = new Array(groups + plan.pads.length).fill(0);
      return {
        controls: sim.controls,
        update(dt, time) {
          const s = sim.step(dt, time);
          [...s.groups, ...s.pads].forEach((v, i) => (shown[i] += (v - shown[i]) * Math.min(1, dt * 16)));
          levels.array.splice(0, shown.length, ...shown);
        },
      };
    },
  };
  return { stage, door };
}
