import type { Box } from '../engine/types';
import type { CircuitId } from './bipolar/circuits';
import type { Chip } from './chips';
import type { Sheet } from './inside';
import { logicSize } from './logic';
import type { Memory } from './memory';
import { NODES } from './nodes';
import { slab } from './shared';
import type { Sensor } from './sensor';
import { wiresSize } from './wires';

/** Block height on a die, mm. Real blocks are flat; this is for legibility. */
export const H = 0.05;

/** Early chips whose main block has a page of its own. */
export type Work = 'filter' | 'voice' | 'sprites' | 'timer' | 'queue' | 'serial' | 'serial16';

/** What a die is made of. Counts are of blocks drawn, which match the real chip where they are published. */
export type Plan =
  | { kind: 'soc'; big: number; small: number; gpu: number; simple?: boolean }
  | { kind: 'cpu'; big: number; small: number; simple?: boolean }
  | { kind: 'gpu'; cols: number; rows: number; old?: boolean }
  /** Processors and controllers before about 1989: no caches, one block of everything. */
  | { kind: 'early'; role: 'cpu' | 'video' | 'radio' | 'sound' | 'support' | 'dsp'; work?: Work }
  /** One processor with caches, drawn block by block. */
  | { kind: 'classic'; l2: boolean }
  | { kind: 'mesh'; cores: number }
  | { kind: 'pipeline'; pipes: number }
  | ({ kind: 'memory'; mats: number } & Memory)
  | { kind: 'fpga' }
  | ({ kind: 'sensor' } & Sensor)
  /** A few dozen bipolar transistors. Drawn by `bipolar/`, not here. */
  | { kind: 'bipolar'; circuit: CircuitId }
  /** A small computer with its program and memory on the same die. */
  | { kind: 'mcu'; cores: number; flash: boolean; analog: boolean }
  | { kind: 'tiles'; cols: number; rows: number; work?: 'matrix' }
  /** Google's first TPU, from the floorplan in the paper about it. */
  | { kind: 'tpu' }
  /** A network switch: ports around a crossbar. */
  | { kind: 'switch'; ports: number };
/** `dram3` has three transistors a bit, `dram-flat` a capacitor beside the transistor, and `dram` one standing above it. */
export type MemoryCell = 'dram3' | 'dram-flat' | 'dram' | 'sram' | 'eprom' | 'nor' | 'nand' | 'vnand' | 'rom' | 'rram';

export type Kind = 'big' | 'small' | 'cache' | 'gpu' | 'ai' | 'media' | 'misc' | 'io' | 'pixels';
export interface Block {
  id: string;
  kind: Kind;
  boxes: Box[];
  name?: string;
  note?: string;
}
export interface Layout {
  blocks: Block[];
  /** First box of this block is the way in. */
  door: string;
  /** What the way in opens onto. Null goes straight to the logic. */
  inner: 'cpu' | 'gpu' | Work | 'matrix' | 'sensor' | Sheet | null;
  /** A second way in, through the first box of this block. */
  side?: string;
}

/** Lays rectangles out in fractions of the die: [u0, v0, u1, v1] split into cols x rows. */
const gridOn = (W: number, D: number) => (u0: number, v0: number, u1: number, v1: number, cols = 1, rows = 1, count = cols * rows): Box[] => {
  const gap = Math.min(0.05, ((u1 - u0) * W) / cols / 12, ((v1 - v0) * D) / rows / 12);
  const cw = ((u1 - u0) * W) / cols;
  const ch = ((v1 - v0) * D) / rows;
  return Array.from({ length: count }, (_, i) => {
    const x = (u0 - 0.5) * W + (i % cols) * cw;
    const z = (v0 - 0.5) * D + Math.floor(i / cols) * ch;
    return slab(x + gap, z + gap, x + cw - gap, z + ch - gap, 0, H);
  });
};

/** Width of the strip of circuits around the pixels, mm. Not published, so a guess. */
export const sensorEdge = (s: Sensor): [number, number] => s.edge ?? [Math.min(0.5, (s.px[0] * s.um) / 3500), Math.min(0.5, (s.px[0] * s.um) / 3500)];

const CORE = 'The fastest cores, used when you are waiting for something. Each tries to do eight or more things on every tick of its clock.';
const PLAIN = 'A complete processor. It reads instructions from memory and carries them out one after another, or a few at a time.';
const SMALL = 'Smaller cores that do most of the work on much less power.';
const CACHE = 'Memory shared by the cores. Reaching it costs a small fraction of the energy of going out to main memory.';
const IO = 'Circuits at the edge that drive signals off the chip. They barely shrink from one process to the next, so they take up more of each new die.';
const PADS = 'Squares of bare metal around the edge. Gold or aluminium wires, thinner than a hair, join them to the package.';

export function layout(chip: Chip): Layout {
  const { w, d } = chip.dies[0];
  const at = gridOn(w, d);
  const p = chip.plan;
  const edge: Box[] = [...at(0, 0, 0.05, 1), ...at(0.955, 0, 1, 1), ...at(0.05, 0, 0.955, 0.045), ...at(0.05, 0.955, 0.955, 1)];
  const pads: Box[] = [...at(0.03, 0.005, 0.97, 0.045, 12), ...at(0.03, 0.955, 0.97, 0.995, 12), ...at(0.005, 0.06, 0.045, 0.94, 1, 12), ...at(0.955, 0.06, 0.995, 0.94, 1, 12)];
  const node = NODES[chip.node];
  /** Widest block the next stage can open out of without a gap in the zoom, or without looking the same, mm. */
  const most = Math.min((125 * logicSize(node)) / 1450, Math.max(w, d) * 0.46);
  /** Whether a block this wide has room for a stage of its own above the wiring. */
  const roomy = (mm: number) => (mm * 1.45e6) / wiresSize(node) > 2;
  /** Trims blocks that are too wide, and returns what was cut off to be filled with memory. */
  const trim = (boxes: Box[]) => {
    const rest: Box[] = [];
    const kept = boxes.map(([x, y, z, sx, sy, sz]): Box => {
      const [a, b] = [Math.min(sx, most), Math.min(sz, most)];
      const [x0, z0] = [x - sx / 2, z - sz / 2];
      if (sx - a > sx * 0.04) rest.push([x0 + a + (sx - a) / 2 + 0.02, y, z0 + b / 2, sx - a - 0.04, sy, b]);
      if (sz - b > sz * 0.04) rest.push([x, y, z0 + b + (sz - b) / 2 + 0.02, sx, sy, sz - b - 0.04]);
      return [x0 + a / 2, y, z0 + b / 2, a, sy, b];
    });
    return { kept, rest };
  };
  const own = (rest: Box[]): Block[] => (rest.length ? [{ id: 'own', kind: 'cache', name: 'Private memory', note: 'Memory that belongs to one core alone.', boxes: rest }] : []);

  if (p.kind === 'soc') {
    const rows = Math.ceil(p.big / 2);
    const gpuRows = p.gpu >= 7 ? 2 : Math.ceil(p.gpu / 3);
    // An odd number leaves one row a core short. Its cores are drawn wider, so there is no hole.
    const gpus = Array.from({ length: gpuRows }, (_, r) => at(0.475, 0.055 + (0.445 * r) / gpuRows, 0.945, 0.055 + (0.445 * (r + 1)) / gpuRows, Math.floor((p.gpu + gpuRows - 1 - r) / gpuRows), 1)).flat();
    const big = trim(at(0.06, 0.055, 0.46, 0.3, Math.ceil(p.big / rows), rows, p.big));
    return {
      door: 'big',
      inner: p.simple ? 'simple' : 'cpu',
      blocks: [
        { id: 'big', kind: 'big', name: p.small ? 'Performance core' : 'Processor core', note: p.simple ? PLAIN : CORE, boxes: big.kept },
        ...own(big.rest),
        p.gpu
          ? { id: 'gpu', kind: 'gpu', name: 'Graphics', note: 'Large cores that run the same small program on thousands of pixels at once.', boxes: gpus }
          : { id: 'gpu', kind: 'gpu', name: 'Signal processor', note: 'A processor built for steady streams of numbers. It turns radio waves into bits and back, and handles sound.', boxes: at(0.475, 0.055, 0.945, 0.5, 2, 1) },
        p.simple
          ? { id: 'ai', kind: 'ai', name: 'Fixed circuits', note: 'Blocks that each do one job, such as decoding video, playing sound or checking for errors. They use far less power than a processor doing the same work.', boxes: at(0.4, 0.515, 0.7, 0.77, 2, 2) }
          : { id: 'ai', kind: 'ai', name: 'AI engine', note: 'Blocks of multipliers for neural networks: photos, speech, on-device models.', boxes: at(0.4, 0.515, 0.7, 0.77, 4, 4) },
        { id: 'slc', kind: 'cache', name: 'Shared memory', note: CACHE, boxes: at(0.06, 0.575, 0.385, 0.77, 2, 1) },
        ...(p.small ? [{ id: 'small', kind: 'small' as const, name: 'Efficiency cores', note: SMALL, boxes: at(0.06, 0.4, 0.46, 0.5, p.small, 1) }] : []),
        { id: 'media', kind: 'media', name: 'Camera and video', note: 'Fixed circuits that process camera images and encode video far more cheaply than a general core could.', boxes: at(0.715, 0.515, 0.945, 0.77, 1, 2) },
        { id: 'l2', kind: 'cache', boxes: [...at(0.06, 0.31, 0.46, p.small ? 0.39 : 0.5), ...at(0.06, 0.51, 0.385, 0.565)] },
        { id: 'misc', kind: 'misc', boxes: at(0.06, 0.785, 0.945, 0.945, 5, 1) },
        { id: 'io', kind: 'io', name: 'Memory interface', note: IO, boxes: edge },
      ],
    };
  }

  if (p.kind === 'cpu') {
    const n = p.big;
    // Share the width by core count; a large core takes over three times the room of a small one.
    const right = 0.055 + 0.89 * ((n * 4) / (n * 4 + p.small * 1.2));
    const [top, low] = [Math.ceil(n / 2), Math.floor(n / 2)];
    const cores = trim(n === 1 ? at(0.055, 0.055, 0.46, 0.46) : n < 4 ? at(0.055, 0.055, right, 0.44, n, 1) : [...at(0.055, 0.055, right, 0.355, top, 1), ...at(0.055, 0.645, 0.055 + ((right - 0.055) * low) / top, 0.945, low, 1)]);
    const l3 = n === 1 ? [...at(0.475, 0.055, 0.945, 0.7, 2, 3), ...at(0.055, 0.475, 0.46, 0.7)] : n < 4 ? at(0.055, 0.46, right, 0.78, n * 2, 1) : at(0.055, 0.365, right, 0.635, top * 2, 2);
    const rest = n < 4 ? at(0.055, n === 1 ? 0.715 : 0.795, right, 0.945, 3) : n % 2 ? at(0.055 + ((right - 0.055) * low) / top, 0.645, right, 0.945) : [];
    return {
      door: 'big',
      inner: p.simple ? 'simple' : 'cpu',
      blocks: [
        { id: 'big', kind: 'big', name: p.small ? 'Performance core' : n > 1 ? 'CPU core' : 'The core', note: p.simple ? PLAIN : CORE, boxes: cores.kept },
        ...own(cores.rest),
        { id: 'l3', kind: 'cache', name: n === 1 ? 'Cache' : 'Shared memory', note: n === 1 ? 'Fast memory that keeps recently used data close to the core.' : CACHE, boxes: l3 },
        ...(rest.length ? [{ id: 'rest', kind: 'misc' as const, name: 'Bus and controllers', note: 'Links the processor to memory and the rest of the machine.', boxes: rest }] : []),
        ...(p.small ? [{ id: 'small', kind: 'small' as const, name: 'Efficiency cores', note: SMALL, boxes: at(right + 0.015, 0.055, 0.945, 0.945, p.small > 12 ? 4 : p.small > 3 ? 3 : 1, Math.ceil(p.small / (p.small > 12 ? 4 : p.small > 3 ? 3 : 1)), p.small) }] : []),
        { id: 'io', kind: 'io', name: chip.dies.length > 1 ? 'Die-to-die links' : 'Input and output', note: chip.dies.length > 1 ? 'Short, dense connections to the other dies in the package.' : IO, boxes: edge },
      ],
    };
  }

  if (p.kind === 'mesh') {
    const cols = Math.max(1, Math.round(Math.sqrt((p.cores * w) / d)));
    const rows = Math.ceil(p.cores / cols);
    const all = at(0.06, 0.06, 0.94, 0.94, cols, rows);
    const cells = all.slice(0, p.cores);
    const spare = all.slice(p.cores);
    const cores = trim(cells.map(([x, y, z, sx, sy, sz]): Box => [x - sx * 0.16, y, z, sx * 0.66, sy, sz]));
    return {
      door: 'big',
      inner: 'cpu',
      blocks: [
        { id: 'big', kind: 'big', name: 'CPU core', note: 'One of many identical cores. Server chips trade the speed of each core for the number of them.', boxes: cores.kept },
        ...own(cores.rest),
        { id: 'l3', kind: 'cache', name: 'Shared memory', note: 'Each core has a slice beside it. Any core can reach every slice through the network of wires between them.', boxes: cells.map(([x, y, z, sx, sy, sz]): Box => [x + sx * 0.34, y, z, sx * 0.27, sy, sz * 0.94]) },
        ...(spare.length ? [{ id: 'links', kind: 'misc' as const, name: 'Links and controllers', note: 'Everything the cores share: connections to other chips, memory controllers and power management.', boxes: spare }] : []),
        { id: 'io', kind: 'io', name: 'Memory interface', note: IO, boxes: edge },
      ],
    };
  }

  if (p.kind === 'gpu') {
    const half = p.rows / 2;
    const units = trim([...at(0.075, 0.05, 0.925, 0.45, p.cols, half), ...at(0.075, 0.55, 0.925, 0.95, p.cols, half)]);
    return {
      door: 'units',
      inner: p.old ? 'shader' : 'gpu',
      blocks: [
        { id: 'units', kind: 'gpu', name: 'Shader core', note: `The repeating tile. There are ${p.cols * p.rows} drawn here, and each one works on many numbers in lockstep.`, boxes: units.kept },
        ...own(units.rest),
        { id: 'l2', kind: 'cache', name: 'Shared memory', note: CACHE, boxes: at(0.075, 0.455, 0.925, 0.51, 16, 1) },
        { id: 'front', kind: 'ai', name: 'Work scheduler', note: 'Receives work from the CPU and hands it out to the shader cores.', boxes: at(0.075, 0.515, 0.925, 0.545, 4, 1) },
        { id: 'io', kind: 'io', name: 'Memory interface', note: IO, boxes: [...at(0, 0, 0.068, 1, 1, 6), ...at(0.932, 0, 1, 1, 1, 6), ...at(0.075, 0, 0.925, 0.042), ...at(0.075, 0.958, 0.925, 1)] },
      ],
    };
  }

  if (p.kind === 'pipeline') {
    const pipes = trim(at(0.06, 0.06, 0.62, 0.62, Math.ceil(p.pipes / (p.pipes > 6 ? 2 : 1)), p.pipes > 6 ? 2 : 1, p.pipes));
    return {
      door: 'pipes',
      inner: 'pipe',
      blocks: [
        { id: 'pipes', kind: 'gpu', name: p.pipes > 1 ? 'Pixel pipeline' : 'Pixel engine', note: 'Works out the colour of one pixel after another. In the earliest graphics chips each step was a fixed circuit. From 2001 small programs could take over some of them.', boxes: pipes.kept },
        ...own(pipes.rest),
        { id: 'setup', kind: 'ai', name: 'Triangle setup', note: 'Takes triangles from the processor and works out which pixels each one covers.', boxes: at(0.64, 0.06, 0.94, 0.33, 2, 2) },
        { id: 'tex', kind: 'cache', name: 'Texture memory', note: 'Holds the small pictures that are stretched over surfaces.', boxes: at(0.64, 0.35, 0.94, 0.62, 3, 2) },
        { id: 'video', kind: 'media', name: 'Video output', note: 'Reads the finished picture and turns it into a signal for the screen, line by line, many times a second.', boxes: at(0.06, 0.64, 0.4, 0.94, 2) },
        { id: 'fb', kind: 'small', name: 'Memory controller', note: 'Every pixel has to be fetched, changed and written back. This was the real limit on speed.', boxes: at(0.42, 0.64, 0.94, 0.94, 4) },
        { id: 'io', kind: 'io', name: 'Pads', note: PADS, boxes: pads },
      ],
    };
  }

  if (p.kind === 'classic') {
    const v = p.l2 ? 0.66 : 0.94;
    const s = (f: number) => 0.06 + (v - 0.06) * f;
    const int = trim(at(0.06, s(0.4), 0.36, s(0.76)));
    return {
      door: 'int',
      inner: 'unit',
      blocks: [
        { id: 'int', kind: 'big', name: 'Integer unit', note: 'Adds, compares and moves whole numbers. Nearly everything a program does passes through here.', boxes: int.kept },
        ...own(int.rest),
        { id: 'icache', kind: 'cache', name: 'Instruction cache', note: 'Holds the piece of program that is running now. Main memory had become too slow to keep up on its own.', boxes: at(0.06, s(0), 0.42, s(0.38), 2, 2) },
        { id: 'dcache', kind: 'cache', name: 'Data cache', note: 'Holds the numbers in use now.', boxes: at(0.64, s(0.42), 0.94, s(1), 2, 2) },
        { id: 'fpu', kind: 'ai', name: 'Floating-point unit', note: 'Arithmetic on fractions and very large numbers. Until about 1989 this was often a separate chip.', boxes: at(0.64, s(0), 0.94, s(0.4)) },
        { id: 'ctl', kind: 'small', name: 'Decoder and control', note: 'Works out what each instruction asks for, and steers the other blocks.', boxes: at(0.38, s(0.4), 0.62, s(0.76)) },
        { id: 'fetch', kind: 'media', name: 'Fetch and branch', note: 'Chooses the next instruction, and guesses when it cannot know yet.', boxes: at(0.44, s(0), 0.62, s(0.38)) },
        { id: 'mmu', kind: 'misc', name: 'Address translation', note: 'Gives every program its own private view of memory.', boxes: at(0.06, s(0.78), 0.34, s(1)) },
        { id: 'bus', kind: 'misc', name: 'Bus interface', note: 'The way out to memory.', boxes: at(0.36, s(0.78), 0.62, s(1)) },
        ...(p.l2 ? [{ id: 'l2', kind: 'cache' as const, name: 'Second-level cache', note: 'Larger and slower than the caches above it. Around 1999 it moved from separate chips onto the die.', boxes: at(0.06, 0.68, 0.94, 0.94, 8, 2) }] : []),
        { id: 'io', kind: 'io', name: 'Pads', note: PADS, boxes: pads },
      ],
    };
  }

  if (p.kind === 'early') {
    const T = {
      cpu: ['Registers', 'The few numbers the chip can hold on to while it works.', 'Arithmetic unit', 'Adds, subtracts and compares.', 'Instruction decoder', 'A grid of transistors that turns each instruction into the signals that carry it out.', 'Addresses', 'Keeps track of the place in the program and works out where in memory to look.', 'Bus interface', 'Drives the wires to memory. These transistors are large, because they have to push a signal off the chip.'],
      video: ['Registers', 'Settings the processor writes, such as colours and positions.', 'Drawing engine', 'Moves blocks of pixels or draws lines without help from the processor.', 'Control', 'Steers the other blocks, step by step.', 'Display timing', 'Counts out every line and frame, so the picture stays in step with the screen.', 'Memory interface', 'Shares the picture memory between the screen and the processor.'],
      sound: ['Registers', 'Settings the processor writes: which note, how loud, which kind of wave.', 'Voices', 'Counters that run round at the pitch of each note. Their value, turned into a voltage, is the sound wave.', 'Loudness shapes', 'Make each note swell and die away, so that it sounds plucked or blown instead of just switched on.', 'Mixer and output', 'Adds the voices together and turns the numbers into a voltage for the loudspeaker.', 'Bus interface', 'The processor writes a few bytes here for each note and can then forget about it.'],
      dsp: ['Data memory', 'Holds the latest samples and the weights they are multiplied by, right next to where they are needed.', 'Multiplier and adder', 'Multiplies two numbers and adds the result to a running sum, over and over. Everything else on the chip is there to keep it fed.', 'Program and control', 'The program has its own memory and its own wires, so that fetching a step never has to wait for the data.', 'Addresses', 'Works out where the next sample and the next weight are while the current ones are being multiplied.', 'Ports', 'Bring samples in and out at a steady pace. These transistors are large, because they have to push a signal off the chip.'],
      support: ['Registers', 'Settings and results that the processor reads and writes.', 'Counters', 'Count ticks of the clock, or shift bits in and out one at a time.', 'Control', 'Steers the other blocks, step by step.', 'Signals to the outside', 'Watches the wires from other parts and answers them.', 'Bus interface', 'Drives the wires to the processor. These transistors are large, because they have to push a signal off the chip.'],
      radio: ['Registers', 'The numbers being worked on now.', 'Signal processor', 'Multiplies and adds, over and over, to pull a voice or data out of a radio signal.', 'Controller', 'A small processor that runs the protocol: when to listen, when to answer.', 'Timing and filters', 'Keeps step with the network and removes noise.', 'Bus interface', 'Talks to memory, the radio chip and the keypad.'],
    }[p.role];
    return {
      door: 'alu',
      inner: p.work ?? null,
      blocks: [
        { id: 'alu', kind: 'big', name: T[2], note: p.work === 'sprites' ? 'Lays moving figures over a background, one dot at a time, just as the television needs them.' : T[3], boxes: at(0.07, 0.52, 0.48, 0.93) },
        { id: 'reg', kind: 'cache', name: T[0], note: T[1], boxes: at(0.07, 0.07, 0.4, 0.5) },
        { id: 'ctl', kind: 'small', name: T[4], note: T[5], boxes: at(0.5, 0.42, 0.93, 0.8) },
        { id: 'addr', kind: 'media', name: T[6], note: T[7], boxes: at(0.42, 0.07, 0.68, 0.4) },
        { id: 'bus', kind: 'misc', name: T[8], note: T[9], boxes: [...at(0.7, 0.07, 0.93, 0.4), ...at(0.5, 0.82, 0.93, 0.93)] },
        { id: 'io', kind: 'io', name: 'Pads', note: PADS, boxes: pads },
      ],
    };
  }

  if (p.kind === 'mcu') {
    const keeps = p.flash
      ? { id: 'flash', kind: 'media' as const, name: 'Program memory', note: 'Keeps the program when the power is off, so the chip needs nothing else to start. It often takes more room than the processor.', boxes: at(0.07, 0.07, 0.5, 0.52) }
      : { id: 'rom', kind: 'media' as const, name: 'Start-up memory', note: 'A short fixed program that fetches the real one from a separate flash chip.', boxes: at(0.07, 0.07, 0.3, 0.26) };
    return {
      door: 'core',
      inner: null,
      blocks: [
        { id: 'core', kind: 'big', name: p.cores > 1 ? 'Two processor cores' : 'Processor core', note: 'Simple and slow beside the processor in a computer of its day, but cheap enough to put in anything.', boxes: at(0.07, 0.56, 0.44, 0.93, 1, p.cores) },
        keeps,
        { id: 'sram', kind: 'cache', name: 'Working memory', note: 'Holds the numbers in use. Often under a hundred bytes on the first chips, and up to a megabyte or so now.', boxes: p.flash ? at(0.53, 0.07, 0.93, 0.36, 3, 1) : at(0.33, 0.07, 0.93, 0.52, 4, 2) },
        ...(p.flash ? [] : [{ id: 'radio', kind: 'gpu' as const, name: 'Interfaces', note: 'Links to the flash chip and to whatever else is attached, such as a radio or USB.', boxes: at(0.07, 0.29, 0.3, 0.52) }]),
        { id: 'timers', kind: 'small', name: 'Timers and ports', note: 'Count time, make pulses to run motors, and talk to other chips, all without troubling the processor.', boxes: p.flash ? at(0.53, 0.4, 0.93, 0.66, 3, 2) : at(0.47, 0.56, 0.93, 0.72, 4, 1) },
        { id: 'analog', kind: 'ai', ...(p.analog ? { name: 'Analogue part', note: 'Turns a voltage from a knob or a sensor into a number.' } : { name: 'Pin drivers', note: 'Larger transistors that push signals out through the pins, strong enough to light a lamp or close a relay driver.' }), boxes: at(0.47, p.flash ? 0.7 : 0.75, 0.68, 0.93) },
        { id: 'power', kind: 'misc', name: 'Clock and power', note: 'Makes the steady supply and the clock that everything else runs on, and resets the chip when power arrives.', boxes: at(0.71, p.flash ? 0.7 : 0.75, 0.93, 0.93) },
        { id: 'io', kind: 'io', name: 'Pads', note: PADS, boxes: pads },
      ],
    };
  }

  if (p.kind === 'memory') {
    const charge = 'Millions or billions of identical cells. Each keeps one bit as a tiny charge in a capacitor, behind one transistor. The charge leaks away, so every cell is read and rewritten many times a second.';
    const trap = 'Each cell traps electrons on a small island of silicon wrapped in glass. They stay there for years without power, which is how the bit is kept.';
    const text: Record<MemoryCell, string> = {
      dram3: 'Identical cells of three transistors. Each keeps one bit as a tiny charge on a gate, which leaks away, so every cell is read and rewritten many times a second.',
      'dram-flat': charge, dram: charge, eprom: trap, nor: trap, nand: trap,
      vnand: 'Cells stacked in layers, one above another. Each traps electrons in a thin film, where they stay for years without power.',
      rram: 'Each cell is a spot of insulator whose resistance can be switched up or down, which is how the bit is kept.',
      sram: 'Identical cells of about six transistors each, locked in a loop that holds one bit for as long as the power is on. Fast, but large.',
      rom: 'The bits are part of the pattern itself, fixed when the chip was made or written once afterwards. They cannot be changed in use.',
    };
    const cols = p.mats;
    const mats = [...at(0.06, 0.06, 0.94, 0.42, cols, 2), ...at(0.06, 0.58, 0.94, 0.94, cols, 2)];
    // The way in is a patch near the middle of the near half.
    const first = cols * 2 + Math.floor(cols / 2);
    return {
      door: 'ctl',
      inner: roomy(w * 0.2) ? 'memory' : null,
      side: p.cell === 'rram' ? undefined : 'array',
      blocks: [
        { id: 'ctl', kind: 'big', name: 'Control', note: 'Listens for commands and drives the rows and columns in the right order. It is ordinary logic, so this is the way down to a transistor.', boxes: trim(at(0.4, 0.465, 0.6, 0.535)).kept },
        { id: 'array', kind: 'cache', name: 'Memory array', note: `${text[p.cell]}${p.cell === 'rram' ? '' : ' Go in to see one.'}`, boxes: [mats[first], ...mats.filter((_, i) => i !== first)] },
        { id: 'row', kind: 'small', name: 'Row drivers', note: 'Pick one row out of thousands and switch on every transistor along it.', boxes: [...at(0.06, 0.425, 0.94, 0.455, cols), ...at(0.06, 0.545, 0.94, 0.575, cols)] },
        { id: 'sense', kind: 'ai', name: 'Sense amplifiers', note: 'Read the faint signal from each cell and turn it into a clear 0 or 1.', boxes: [...at(0.06, 0.465, 0.39, 0.535, 4), ...at(0.61, 0.465, 0.94, 0.535, 4)] },
        { id: 'io', kind: 'io', name: 'Pads', note: PADS, boxes: pads },
      ],
    };
  }

  if (p.kind === 'sensor') {
    const m = sensorEdge(p);
    const [u, v] = [m[0] / w, m[1] / d];
    const stacked = p.lit === 'stacked';
    const pixels: Block = { id: 'pixels', kind: 'pixels', name: 'Pixels', note: `${p.px[0].toLocaleString('en-US')} across and ${p.px[1].toLocaleString('en-US')} down, each ${p.um} µm wide. This is what the lens of the camera throws its image on.`, boxes: at(u, v, 1 - u, 1 - v) };
    const pads: Block = { id: 'io', kind: 'io', name: 'Pads', note: PADS, boxes: [...at(u * 0.06, 0, u * 0.34, 1, 1, 14), ...at(1 - u * 0.34, 0, 1 - u * 0.06, 1, 1, 14)] };
    if (p.path) return {
      door: 'pixels',
      inner: 'sensor',
      blocks: [
        pixels,
        { id: 'rows', kind: 'small', name: 'Gate wires', note: 'Bring the clock signals to both ends of every row. They push the whole picture forward, one row at a time.', boxes: [...at(u * 0.4, v, u * 0.9, 1 - v, 1, 12), ...at(1 - u * 0.9, v, 1 - u * 0.4, 1 - v, 1, 12)] },
        { id: 'cols', kind: 'ai', name: 'Output line', note: 'Takes one row after another and carries it to the corner on the right, where the charge of each pixel is measured.', boxes: at(u, 1 - v * 0.9, 1 - u, 1 - v * 0.3, 24, 1) },
        pads,
      ],
    };
    return {
      door: 'pixels',
      inner: 'sensor',
      blocks: [
        pixels,
        { id: 'rows', kind: 'small', name: 'Row drivers', note: 'Pick one row at a time, to be read and emptied.', boxes: at(u * 0.4, v, u * 0.9, 1 - v, 1, 12) },
        { id: 'cols', kind: 'ai', name: stacked ? 'Links to the second chip' : 'Column counters', note: stacked ? 'Copper contacts down to a second chip, which lies hidden underneath. It holds the counters and the circuits that tidy up the picture.' : 'One for each column. They turn the voltage from a pixel into a number.', boxes: [...at(u, v * 0.4, 1 - u, v * 0.9, 24, 1), ...at(u, 1 - v * 0.9, 1 - u, 1 - v * 0.4, 24, 1)] },
        pads,
      ],
    };
  }

  if (p.kind === 'fpga') {
    const cols = 12;
    const col = (test: (i: number) => boolean, rows: number) => Array.from({ length: cols }, (_, i) => i).filter(test).flatMap((i) => at(0.06 + (0.88 * i) / cols, 0.06, 0.06 + (0.88 * (i + 1)) / cols, 0.94, 1, rows));
    const logic = trim(col((i) => i % 4 !== 1 && i % 4 !== 3, 5));
    return {
      door: 'logic',
      inner: 'fabric',
      blocks: [
        { id: 'logic', kind: 'gpu', name: 'Logic fabric', note: 'Thousands of small blocks whose job is not fixed. Loading a file into the chip decides what each one does and how they connect, so it can become almost any circuit.', boxes: logic.kept },
        { id: 'more', kind: 'gpu', boxes: logic.rest },
        { id: 'ram', kind: 'cache', name: 'Memory blocks', note: 'Small memories scattered through the fabric, close to where they are needed.', boxes: col((i) => i % 4 === 1, 10) },
        { id: 'dsp', kind: 'ai', name: 'Multipliers', note: 'Fixed arithmetic circuits, because building a multiplier out of the fabric wastes space.', boxes: col((i) => i % 4 === 3, 14) },
        { id: 'io', kind: 'io', name: 'Input and output', note: IO, boxes: edge },
      ].filter((b) => b.boxes.length) as Block[],
    };
  }

  if (p.kind === 'tpu') {
    // Read off figure 2 of the paper, which is 818 by 643 dots.
    const on = (x0: number, y0: number, x1: number, y1: number, cols = 1, rows = 1) => at((x0 - 5) / 818, (y0 - 12) / 643, (x1 - 5) / 818, (y1 - 12) / 643, cols, rows);
    return {
      door: 'mmu',
      inner: 'matrix',
      blocks: [
        { id: 'mmu', kind: 'ai', name: 'Matrix multiply unit', note: '256 rows of 256 multipliers, 24% of the chip. Everything else is here to keep it busy. It is drawn in 16 pieces of 64 by 64.', boxes: on(457, 15, 822, 372, 4, 4) },
        { id: 'ub', kind: 'cache', name: 'Unified buffer', note: '24 MiB of memory for the numbers being worked on, 29% of the chip.', boxes: on(5, 15, 447, 372, 8, 6) },
        { id: 'acc', kind: 'cache', name: 'Accumulators', note: '4 MiB of memory that collects the sums coming out of the multipliers.', boxes: on(331, 393, 736, 482, 8, 1) },
        { id: 'act', kind: 'gpu', name: 'Activation pipeline', note: 'Bends each sum by a simple rule before the next step. Without it, a stack of layers could do no more than a single one.', boxes: on(336, 503, 678, 570, 6, 1) },
        { id: 'host', kind: 'media', name: 'Host interface', note: 'Takes instructions from the server’s processor. This chip does not fetch its own.', boxes: on(147, 386, 295, 482) },
        { id: 'ctl', kind: 'small', name: 'Control', note: 'Only 2% of the chip. In a CPU this takes far more room.', boxes: on(98, 489, 329, 562) },
        { id: 'io', kind: 'io', name: 'Input and output', note: 'On both sides, the way to the memory chips that hold the weights. At the front, the plug-in slot of the server.', boxes: [...on(12, 389, 90, 625, 1, 5), ...on(740, 389, 818, 625, 1, 5), ...on(138, 572, 367, 648, 6, 1), ...on(478, 601, 692, 648, 4, 1)] },
      ],
    };
  }

  if (p.kind === 'switch') {
    const side = Math.ceil(p.ports / 4);
    return {
      door: 'xbar',
      inner: 'crossbar',
      blocks: [
        { id: 'xbar', kind: 'big', name: 'Crossbar', note: 'Joins any port to any other, many pairs at the same time.', boxes: at(0.3, 0.06, 0.7, 0.62, 4, 6) },
        { id: 'sum', kind: 'ai', name: 'Arithmetic', note: 'Adds up results from many processors while they pass through, so that each number has to travel only once.', boxes: at(0.3, 0.65, 0.7, 0.8, 4, 1) },
        { id: 'ctl', kind: 'small', name: 'Control', note: 'Looks after the tables that say which way each packet goes.', boxes: at(0.3, 0.83, 0.7, 0.94, 2, 1) },
        { id: 'buf', kind: 'cache', name: 'Port logic', note: 'Checks each packet for errors and holds it until its way is clear.', boxes: [...at(0.17, 0.06, 0.28, 0.94, 1, side), ...at(0.72, 0.06, 0.83, 0.94, 1, side)] },
        { id: 'io', kind: 'io', name: 'Ports', note: `${p.ports} of them. Each sends and receives at the same time.`, boxes: [...at(0.02, 0.04, 0.16, 0.96, 2, side), ...at(0.84, 0.04, 0.98, 0.96, 2, side)] },
      ],
    };
  }

  if (p.kind === 'bipolar') throw new Error('Bipolar chips are drawn part by part, in bipolar/');
  const tiles = trim(at(0.06, 0.06, 0.94, 0.94, p.cols, p.rows));
  return {
    door: 'tiles',
    inner: p.work ?? 'tile',
    blocks: [
      { id: 'tiles', kind: 'ai', name: 'Compute tile', note: `The repeating unit. ${p.cols * p.rows} are drawn here; the number and arrangement are an illustration.`, boxes: tiles.kept },
      ...(tiles.rest.length ? [{ id: 'mem', kind: 'cache' as const, name: 'Memory', note: 'Memory beside the arithmetic, so numbers do not have to travel far.', boxes: tiles.rest }] : []),
      { id: 'io', kind: 'io', name: 'Input and output', note: IO, boxes: edge },
    ],
  };
}
