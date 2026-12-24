import type { Fact } from '../engine/types';
import type { Plan } from './floorplan';
import type { NodeId } from './nodes';

export interface Die {
  /** Offset from the package centre, then size, mm. */
  x: number;
  z: number;
  w: number;
  d: number;
  tint: string;
}

export interface Package {
  /** What sits on top: a metal lid, a memory package, a frame that stops bending, or nothing. */
  cover: 'lid' | 'memory' | 'frame' | 'bare';
  /** Solder balls melted onto the board, or flat pads pressed against a socket. */
  mount: 'balls' | 'pads';
  /** Pads or balls, when published. */
  contacts?: string;
  /** A slab of silicon or fine wiring that joins several dies. */
  bridge?: 'interposer' | 'base';
  /** High-bandwidth memory beside the processor: dies in each stack, and its height in mm. */
  stack?: { dies: number; tall: number };
  /** Set for chips that lie face up and are joined by wires, as nearly all were before about 2000. */
  wired?: 'dip' | 'pins' | 'leads' | 'balls';
  /** Ceramic bodies came first and cost more. The rest are black plastic. */
  ceramic?: boolean;
  /** A window instead of a lid, for chips that look out. */
  glass?: boolean;
}

export interface Chip {
  id: string;
  name: string;
  /** Shorter name for the label on the bench. */
  tag?: string;
  /** Row on the bench. */
  group: string;
  at: [x: number, z: number];
  pkg: [w: number, d: number];
  board: string;
  /** The first die is the one the visitor falls into. */
  dies: [Die, ...Die[]];
  node: NodeId;
  plan: Plan;
  package: Package;
  note: string;
  story: string;
  facts: Fact[];
  /** Where its package sits. Default: the bench. */
  parent?: string;
  /** When known and small enough, each transistor is drawn. */
  transistors?: number;
}

const GREEN = '#1d4a3a';
const BLACK = '#23262c';
const BLUE = '#7aa3b8';
const GOLD = '#b8a27a';
const STEEL = '#6d7f9c';
const MEM = '#2b2f38';

const phone = (w: number, d: number): [Die] => [{ x: 0, z: 0, w, d, tint: BLUE }];
/** High-bandwidth memory stacks down both sides of a processor. */
const stacks = (x: number, zs: number[]): Die[] => zs.flatMap((z) => [-x, x].map((s) => ({ x: s, z, w: 9, d: 11, tint: MEM })));

const SOC = 'A thumbnail of silicon holding tens of billions of transistors. It is a small city of specialists: a few big general-purpose cores, more small ones, and separate districts for graphics, AI and memory.';
const GPU = 'Almost the whole die is one design stamped out again and again. Each tile is a small processor that runs the same program on many numbers at once, which suits both pixels and AI. Memory interfaces line the edges to keep them fed.';
const ILLUSTRATION = ' The floorplan is an illustration, not traced from a real die, and heights are exaggerated.';

/** Process mats on the bench: centre and size, mm. */
export const ROWS = [
  { group: '2 nm class', x: 105, z: 195, w: 480, d: 74, mat: '#4a2f52' },
  { group: '3 nm', x: 105, z: 273, w: 480, d: 74, mat: '#2f3f5e' },
  { group: '4 and 5 nm', x: 105, z: 351, w: 480, d: 74, mat: '#2c5150' },
  { group: 'Older', x: 255, z: 10, w: 180, d: 150, mat: '#4d4a2a' },
];

export const CHIPS: Chip[] = [
  {
    id: 'a20-pro', name: 'Apple A20 Pro', group: '2 nm class', at: [-95, 195], pkg: [22, 14], board: GREEN, dies: [{ x: -4.6, z: 0, w: 10.2, d: 9.63, tint: BLUE }, { x: 5.8, z: 0, w: 8, d: 11.5, tint: MEM }], node: 'n2',
    plan: { kind: 'soc', big: 2, small: 4, gpu: 7 },
    package: { cover: 'bare', mount: 'balls' },
    note: 'The iPhone 18 Pro chip, first sold in September 2026 and Apple’s first on TSMC’s 2 nm process. Its memory lies beside the processor instead of on top, so heat has a clear way out. The size of the package is our estimate.',
    story: SOC + ILLUSTRATION,
    facts: [['Die', 'about 98 mm²'], ['Process', 'TSMC N2'], ['Graphics cores', '7']],
  },
  {
    id: 'exynos-2600', name: 'Exynos 2600', group: '2 nm class', at: [-5, 195], pkg: [16, 15], board: GREEN, dies: phone(12.2, 11.6), node: 'n2',
    plan: { kind: 'soc', big: 4, small: 6, gpu: 6 },
    package: { cover: 'memory', mount: 'balls' },
    note: 'Samsung’s phone chip, announced in December 2025 as the first smartphone processor on a 2 nm process.',
    story: SOC + ILLUSTRATION,
    facts: [['Die', 'about 141 mm²'], ['Process', 'Samsung 2 nm'], ['CPU cores', '10']],
  },
  {
    id: 'snapdragon-gen6', name: 'Snapdragon 8 Elite Gen 6', tag: 'Snapdragon Gen 6', group: '2 nm class', at: [85, 195], pkg: [21.2, 14], board: GREEN, dies: phone(12.2, 11), node: 'n2',
    plan: { kind: 'soc', big: 2, small: 6, gpu: 6 },
    package: { cover: 'memory', mount: 'balls' },
    note: 'Qualcomm’s first 2 nm flagship. The figures here are for the top version and come from press reports, not from Qualcomm.',
    story: SOC + ILLUSTRATION,
    facts: [['Die', 'about 134 mm², reported'], ['Process', 'TSMC 2 nm class']],
  },
  {
    id: 'panther-lake', name: 'Intel Panther Lake', tag: 'Panther Lake', group: '2 nm class', at: [178, 195], pkg: [50, 25], board: GREEN,
    dies: [{ x: -7, z: -2, w: 14.32, d: 8.04, tint: BLUE }, { x: 7.5, z: -2, w: 7.4, d: 7.45, tint: STEEL }, { x: -4, z: 5.8, w: 13, d: 3.83, tint: GOLD }],
    node: 'i18a', plan: { kind: 'cpu', big: 4, small: 12 },
    package: { cover: 'bare', mount: 'balls', bridge: 'base' },
    note: 'Laptop chip on Intel 18A, Intel’s answer to 2 nm. It feeds power in from the back of the silicon, which leaves the front free for signals.',
    story: 'The largest of several pieces of silicon in the package, holding 16 CPU cores of three kinds. Graphics and input/output are separate dies made on other processes.' + ILLUSTRATION,
    facts: [['Compute die', '14.3 × 8.0 mm'], ['Process', 'Intel 18A'], ['CPU cores', '16']],
  },
  {
    id: 'epyc-venice', name: 'AMD EPYC “Venice”', tag: 'EPYC Venice', group: '2 nm class', at: [298, 195], pkg: [74, 70], board: GREEN,
    dies: [
      ...[-1, 1].flatMap((s) => [-22.5, -7.5, 7.5, 22.5].map((z) => ({ x: s * 24, z, w: 10, d: 7.6, tint: BLUE }))),
      { x: 0, z: -14, w: 16, d: 24, tint: GOLD }, { x: 0, z: 14, w: 16, d: 24, tint: GOLD },
    ] as unknown as [Die, ...Die[]],
    node: 'n2', plan: { kind: 'cpu', big: 12, small: 0 },
    package: { cover: 'lid', mount: 'pads' },
    note: 'Zen 6 for servers, the first x86 server chip on TSMC’s 2 nm process. Small processor dies surround two dies that handle memory and connections. The package is drawn approximately.',
    story: 'One of the small processor dies: 12 Zen 6 cores around a shared pool of memory. AMD makes one die like this and uses as many as each product needs.' + ILLUSTRATION,
    facts: [['Each processor die', 'about 76 mm²'], ['Process', 'TSMC N2'], ['Cores on this die', '12']],
  },
  {
    id: 'snapdragon-gen5', name: 'Snapdragon 8 Elite Gen 5', tag: 'Snapdragon Gen 5', group: '3 nm', at: [-95, 273], pkg: [16, 15], board: GREEN, dies: phone(11.6, 10.88), node: 'n3',
    plan: { kind: 'soc', big: 2, small: 6, gpu: 6 },
    package: { cover: 'memory', mount: 'balls' },
    note: 'Qualcomm’s 2025 flagship for Android phones.',
    story: SOC + ILLUSTRATION,
    facts: [['Die', 'about 126 mm²'], ['Process', 'TSMC N3P'], ['CPU cores', '8']],
  },
  {
    id: 'dimensity-9500', name: 'Dimensity 9500', group: '3 nm', at: [-5, 273], pkg: [16, 15], board: GREEN, dies: phone(12.1, 11.64), node: 'n3',
    plan: { kind: 'soc', big: 4, small: 4, gpu: 6 },
    package: { cover: 'memory', mount: 'balls' },
    note: 'MediaTek’s 2025 flagship phone chip.',
    story: SOC + ILLUSTRATION,
    facts: [['Die', 'about 141 mm²'], ['Process', 'TSMC N3P'], ['CPU cores', '8']],
  },
  {
    id: 'm5', name: 'Apple M5', group: '3 nm', at: [85, 273], pkg: [27, 24], board: BLACK, dies: [{ x: -4, z: 0, w: 12.7, d: 12.4, tint: BLUE }, { x: 8, z: -5, w: 7, d: 9, tint: MEM }, { x: 8, z: 5, w: 7, d: 9, tint: MEM }],
    node: 'n3', plan: { kind: 'soc', big: 4, small: 6, gpu: 10 },
    package: { cover: 'bare', mount: 'balls' },
    note: 'A laptop and tablet chip from 2025, with its memory in the same package.',
    story: 'The same recipe as a phone chip, with more of everything that benefits from a bigger battery: four large cores, six small ones and a ten-core graphics district.' + ILLUSTRATION,
    facts: [['Die', 'about 155 mm²'], ['Process', 'TSMC N3P'], ['Graphics cores', '10']],
  },
  {
    id: 'core-ultra-285k', name: 'Core Ultra 9 285K', group: '3 nm', at: [178, 273], pkg: [45, 37.5], board: GREEN,
    dies: [{ x: -2, z: -5, w: 14.6, d: 8, tint: BLUE }, { x: -2, z: 5, w: 11, d: 7.8, tint: GOLD }, { x: 9.5, z: 0, w: 4, d: 12, tint: STEEL }],
    node: 'n3', plan: { kind: 'cpu', big: 8, small: 16 },
    package: { cover: 'lid', mount: 'pads', contacts: '1,851 pads', bridge: 'base' },
    note: 'Intel’s desktop flagship of 2024. Intel designed it, and TSMC made its processor die.',
    story: 'Eight large cores for speed, with sixteen small ones packed in for heavy parallel work. The cores share a pool of memory through the middle.' + ILLUSTRATION,
    facts: [['Compute die', 'about 117 mm²'], ['Process', 'TSMC N3B'], ['CPU cores', '24']],
  },
  {
    id: 'rubin', name: 'NVIDIA Rubin', group: '3 nm', at: [298, 273], pkg: [74, 66], board: GREEN,
    dies: [{ x: 0, z: -16.2, w: 25.5, d: 31.5, tint: STEEL }, { x: 0, z: 16.2, w: 25.5, d: 31.5, tint: STEEL }, ...stacks(20, [-24, -8, 8, 24])],
    node: 'n3', plan: { kind: 'gpu', cols: 8, rows: 14 },
    package: { cover: 'frame', mount: 'balls', bridge: 'interposer', stack: { dies: 12, tall: 0.775 } },
    note: 'NVIDIA’s AI processor of 2026. Two dies, each about as large as a chip can be printed, act as one, with eight stacks of memory alongside.',
    story: GPU + ILLUSTRATION,
    facts: [['Large dies', '2'], ['Process', 'TSMC 3 nm'], ['Memory stacks', '8']],
  },
  {
    id: 'm1', name: 'Apple M1', group: '4 and 5 nm', at: [-95, 351], pkg: [24, 20], board: BLACK, dies: [{ x: -4, z: 0, w: 11, d: 10.9, tint: BLUE }, { x: 7, z: 0, w: 6.5, d: 12, tint: MEM }],
    node: 'n5', plan: { kind: 'soc', big: 4, small: 4, gpu: 8 },
    package: { cover: 'bare', mount: 'balls' },
    note: 'The 2020 chip that moved the Mac away from Intel.',
    story: SOC + ILLUSTRATION,
    facts: [['Die', 'about 119 mm²'], ['Transistors', '16 billion'], ['Process', 'TSMC 5 nm']],
  },
  {
    id: 'ryzen-9950x', name: 'Ryzen 9 9950X', group: '4 and 5 nm', at: [5, 351], pkg: [40, 40], board: GREEN,
    dies: [{ x: -8, z: -8, w: 10.6, d: 6.66, tint: BLUE }, { x: 6, z: -8, w: 10.6, d: 6.66, tint: BLUE }, { x: 0, z: 6, w: 13, d: 9.4, tint: GOLD }],
    node: 'n4', plan: { kind: 'cpu', big: 8, small: 0 },
    package: { cover: 'lid', mount: 'pads', contacts: '1,718 pads' },
    note: 'AMD’s 16-core desktop chip: two small processor dies made on 4 nm, and a cheaper 6 nm die for memory and connections.',
    story: 'One of the two processor dies: eight Zen 5 cores with 32 MB of shared memory between them. Splitting the chip into small dies means a single flaw ruins less silicon.' + ILLUSTRATION,
    facts: [['Each processor die', '70.6 mm²'], ['Its transistors', '8.6 billion'], ['Process', 'TSMC 4 nm']],
  },
  {
    id: 'h100', name: 'NVIDIA H100', group: '4 and 5 nm', at: [140, 351], pkg: [58, 58], board: GREEN, dies: [{ x: 0, z: 0, w: 26, d: 31.3, tint: STEEL }, ...stacks(19, [-12, 0, 12])],
    node: 'n4', plan: { kind: 'gpu', cols: 12, rows: 12 },
    package: { cover: 'frame', mount: 'balls', bridge: 'interposer', stack: { dies: 8, tall: 0.72 } },
    note: 'A workhorse of the AI boom that began in 2023. It is close to the largest a lithography machine can print in one shot, 26 × 33 mm.',
    story: GPU + ILLUSTRATION,
    facts: [['Die', '814 mm²'], ['Transistors', '80 billion'], ['Process', 'TSMC 4N']],
  },
  {
    id: 'rtx-5090', name: 'GeForce RTX 5090', tag: 'RTX 5090', group: '4 and 5 nm', at: [290, 351], pkg: [60, 56], board: GREEN, dies: [{ x: 0, z: 0, w: 24.5, d: 30.6, tint: STEEL }],
    node: 'n4', plan: { kind: 'gpu', cols: 12, rows: 16 },
    package: { cover: 'frame', mount: 'balls' },
    note: 'The largest gaming graphics chip of its generation.',
    story: GPU + ILLUSTRATION,
    facts: [['Die', '750 mm²'], ['Transistors', '92.2 billion'], ['Process', 'TSMC 4N']],
  },
  {
    id: 'rtx-3080', name: 'GeForce RTX 3080', tag: 'RTX 3080', group: 'Older', at: [290, 40], pkg: [50, 50], board: GREEN, dies: [{ x: 0, z: 0, w: 23.6, d: 26.6, tint: STEEL }],
    node: 's8', plan: { kind: 'gpu', cols: 7, rows: 12 },
    package: { cover: 'frame', mount: 'balls' },
    note: 'From 2020, made by Samsung. Go down this route and the RTX 5090’s to see what two process generations changed.',
    story: GPU + ILLUSTRATION,
    facts: [['Die', '628 mm²'], ['Transistors', '28.3 billion'], ['Process', 'Samsung 8 nm']],
  },
];
