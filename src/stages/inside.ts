import { dieShade, tsl as t } from '../engine/kit';
import type { Box, Fact, StageDef, Vec3 } from '../engine/types';
import type { Slot } from './nodes';
import { Picture } from './picture/picture';
import { picturePart } from './picture/screen';
import { item, slab } from './shared';

export type Sheet = 'simple' | 'unit' | 'shader' | 'pipe' | 'fabric' | 'memory' | 'tile' | 'crossbar';

type Rect = [u0: number, v0: number, u1: number, v1: number];
interface Room {
  id: string;
  name: string;
  note: string;
  at: Rect[];
  /** Splits each rectangle into cols x rows. */
  grid?: [cols: number, rows: number];
  color: string;
  tall?: boolean;
}
interface Page {
  title: string;
  short: string;
  story: string;
  facts?: Fact[];
  backdrop: [string, string];
  /** The way down. */
  door: string;
  rooms: Room[];
  /** Order in which data visits the rooms. */
  flow: string[][];
  /** The room that colours pixels, and how many groups of 32 lanes it holds. 0 is a pipeline. */
  draws?: { room: string; groups: number };
}

const DRAWN = ' The arrangement is typical of its kind, not traced from this chip.';
const C = { amber: '#ffb03a', gold: '#e3b04e', blue: '#6d7ff0', teal: '#58b7c9', green: '#6fc08a', rose: '#e0628a', clay: '#e8876a', mint: '#3fb58c' };

/** What is inside one block of a die, for the kinds of block that are not a modern core. */
const PAGES: Record<Sheet, Page> = {
  simple: {
    title: 'Inside a simple core', short: 'CPU core', backdrop: ['#1c4a72', '#071421'], door: 'alu',
    story: 'An instruction is fetched on the left, decoded, given its numbers from the registers, carried out, and its result written back on the right. Each one waits its turn. Skipping the machinery that larger cores use to guess ahead keeps a core like this small and cool.' + DRAWN,
    facts: [['Order of work', 'one after another']],
    rooms: [
      { id: 'alu', name: 'Arithmetic unit', note: 'Adding, comparing and logic happen here.', at: [[0.4, 0.05, 0.64, 0.42]], color: C.amber, tall: true },
      { id: 'icache', name: 'Instruction cache', note: 'The most recently used program code.', at: [[0.02, 0.05, 0.2, 0.55]], grid: [2, 4], color: C.blue },
      { id: 'fetch', name: 'Fetch', note: 'Reads the next instruction and makes a simple guess at branches.', at: [[0.02, 0.58, 0.2, 0.95]], color: C.clay },
      { id: 'decode', name: 'Decoder', note: 'Works out what the instruction asks for.', at: [[0.22, 0.5, 0.38, 0.95]], color: C.gold },
      { id: 'regs', name: 'Registers', note: 'A handful of numbers held right beside the arithmetic.', at: [[0.22, 0.05, 0.38, 0.47]], grid: [2, 4], color: C.teal, tall: true },
      { id: 'mul', name: 'Multiplier', note: 'Multiplying is many additions at once, so it needs much more room than adding.', at: [[0.4, 0.45, 0.64, 0.72]], color: C.rose },
      { id: 'mem', name: 'Load and store', note: 'Moves numbers between the registers and memory.', at: [[0.4, 0.75, 0.64, 0.95]], color: C.green },
      { id: 'dcache', name: 'Data cache', note: 'The closest memory for data.', at: [[0.66, 0.05, 0.98, 0.66]], grid: [3, 4], color: C.blue },
      { id: 'mmu', name: 'Address translation', note: 'Gives each program its own view of memory.', at: [[0.66, 0.69, 0.98, 0.95]], color: C.green },
    ],
    flow: [['icache', 'fetch', 'decode', 'regs', 'alu', 'dcache'], ['decode', 'mul', 'mem', 'dcache']],
  },
  unit: {
    title: 'Inside the integer unit', short: 'Integer unit', backdrop: ['#6a4a12', '#1a1003'], door: 'add',
    story: 'Numbers leave the registers in pairs, pass through one of the units in the middle, and return. The blocks are built as rows of identical slices, one for each bit, so a 32-bit adder is the same small circuit 32 times over.' + DRAWN,
    rooms: [
      { id: 'add', name: 'Adder', note: 'The hard part of adding is the carry, which may have to travel from the first digit to the last. Most of this block exists to make it arrive early.', at: [[0.34, 0.05, 0.62, 0.95]], grid: [1, 16], color: C.amber, tall: true },
      { id: 'regs', name: 'Registers', note: 'The numbers in use now. Each bit has several doors, so two can be read and one written on every tick.', at: [[0.02, 0.05, 0.3, 0.95]], grid: [4, 16], color: C.blue, tall: true },
      { id: 'shift', name: 'Shifter', note: 'Slides a number left or right by any amount in one step.', at: [[0.65, 0.05, 0.8, 0.95]], grid: [1, 16], color: C.teal },
      { id: 'logic', name: 'Logic and compare', note: 'Works on each bit by itself: and, or, not, equal.', at: [[0.82, 0.05, 0.98, 0.6]], grid: [1, 10], color: C.rose },
      { id: 'ctl', name: 'Local control', note: 'Chooses which unit gets the numbers this time.', at: [[0.82, 0.63, 0.98, 0.95]], color: C.gold },
    ],
    flow: [['regs', 'add', 'shift', 'logic'], ['logic', 'regs']],
  },
  shader: {
    draws: { room: 'lanes', groups: 2 },
    title: 'Inside one shader core', short: 'Shader core', backdrop: ['#1d5a4c', '#061713'], door: 'lanes',
    story: 'Rows of identical lanes all perform the same step at the same moment, each on a different number. From 2006 one kind of core handled shapes, pixels and general arithmetic, where earlier chips had separate circuits for each. Here they are drawing a cube, a block of pixels at a time.' + DRAWN,
    rooms: [
      { id: 'lanes', name: 'Arithmetic lanes', note: 'Each small tile multiplies and adds. All the tiles in a group follow one instruction in lockstep.', at: [[0.02, 0.24, 0.64, 0.56], [0.02, 0.6, 0.64, 0.92]], grid: [8, 4], color: C.mint },
      { id: 'sched', name: 'Scheduler', note: 'Picks which group of threads runs next.', at: [[0.02, 0.03, 0.64, 0.12]], color: C.gold },
      { id: 'regs', name: 'Register file', note: 'Holds the working numbers of hundreds of threads, so the core can switch to another while one waits for memory.', at: [[0.02, 0.14, 0.64, 0.22]], grid: [8, 1], color: C.blue, tall: true },
      { id: 'tex', name: 'Texture units', note: 'Fetch a patch of a picture and blend neighbouring pixels, which would be slow in a program.', at: [[0.67, 0.03, 0.98, 0.45]], grid: [2, 2], color: C.rose },
      { id: 'l1', name: 'Local memory', note: 'Fast memory shared by the whole core.', at: [[0.67, 0.49, 0.98, 0.92]], grid: [3, 3], color: C.blue },
    ],
    flow: [['sched', 'regs', 'lanes', 'l1'], ['tex', 'lanes']],
  },
  pipe: {
    draws: { room: 'blend', groups: 0 },
    title: 'Inside the pixel pipeline', short: 'Pixel pipeline', backdrop: ['#1d5a4c', '#061713'], door: 'blend',
    story: 'A pixel enters on the left and leaves on the right with its colour worked out. It passes through a chain of circuits like a car on an assembly line, with many pixels in the line at once.' + DRAWN,
    rooms: [
      { id: 'blend', name: 'Colour maths', note: 'Multiplies the texture by the light falling on it, and adds fog or gloss.', at: [[0.52, 0.05, 0.74, 0.95]], grid: [1, 4], color: C.amber, tall: true },
      { id: 'step', name: 'Interpolator', note: 'Works out position, depth and colour for each pixel between a triangle’s corners.', at: [[0.02, 0.05, 0.2, 0.95]], grid: [1, 6], color: C.teal },
      { id: 'tex', name: 'Texture unit', note: 'Finds the right spot in the picture that covers this surface.', at: [[0.22, 0.05, 0.5, 0.5]], grid: [2, 2], color: C.rose },
      { id: 'cache', name: 'Texture cache', note: 'Keeps nearby pieces of the picture close by.', at: [[0.22, 0.54, 0.5, 0.95]], grid: [3, 3], color: C.blue },
      { id: 'depth', name: 'Depth test', note: 'Throws the pixel away if something nearer has already been drawn there.', at: [[0.76, 0.05, 0.98, 0.45]], color: C.green },
      { id: 'write', name: 'Pixel output', note: 'Mixes the pixel with what is already on screen and sends it to memory.', at: [[0.76, 0.49, 0.98, 0.95]], color: C.gold },
    ],
    flow: [['step', 'tex', 'blend', 'depth', 'write'], ['cache', 'tex']],
  },
  fabric: {
    title: 'Logic with no fixed job', short: 'Logic fabric', backdrop: ['#1d5a4c', '#061713'], door: 'lut',
    story: 'Each tile holds small tables that can stand in for any simple logic gate, and most of the space between them is switches. A file loaded at power-up sets every table and every switch. The price of that freedom is size and speed: the same circuit built directly would be far smaller.' + DRAWN,
    rooms: [
      { id: 'lut', name: 'Logic blocks', note: 'A lookup table of 16 to 64 bits answers for every possible input, so it can imitate any gate with four to six inputs.', at: [[0.02, 0.03, 0.27, 0.97], [0.51, 0.03, 0.76, 0.97]], grid: [3, 12], color: C.mint, tall: true },
      { id: 'route', name: 'Switches and wires', note: 'Thousands of transistors that join any block to any other. They fill more of the chip than the logic does.', at: [[0.29, 0.03, 0.49, 0.97], [0.78, 0.03, 0.98, 0.97]], grid: [4, 24], color: C.gold },
    ],
    flow: [['lut', 'route'], ['route', 'lut']],
  },
  memory: {
    title: 'The part that runs the memory', short: 'Memory control', backdrop: ['#3a3f7a', '#0b0c1f'], door: 'ctl',
    story: 'The cells of a memory chip are only useful with circuits around them that can find one bit among millions. An address arrives, a decoder turns it into one row, and the row answers all at once.' + DRAWN,
    rooms: [
      { id: 'ctl', name: 'Command logic', note: 'Works out what is being asked for, and starts each step at the right moment.', at: [[0.32, 0.05, 0.62, 0.95]], color: C.amber, tall: true },
      { id: 'addr', name: 'Address decoder', note: 'Turns a number into a single row to switch on.', at: [[0.02, 0.05, 0.3, 0.95]], grid: [6, 2], color: C.teal },
      { id: 'pump', name: 'Voltage supply', note: 'Makes the other voltages the cells need out of the one that arrives.', at: [[0.64, 0.05, 0.8, 0.95]], grid: [2, 2], color: C.rose },
      { id: 'data', name: 'Data path', note: 'Lines the bits up and sends them out.', at: [[0.82, 0.05, 0.98, 0.95]], grid: [1, 4], color: C.blue },
    ],
    flow: [['addr', 'ctl', 'pump', 'data']],
  },
  crossbar: {
    title: 'Inside a piece of the crossbar', short: 'Crossbar', backdrop: ['#28506a', '#081720'], door: 'cross',
    story: 'Packets of numbers arrive on the left and leave on the right. Wires run across and wires run down, with a switch wherever two of them meet. Closing one switch joins an input to an output, and many pairs can be joined at the same moment.' + DRAWN,
    rooms: [
      { id: 'cross', name: 'Crossing switches', note: 'One for each pair of input and output. Only a few are closed at any moment.', at: [[0.3, 0.05, 0.7, 0.74]], grid: [12, 12], color: C.teal, tall: true },
      { id: 'in', name: 'Waiting packets', note: 'If two packets want the same way out, one has to wait here.', at: [[0.02, 0.05, 0.27, 0.95]], grid: [3, 8], color: C.blue },
      { id: 'out', name: 'Packets on their way out', note: 'Checked for errors before they go.', at: [[0.73, 0.05, 0.98, 0.95]], grid: [3, 8], color: C.blue },
      { id: 'arb', name: 'Scheduler', note: 'Decides on every tick which switches to close, and takes care that nobody waits for ever.', at: [[0.3, 0.78, 0.7, 0.95]], grid: [4, 1], color: C.gold },
    ],
    flow: [['in', 'cross', 'out'], ['arb', 'cross']],
  },
  tile: {
    title: 'Inside one compute tile', short: 'Compute tile', backdrop: ['#6a1f42', '#19060f'], door: 'mac',
    story: 'Neural networks are mostly multiplying and adding. This tile puts its arithmetic right beside its own memory, because fetching a number from another chip costs far more energy than multiplying it.' + DRAWN,
    rooms: [
      { id: 'mac', name: 'Multipliers', note: 'A grid of small circuits that each multiply two numbers and add the result to a running total.', at: [[0.28, 0.05, 0.72, 0.72]], grid: [12, 12], color: C.rose, tall: true },
      { id: 'sram', name: 'Local memory', note: 'Holds the weights and the numbers being worked on.', at: [[0.02, 0.05, 0.26, 0.95], [0.74, 0.05, 0.98, 0.95]], grid: [3, 8], color: C.blue },
      { id: 'ctl', name: 'Controller', note: 'A small processor that keeps the multipliers fed.', at: [[0.28, 0.75, 0.48, 0.95]], color: C.gold },
      { id: 'net', name: 'Router', note: 'Passes results to the neighbouring tiles.', at: [[0.5, 0.75, 0.72, 0.95]], color: C.teal },
    ],
    flow: [['sram', 'mac', 'net'], ['ctl', 'mac']],
  },
};

/** `w` and `d` are the block's size on its die, in µm. */
export function makeInside(slot: Slot, sheet: Sheet, w: number, d: number, next: string): { stage: StageDef; door: Vec3 } {
  const page = PAGES[sheet];
  const S = Math.max(w * 1.35, d * (page.draws ? 1.68 : 1.45));
  const h = S * 0.011;
  const cells = (r: Room, whole = false): Box[] =>
    r.at.flatMap(([u0, v0, u1, v1]) => {
      const [cols, rows] = whole ? [1, 1] : (r.grid ?? [1, 1]);
      const [cw, cd] = [((u1 - u0) * w) / cols, ((v1 - v0) * d) / rows];
      const gap = Math.min(cw, cd) * (cols * rows > 1 ? 0.06 : 0);
      return Array.from({ length: cols * rows }, (_, i) => {
        const x = (u0 - 0.5) * w + (i % cols) * cw;
        const z = (v0 - 0.5) * d + Math.floor(i / cols) * cd;
        return slab(x + gap, z + gap, x + cw - gap, z + cd - gap, 0, r.tall ? h * 1.35 : h);
      });
    });
  const [first] = cells(page.rooms.find((r) => r.id === page.door)!, true);
  const stage: StageDef = {
    id: `${slot.chip}/core`,
    parent: slot.parent,
    title: page.title,
    short: page.short,
    unit: 1e-6,
    size: S,
    anchor: slot.anchor,
    focus: page.draws ? [0, 0, -d * 0.2] : undefined,
    yaw: 0.36,
    pitch: 0.82,
    backdrop: page.backdrop,
    mainChild: next,
    linger: 1.6,
    story: page.story,
    facts: [['Size as drawn', w > 999 ? `${(w / 1000).toFixed(1)} × ${(d / 1000).toFixed(1)} mm` : `${Math.round(w)} × ${Math.round(d)} µm`], ...(page.facts ?? [])],
    parts: [...page.rooms.map((r) => ({ id: r.id, name: r.name, note: r.note, boxes: cells(r, true), enter: r.id === page.door ? next : undefined })), ...(page.draws ? [picturePart(w, d)] : [])],
    build(kit) {
      const k = 1950 / Math.max(w, d);
      kit.boxes([{ p: [0, h * 0.05, 0], s: [w, h * 0.1, d] }], { color: '#1a2f42', rough: 0.6, edge: 0 });
      const seed = t.attribute('aSeed', 'float');
      const picture = page.draws && new Picture(kit, w, d, page.draws.groups);
      for (const r of page.rooms) {
        const beat = t.sin(kit.time.mul(2.4).add(seed.mul(20))).mul(0.5).add(0.5).pow(4);
        const shade = dieShade([0.045, 0.16, 0.6, 2.2].map((f) => f * k), 0.16);
        kit.boxes(cells(r).map((b) => item(b)), { color: r.color, metal: 0.65, rough: 0.38, ...(picture && r.id === page.draws!.room ? picture.look(shade) : { shade, glow: t.color(r.color).mul(beat).mul(0.25) }) });
      }
      const top = (id: string, side: number): Vec3 => {
        const b = cells(page.rooms.find((r) => r.id === id)!, true)[0];
        return [b[0] + side * b[3] * 0.18, h * 2.3, b[2] + side * b[5] * 0.12];
      };
      const hops = page.flow.flatMap((f, i) => f.slice(1).map((id, q) => ({ a: top(f[q], i ? 1 : -1), b: top(id, i ? 1 : -1), n: 7 })));
      kit.packets(hops, { size: S * 0.007, speed: S * 0.14, color: '#fff0b8' });
      kit.rods(hops.map(({ a, b }) => ({ a, b, r: S * 0.0007 })), { color: '#ffe8a8', glow: t.color('#ffe8a8').mul(0.25) });
      if (picture) return { controls: picture.controls, update: (dt) => picture.update(dt) };
    },
  };
  return { stage, door: [first[0], first[4], first[2]] };
}
