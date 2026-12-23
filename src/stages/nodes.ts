import type { Vec3 } from '../engine/types';

/** A process generation. Lengths in nm unless noted. Sources: docs/facts.md. */
export interface Node {
  id: string;
  /** What people call it: "2 nm", "18A". */
  label: string;
  /** The marketing number, also drawn as a true-length bar. */
  nm: number;
  kind: 'nanosheet' | 'finfet' | 'planar';
  gatePitch: number;
  gateLength: number;
  /** Tightest wire spacing. */
  metal: number;
  /** Logic row height, µm. */
  row: number;
  /** Million transistors per mm² in dense logic, which is also transistors per µm². */
  density: number;
  /** SRAM cell, µm². */
  sram: number;
  volts: number;
  finPitch: number;
  /** Fin width, or sheet thickness. */
  body: number;
  /** Heights of the sheet centres above the wafer, for nanosheets. */
  sheetY: number[];
  /** Fin height. */
  finH?: number;
  /** Power is wired from the back of the wafer. */
  backPower?: boolean;
  /** Set for flat transistors, which everything before 2011 used. */
  flat?: Flat;
  blurb: string;
}

/** What changed over forty years of flat transistors. Lengths in nm. */
export interface Flat {
  /** Which transistors the logic is made of. The first two burn current whenever an output is held low. */
  logic: 'pmos' | 'nmos' | 'cmos';
  /** Gate insulator: glass, or glass plus hafnium oxide under a metal gate. */
  oxide: number;
  highK?: boolean;
  gateH: number;
  /** Depth of the source and drain. */
  junction: number;
  /** Insulating wall beside the gate. 0 before they were invented. */
  spacer: number;
  silicide?: 'titanium' | 'cobalt' | 'nickel';
  /** Glass between neighbours: grown in place, or poured into a trench. */
  isolation: 'grown' | 'trench';
  isolationDepth: number;
  metal: 'aluminium' | 'copper';
  /** Wiring levels, bottom first: spacing and thickness. */
  stack: [pitch: number, thickness: number][];
  /** Silicon-germanium source and drain in the p-type transistor. */
  strained?: boolean;
  /** Heights are drawn this many times too tall, where true scale would look like a flat sheet. */
  stretch: number;
}

/** Upper wiring levels repeat the lowest pitch twice, then widen, as published stacks do. */
const up = (pitch: number, th: number, n: number): [number, number][] =>
  Array.from({ length: n }, (_, k) => {
    const f = Math.min(8, k < 3 ? 1 : 1.42 ** (k - 2));
    return [Math.round(pitch * f), Math.round(th * f)];
  });

const size = (nm: number) => (nm < 1000 ? `${nm} nm` : `${nm / 1000} µm`);
const planar = (nm: number, gatePitch: number, gateLength: number, metal: number, row: number, density: number, sram: number, volts: number, flat: Partial<Flat> & Omit<Flat, 'logic' | 'stretch'>): Node => ({
  id: `p${nm}`, label: size(nm), nm, kind: 'planar', gatePitch, gateLength, metal, row, density, sram, volts, finPitch: 0, body: 0, sheetY: [],
  flat: { logic: 'cmos', stretch: 1, ...flat },
  blurb: flat.logic === 'pmos' ? 'flat, p-type only' : flat.logic === 'nmos' ? 'flat, n-type only' : flat.highK ? 'flat, metal gate' : 'flat',
});

const finfet = { kind: 'finfet' as const, finPitch: 28, body: 6, sheetY: [] };

const TABLE = {
  n2: { id: 'n2', label: '2 nm', nm: 2, kind: 'nanosheet', gatePitch: 48, gateLength: 14, metal: 24, row: 0.15, density: 313, sram: 0.0175, volts: 0.7, finPitch: 0, body: 5, sheetY: [13, 28, 43], blurb: 'nanosheet' },
  i18a: { id: 'i18a', label: '18A', nm: 1.8, kind: 'nanosheet', gatePitch: 50, gateLength: 14, metal: 32, row: 0.16, density: 238, sram: 0.021, volts: 0.75, finPitch: 0, body: 5, sheetY: [12, 25, 38, 51], backPower: true, blurb: 'nanosheet' },
  s3: { id: 's3', label: 'Samsung 3 nm', nm: 3, kind: 'nanosheet', gatePitch: 48, gateLength: 15, metal: 32, row: 0.18, density: 170, sram: 0.021, volts: 0.7, finPitch: 0, body: 5, sheetY: [13, 28, 43], blurb: 'nanosheet' },
  n3: { ...finfet, id: 'n3', label: '3 nm', nm: 3, gatePitch: 48, gateLength: 16, metal: 23, row: 0.143, density: 216, sram: 0.021, volts: 0.7, finPitch: 26, blurb: 'FinFET' },
  n4: { ...finfet, id: 'n4', label: '4 nm', nm: 4, gatePitch: 51, gateLength: 17, metal: 28, row: 0.21, density: 138, sram: 0.021, volts: 0.75, blurb: 'FinFET' },
  n5: { ...finfet, id: 'n5', label: '5 nm', nm: 5, gatePitch: 51, gateLength: 17, metal: 28, row: 0.21, density: 138, sram: 0.021, volts: 0.75, blurb: 'FinFET' },
  s8: { ...finfet, id: 's8', label: '8 nm', nm: 8, gatePitch: 64, gateLength: 20, metal: 44, row: 0.38, density: 61, sram: 0.026, volts: 0.8, finPitch: 42, body: 7, blurb: 'FinFET' },
  n7: { ...finfet, id: 'n7', label: '7 nm', nm: 7, gatePitch: 57, gateLength: 18, metal: 40, row: 0.24, density: 91, sram: 0.027, volts: 0.75, finPitch: 30, finH: 52, blurb: 'FinFET' },
  i10: { ...finfet, id: 'i10', label: 'Intel 10 nm', nm: 10, gatePitch: 54, gateLength: 18, metal: 36, row: 0.272, density: 101, sram: 0.0312, volts: 0.75, finPitch: 34, finH: 46, body: 7, blurb: 'FinFET' },
  n10: { ...finfet, id: 'n10', label: '10 nm', nm: 10, gatePitch: 66, gateLength: 20, metal: 42, row: 0.33, density: 52, sram: 0.042, volts: 0.75, finPitch: 36, finH: 42, body: 7, blurb: 'FinFET' },
  i14: { ...finfet, id: 'i14', label: 'Intel 14 nm', nm: 14, gatePitch: 70, gateLength: 20, metal: 52, row: 0.4, density: 38, sram: 0.0588, volts: 0.8, finPitch: 42, finH: 42, body: 8, blurb: 'FinFET' },
  n16: { ...finfet, id: 'n16', label: '16 nm', nm: 16, gatePitch: 90, gateLength: 30, metal: 64, row: 0.58, density: 29, sram: 0.07, volts: 0.8, finPitch: 48, finH: 37, body: 8, blurb: 'FinFET' },
  i22: { ...finfet, id: 'i22', label: 'Intel 22 nm', nm: 22, gatePitch: 90, gateLength: 28, metal: 80, row: 0.84, density: 15, sram: 0.092, volts: 0.85, finPitch: 60, finH: 34, body: 8, blurb: 'FinFET, the first in a product' },
  p20: planar(20, 90, 26, 64, 0.58, 20, 0.081, 0.9, { oxide: 0.8, highK: true, gateH: 45, junction: 50, spacer: 9, silicide: 'nickel', isolation: 'trench', isolationDepth: 200, metal: 'copper', strained: true, stack: up(64, 60, 10) }),
  p28: planar(28, 114, 30, 90, 0.9, 12, 0.127, 0.95, { oxide: 1, highK: true, gateH: 55, junction: 60, spacer: 12, silicide: 'nickel', isolation: 'trench', isolationDepth: 220, metal: 'copper', strained: true, stack: up(90, 90, 9) }),
  p32: planar(32, 112.5, 30, 112.5, 1.1, 7.5, 0.171, 1, { oxide: 1, highK: true, gateH: 60, junction: 65, spacer: 14, silicide: 'nickel', isolation: 'trench', isolationDepth: 200, metal: 'copper', strained: true, stack: [[112.5, 95], [112.5, 95], [112.5, 95], [168.8, 151], [225, 204], [337.6, 303], [450.1, 388], [566.5, 504]] }),
  p40: planar(40, 162, 40, 125, 1.25, 5, 0.242, 1.1, { oxide: 1.8, gateH: 85, junction: 80, spacer: 22, silicide: 'nickel', isolation: 'trench', isolationDepth: 280, metal: 'copper', stack: up(125, 125, 8) }),
  p45: planar(45, 160, 35, 160, 1.5, 3.3, 0.346, 1.1, { oxide: 1, highK: true, gateH: 70, junction: 70, spacer: 20, silicide: 'nickel', isolation: 'trench', isolationDepth: 250, metal: 'copper', strained: true, stack: up(160, 144, 9) }),
  p65: planar(65, 220, 35, 210, 1.9, 2.1, 0.57, 1.2, { oxide: 1.2, gateH: 90, junction: 85, spacer: 30, silicide: 'nickel', isolation: 'trench', isolationDepth: 320, metal: 'copper', strained: true, stack: up(210, 170, 8) }),
  p90: planar(90, 310, 45, 220, 2.6, 1.4, 1, 1.2, { oxide: 1.2, gateH: 140, junction: 100, spacer: 45, silicide: 'nickel', isolation: 'trench', isolationDepth: 400, metal: 'copper', strained: true, stack: up(220, 180, 7) }),
  p130: planar(130, 319, 60, 293, 3.7, 0.38, 2, 1.4, { oxide: 1.5, gateH: 160, junction: 120, spacer: 55, silicide: 'cobalt', isolation: 'trench', isolationDepth: 450, metal: 'copper', stack: [[293, 280], [425, 360], [425, 360], [718, 570], [1064, 900], [1143, 1200]] }),
  p180: planar(180, 500, 130, 500, 5, 0.23, 5.6, 1.6, { oxide: 2.5, gateH: 200, junction: 160, spacer: 80, silicide: 'cobalt', isolation: 'trench', isolationDepth: 450, metal: 'aluminium', stack: up(500, 480, 6) }),
  p250: planar(250, 640, 200, 640, 6.4, 0.07, 10.3, 2, { oxide: 4.1, gateH: 250, junction: 200, spacer: 100, silicide: 'titanium', isolation: 'trench', isolationDepth: 450, metal: 'aluminium', stack: [[640, 480], [930, 900], [930, 900], [1600, 1330], [2560, 1900]] }),
  p350: planar(350, 920, 350, 880, 8.8, 0.04, 20, 3.3, { oxide: 6, gateH: 300, junction: 250, spacer: 120, silicide: 'titanium', isolation: 'trench', isolationDepth: 450, metal: 'aluminium', stack: [[880, 600], [1160, 800], [1160, 800], [1700, 1700]] }),
  p500: planar(500, 1500, 500, 1400, 13, 0.02, 40, 3.3, { oxide: 8, gateH: 350, junction: 300, spacer: 150, silicide: 'titanium', isolation: 'grown', isolationDepth: 500, metal: 'aluminium', stack: [[1400, 700], [1800, 900], [2200, 1000], [3200, 1700]] }),
  p800: planar(800, 2400, 800, 2000, 20, 0.0105, 90, 5, { oxide: 15, gateH: 400, junction: 350, spacer: 200, silicide: 'titanium', isolation: 'grown', isolationDepth: 550, metal: 'aluminium', stack: [[2000, 800], [2600, 1000], [4500, 1500]] }),
  p1000: planar(1000, 3000, 1000, 2600, 26, 0.0068, 150, 5, { oxide: 20, gateH: 400, junction: 400, spacer: 250, isolation: 'grown', isolationDepth: 600, metal: 'aluminium', stack: [[2600, 800], [3400, 1000]] }),
  p1500: planar(1500, 4000, 1500, 6400, 50, 0.0026, 400, 5, { oxide: 25, gateH: 450, junction: 500, spacer: 250, isolation: 'grown', isolationDepth: 700, metal: 'aluminium', stack: [[6400, 900], [7000, 1000]] }),
  p2000: planar(2000, 5600, 2000, 8000, 60, 0.0022, 800, 5, { logic: 'nmos', oxide: 40, gateH: 450, junction: 600, spacer: 0, isolation: 'grown', isolationDepth: 800, metal: 'aluminium', stack: [[8000, 1000]], stretch: 1.5 }),
  p3000: planar(3000, 7000, 3000, 11000, 76, 0.0009, 1600, 5, { logic: 'nmos', oxide: 70, gateH: 500, junction: 800, spacer: 0, isolation: 'grown', isolationDepth: 900, metal: 'aluminium', stack: [[11000, 1000]], stretch: 2 }),
  p6000: planar(6000, 16000, 6000, 16000, 120, 0.0003, 5000, 5, { logic: 'nmos', oxide: 100, gateH: 500, junction: 1300, spacer: 0, isolation: 'grown', isolationDepth: 1000, metal: 'aluminium', stack: [[16000, 1000]], stretch: 3 }),
  p10000: planar(10000, 28000, 10000, 20000, 150, 0.00019, 10000, 15, { logic: 'pmos', oxide: 100, gateH: 500, junction: 2000, spacer: 0, isolation: 'grown', isolationDepth: 1000, metal: 'aluminium', stack: [[20000, 1000]], stretch: 4 }),
} satisfies Record<string, Node>;
export type NodeId = keyof typeof TABLE;
export const NODES: Record<NodeId, Node> = TABLE;

/** Where a stage hangs: which route it belongs to, and its place in the parent. */
export interface Slot {
  chip: string;
  parent: string;
  anchor: Vec3;
  node: Node;
}

/** The nearest process in the table to a chip's own. Sizes with no era-correct match take their neighbour's. */
export function nodeFor(nm: number, maker: string, memory = false): NodeId {
  const intel = maker === 'Intel';
  // The circuits around a memory array stayed flat long after processors moved to fins.
  if (memory && nm < 28) return 'p20';
  if (nm <= 1.8) return 'i18a';
  if (nm <= 2) return intel ? 'i18a' : 'n2';
  if (nm <= 3) return maker === 'Samsung' ? 's3' : 'n3';
  if (nm <= 4) return 'n4';
  if (nm <= 5) return 'n5';
  if (nm <= 7) return 'n7';
  if (nm <= 8) return 's8';
  if (nm <= 10) return intel ? 'i10' : 'n10';
  if (nm <= 14 && intel) return 'i14';
  if (nm <= 16) return 'n16';
  if (nm <= 22 && intel) return 'i22';
  const flat: [number, NodeId][] = [[24, 'p20'], [30, 'p28'], [36, 'p32'], [59, intel ? 'p45' : 'p40'], [70, 'p65'], [100, 'p90'], [140, 'p130'], [200, 'p180'], [290, 'p250'], [420, 'p350'], [650, 'p500'], [900, 'p800'], [1300, 'p1000'], [1700, 'p1500'], [2400, 'p2000'], [4000, 'p3000'], [8000, 'p6000']];
  return flat.find(([max]) => nm <= max)?.[1] ?? 'p10000';
}
