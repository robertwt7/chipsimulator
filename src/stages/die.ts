import { dieShade, tsl as t } from '../engine/kit';
import type { Box, Part, StageDef, Vec3 } from '../engine/types';
import type { Chip } from './chips';
import { NODES } from './nodes';
import { item, slab } from './shared';

/** Block height on a die, mm. Real blocks are flat; this is for legibility. */
export const H = 0.05;

type Kind = 'big' | 'small' | 'cache' | 'gpu' | 'ai' | 'media' | 'misc' | 'io';
const LOOK: Record<Kind, { color: string; freqs: number[]; glow: number }> = {
  big: { color: '#f0a640', freqs: [9, 34, 130, 520], glow: 0.25 },
  small: { color: '#e6cf5c', freqs: [9, 34, 130], glow: 0.2 },
  cache: { color: '#6a78e0', freqs: [9, 45, 180], glow: 0 },
  gpu: { color: '#3fb59a', freqs: [10, 36, 140, 520], glow: 0.3 },
  ai: { color: '#e0628a', freqs: [14, 48, 160], glow: 0.35 },
  media: { color: '#58a8d8', freqs: [8, 30, 120], glow: 0 },
  misc: { color: '#8fa3a0', freqs: [8, 30, 120], glow: 0 },
  io: { color: '#b98d62', freqs: [9, 30, 120], glow: 0 },
};

interface Block {
  id: string;
  kind: Kind;
  boxes: Box[];
  name?: string;
  note?: string;
}

interface Layout {
  blocks: Block[];
  /** First box of this block is the way in. */
  door: string;
  /** What the way in opens onto. */
  inner: 'cpu' | 'gpu';
}

/** Lays rectangles out in fractions of the die: [u0, v0, u1, v1] split into cols x rows. */
const gridOn = (W: number, D: number) => (u0: number, v0: number, u1: number, v1: number, cols = 1, rows = 1, count = cols * rows): Box[] => {
  const gap = 0.05;
  const cw = ((u1 - u0) * W) / cols;
  const ch = ((v1 - v0) * D) / rows;
  return Array.from({ length: count }, (_, i) => {
    const x = (u0 - 0.5) * W + (i % cols) * cw;
    const z = (v0 - 0.5) * D + Math.floor(i / cols) * ch;
    return slab(x + gap, z + gap, x + cw - gap, z + ch - gap, 0, H);
  });
};

const CORE_NOTE = 'The fastest cores, used when you are waiting for something. Each tries to do eight or more things on every tick of its clock.';
const SMALL_NOTE = 'Smaller cores that do most of the work on much less power.';
const CACHE_NOTE = 'Memory shared by the cores. Reaching it costs a small fraction of the energy of going out to main memory.';
const IO_NOTE = 'Circuits at the edge that drive signals off the chip. They barely shrink from one process to the next, so they take up more of each new die.';

function layout(chip: Chip): Layout {
  const { w, d } = chip.dies[0];
  const at = gridOn(w, d);
  const p = chip.plan;
  const edge: Box[] = [...at(0, 0, 0.05, 1), ...at(0.955, 0, 1, 1), ...at(0.05, 0, 0.955, 0.045), ...at(0.05, 0.955, 0.955, 1)];

  if (p.kind === 'soc') {
    const rows = Math.ceil(p.big / 2);
    const gpuRows = p.gpu >= 8 ? 2 : Math.ceil(p.gpu / 3);
    return {
      door: 'big',
      inner: 'cpu',
      blocks: [
        { id: 'big', kind: 'big', name: 'Performance core', note: CORE_NOTE, boxes: at(0.06, 0.055, 0.46, 0.3, p.big / rows, rows) },
        { id: 'gpu', kind: 'gpu', name: 'Graphics', note: 'Large cores that run the same small program on thousands of pixels at once.', boxes: at(0.475, 0.055, 0.945, 0.5, Math.ceil(p.gpu / gpuRows), gpuRows, p.gpu) },
        { id: 'ai', kind: 'ai', name: 'AI engine', note: 'Blocks of multipliers for neural networks: photos, speech, on-device models.', boxes: at(0.4, 0.515, 0.7, 0.77, 4, 4) },
        { id: 'slc', kind: 'cache', name: 'Shared memory', note: CACHE_NOTE, boxes: at(0.06, 0.575, 0.385, 0.77, 2, 1) },
        { id: 'small', kind: 'small', name: 'Efficiency cores', note: SMALL_NOTE, boxes: at(0.06, 0.4, 0.46, 0.5, p.small, 1) },
        { id: 'media', kind: 'media', name: 'Camera and video', note: 'Fixed circuits that process camera images and encode video far more cheaply than a general core could.', boxes: at(0.715, 0.515, 0.945, 0.77, 1, 2) },
        { id: 'l2', kind: 'cache', boxes: [...at(0.06, 0.31, 0.46, 0.39), ...at(0.06, 0.51, 0.385, 0.565)] },
        { id: 'misc', kind: 'misc', boxes: at(0.06, 0.785, 0.945, 0.945, 5, 1) },
        { id: 'io', kind: 'io', name: 'Memory interface', note: IO_NOTE, boxes: edge },
      ],
    };
  }

  if (p.kind === 'cpu') {
    // Share the width by core count; a large core takes over three times the room of a small one.
    const right = 0.055 + 0.89 * ((p.big * 4) / (p.big * 4 + p.small * 1.2));
    const cols = p.big / 2;
    return {
      door: 'big',
      inner: 'cpu',
      blocks: [
        { id: 'big', kind: 'big', name: p.small ? 'Performance core' : 'CPU core', note: CORE_NOTE, boxes: [...at(0.055, 0.055, right, 0.355, cols, 1), ...at(0.055, 0.645, right, 0.945, cols, 1)] },
        { id: 'l3', kind: 'cache', name: 'Shared memory', note: CACHE_NOTE, boxes: at(0.055, 0.365, right, 0.635, cols * 2, 2) },
        ...(p.small ? [{ id: 'small', kind: 'small' as const, name: 'Efficiency cores', note: SMALL_NOTE, boxes: at(right + 0.015, 0.055, 0.945, 0.945, p.small > 12 ? 4 : 3, 4) }] : []),
        { id: 'io', kind: 'io', name: 'Die-to-die links', note: 'Short, dense connections to the other dies in the package.', boxes: edge },
      ],
    };
  }

  const half = p.rows / 2;
  return {
    door: 'units',
    inner: 'gpu',
    blocks: [
      { id: 'units', kind: 'gpu', name: 'Shader core', note: `The repeating tile. There are ${p.cols * p.rows} drawn here, and each one works on many numbers in lockstep.`, boxes: [...at(0.075, 0.05, 0.925, 0.45, p.cols, half), ...at(0.075, 0.55, 0.925, 0.95, p.cols, half)] },
      { id: 'l2', kind: 'cache', name: 'Shared memory', note: CACHE_NOTE, boxes: at(0.075, 0.455, 0.925, 0.51, 16, 1) },
      { id: 'front', kind: 'ai', name: 'Work scheduler', note: 'Receives work from the CPU and hands it out to the shader cores.', boxes: at(0.075, 0.515, 0.925, 0.545, 4, 1) },
      { id: 'io', kind: 'io', name: 'Memory interface', note: IO_NOTE, boxes: [...at(0, 0, 0.068, 1, 1, 6), ...at(0.932, 0, 1, 1, 1, 6), ...at(0.075, 0, 0.925, 0.042), ...at(0.075, 0.958, 0.925, 1)] },
    ],
  };
}

export interface DieStage {
  stage: StageDef;
  door: Box;
  inner: Layout['inner'];
}

export function makeDie(chip: Chip, anchor: Vec3): DieStage {
  const { w, d } = chip.dies[0];
  const plan = layout(chip);
  const door = plan.blocks.find((b) => b.id === plan.door)!.boxes[0];
  const node = NODES[chip.node];
  const parts: Part[] = plan.blocks
    .filter((b) => b.name)
    .map((b) => ({ id: b.id, name: b.name!, note: b.note!, boxes: b.boxes, enter: b.id === plan.door ? `${chip.id}/core` : undefined }));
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
    backdrop: chip.plan.kind === 'gpu' ? ['#2c4a34', '#08130c'] : chip.plan.kind === 'cpu' ? ['#5a2c22', '#170806'] : ['#1f5a58', '#07191d'],
    mainChild: `${chip.id}/core`,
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
          color, metal: 0.7, rough: 0.36, shade: dieShade(freqs, 0.2),
          glow: glow ? t.color(color).mul(t.sin(kit.time.mul(1.7).add(t.attribute('aSeed', 'float').mul(20))).mul(0.5).add(0.5).pow(3)).mul(glow) : undefined,
        });
      }
      // Traffic: from every major block along the streets to the shared memory.
      const hubBox = plan.blocks.find((b) => b.kind === 'cache')!.boxes[0];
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
  return { stage, door, inner: plan.inner };
}
