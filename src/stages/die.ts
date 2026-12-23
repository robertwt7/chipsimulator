import { dieShade, tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, Part, StageDef, Vec3 } from '../engine/types';
import type { Chip } from './chips';
import { H, layout, type Kind, type Layout } from './floorplan';
import { NODES } from './nodes';
import { item } from './shared';

const LOOK: Record<Kind, { color: string; freqs: number[]; glow: number }> = {
  big: { color: '#f0a640', freqs: [9, 34, 130, 520], glow: 0.25 },
  small: { color: '#e6cf5c', freqs: [9, 34, 130], glow: 0.2 },
  cache: { color: '#6a78e0', freqs: [9, 45, 180], glow: 0 },
  gpu: { color: '#3fb59a', freqs: [10, 36, 140, 520], glow: 0.3 },
  ai: { color: '#e0628a', freqs: [14, 48, 160], glow: 0.35 },
  media: { color: '#58a8d8', freqs: [8, 30, 120], glow: 0 },
  misc: { color: '#8fa3a0', freqs: [8, 30, 120], glow: 0 },
  io: { color: '#b98d62', freqs: [9, 30, 120], glow: 0 },
  pixels: { color: '#33506b', freqs: [40, 160, 640], glow: 0 },
};

const BACKDROP: Record<Chip['plan']['kind'], [string, string]> = {
  soc: ['#1f5a58', '#07191d'], cpu: ['#5a2c22', '#170806'], gpu: ['#2c4a34', '#08130c'], early: ['#75571d', '#231604'], classic: ['#5f3a1c', '#1a0d04'],
  mesh: ['#5a2c22', '#170806'], pipeline: ['#2c4a34', '#08130c'], memory: ['#3a3f7a', '#0b0c1f'], fpga: ['#1f5a58', '#07191d'], mcu: ['#3d5a26', '#101a08'], bipolar: ['#5c4a1e', '#1a1405'], tiles: ['#6a1f42', '#19060f'],
  tpu: ['#6a1f42', '#19060f'], switch: ['#28506a', '#081720'], sensor: ['#27507a', '#071420'],
};

export interface DieStage {
  stage: StageDef;
  door: Box;
  inner: Layout['inner'];
  /** The second way in, if there is one. */
  side?: Box;
  /** The strip of inputs and outputs nearest the left edge, which opens onto the chip's edge. */
  rim?: Box;
}

/** `next` names the stage below, given what the way in opens onto. */
export function makeDie(chip: Chip, anchor: Vec3, next: (inner: Layout['inner']) => string, side?: string): DieStage {
  const { w, d } = chip.dies[0];
  const plan = layout(chip);
  const door = plan.blocks.find((b) => b.id === plan.door)!.boxes[0];
  const node = NODES[chip.node];
  const child = next(plan.inner);
  /** Scales patterns and gaps for dies much smaller or larger than a phone chip. */
  const fine = Math.min(1, 9 / Math.max(w, d));
  const { kind } = chip.plan;
  const count = chip.transistors ?? Infinity;
  // The oldest chips had simpler protection than the one drawn there.
  const io = node.flat && node.flat.logic !== 'cmos' ? undefined : plan.blocks.find((b) => b.kind === 'io' && b.name && b.id !== plan.door && b.id !== plan.side);
  const far = (b: Box) => (b[0] - b[3] / 2) * 4 + Math.abs(b[2]);
  const rim = io && [...io.boxes].sort((a, b) => far(a) - far(b))[0];
  const parts: Part[] = plan.blocks
    .filter((b) => b.name)
    .map((b) => ({ id: b.id, name: b.name!, note: b.note!, boxes: b.boxes, enter: b.id === plan.door ? child : b.id === plan.side ? side : b === io ? `${chip.id}/rim` : undefined }));
  const stage: StageDef = {
    id: chip.id,
    parent: `${chip.id}/package`,
    title: chip.name,
    short: chip.name,
    unit: 1e-3,
    size: Math.max(w, d) * 1.42,
    anchor,
    yaw: 0.5,
    pitch: 0.85,
    backdrop: BACKDROP[kind],
    mainChild: child,
    linger: 0.3,
    story: chip.story,
    facts: [...chip.facts, ['Transistor type', node.blurb]],
    parts,
    build(kit) {
      kit.boxes([{ p: [0, 0.004, 0], s: [w, 0.008, d] }], { color: '#22383f', metal: 0.6, rough: 0.5, edge: 0 });
      for (const kind of Object.keys(LOOK) as Kind[]) {
        const boxes = plan.blocks.filter((b) => b.kind === kind).flatMap((b) => b.boxes);
        if (!boxes.length) continue;
        const { color, freqs, glow } = LOOK[kind];
        kit.boxes(boxes.map((b) => item(b)), {
          color, metal: 0.7, rough: 0.36, shade: dieShade(freqs.map((f) => f * fine), 0.2),
          glow: glow ? t.color(color).mul(t.sin(kit.time.mul(1.7).add(t.attribute('aSeed', 'float').mul(20))).mul(0.5).add(0.5).pow(3)).mul(glow) : undefined,
        });
      }
      // Memory has its own view of single cells further in.
      if (count <= 10_000 && !plan.side) kit.boxes(flecks(kit.rand, plan.blocks.filter((b) => b.kind !== 'io').flatMap((b) => b.boxes), count, w), { color: '#f0e2ae', metal: 0.3, rough: 0.5, edge: 0.2 });
      // Traffic: from every major block along the streets to the shared memory, or to the main block where there is none.
      const hubBox = (plan.blocks.find((b) => b.kind === 'cache') ?? plan.blocks.find((b) => b.id === plan.door)!).boxes[0];
      const y = H + 0.004 * w;
      const spine = hubBox[2] - hubBox[5] / 2;
      const ends = plan.blocks.flatMap((b) => b.boxes.filter((_, i) => i % Math.ceil(b.boxes.length / 6) === 0));
      const routes = ends.flatMap((b) => {
        const x = b[0] - b[3] / 2;
        const turn: Vec3 = [x, y, spine];
        return [{ a: [x, y, b[2]] as Vec3, b: turn }, { a: turn, b: [hubBox[0], y, spine] as Vec3 }]
          .map((r) => ({ ...r, len: Math.hypot(r.a[0] - r.b[0], r.a[2] - r.b[2]) }))
          .filter((r) => r.len > 0.03 * w)
          .map(({ a, b: e, len }) => ({ a, b: e, n: Math.ceil((len / w) * 10) }));
      });
      kit.packets(routes, { size: w * 0.0045, speed: w * 0.11, color: '#ffe08a', gain: 2 });
    },
  };
  return { stage, door, rim, inner: plan.inner, side: plan.blocks.find((b) => b.id === plan.side)?.boxes[0] };
}

/** One fleck per transistor, spread over the blocks by area. */
function flecks(rand: () => number, blocks: Box[], count: number, w: number): BoxItem[] {
  const area = blocks.reduce((s, b) => s + b[3] * b[5], 0);
  const out: BoxItem[] = [];
  blocks.forEach((b, i) => {
    const n = i === blocks.length - 1 ? count - out.length : Math.round((count * b[3] * b[5]) / area);
    const cols = Math.ceil(Math.sqrt((n * b[3]) / b[5]));
    const rows = Math.ceil(n / cols);
    const k = Math.min(0.03, (b[3] / cols) * 0.7, w / 60);
    for (let q = 0; q < n; q++)
      out.push({ p: [b[0] + (((q % cols) + 0.5) / cols - 0.5) * b[3] * 0.96, H + 0.004, b[2] + ((Math.floor(q / cols) + 0.5) / rows - 0.5) * b[5] * 0.96], s: rand() > 0.5 ? [k, 0.008, k / 2] : [k / 2, 0.008, k] });
  });
  return out;
}
