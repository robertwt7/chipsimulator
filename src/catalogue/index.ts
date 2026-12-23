import type { Fact, StageDef, Vec3 } from '../engine/types';
import { CIRCUITS, type CircuitId } from '../stages/bipolar/circuits';
import type { Chip, Die, Package } from '../stages/chips';
import type { MemoryCell, Plan, Work } from '../stages/floorplan';
import { sensorEdge } from '../stages/floorplan';
import type { Sensor } from '../stages/sensor';
import { nodeFor, NODES } from '../stages/nodes';
import { chipRoute } from '../stages/route';
import data from './data.json';

/** One piece of silicon, as published. Built by scripts/catalogue from Wikipedia's lists. */
export interface Entry {
  id: string;
  name: string;
  maker: string;
  year: number;
  kind: 'cpu' | 'gpu' | 'soc' | 'mcu' | 'basic' | 'sound' | 'support' | 'memory' | 'fpga' | 'ai' | 'sensor' | 'dsp';
  nm: number;
  mm2: number;
  /** What was not published: n = process, t = area worked out from transistors, a = a typical area. */
  guess?: string;
  /** Transistors. */
  tr?: number;
  bits?: number;
  big?: number;
  small?: number;
  gpu?: number;
  /** Repeated blocks on a graphics chip. What the source counts changes with the design. */
  units?: number;
  /** Legs on its package, where known. */
  pins?: number;
  /** Sounds a sound chip can play at once, and one thing it was used in. */
  voices?: number;
  use?: string;
  /** False for a microcontroller that keeps its program in a separate chip. */
  flash?: boolean;
  /** Set for the few chips made of bipolar transistors. */
  circuit?: CircuitId;
  /** Image sensors: pixels across and down, their width in µm, pixels in a row under one colour, and how the light gets in. */
  px?: [number, number];
  um?: number;
  bin?: number;
  lit?: Sensor['lit'];
  /** The other side of a pixel that is not square, µm. For CCDs: how the charge travels, sets of gates, no colour filters. And the die, if published, mm. */
  uy?: number;
  path?: Sensor['path'];
  phases?: 2 | 3;
  mono?: boolean;
  die?: [number, number];
  cap?: string;
  mem?: string;
  /** Products sold with this silicon inside. */
  also?: string[];
  src: string;
}

/** Chips that already have a hand-made place on the bench. */
const ON_BENCH: Record<string, string> = {
  'intel-4004': 'i4004', 'apple-m1': 'm1', 'apple-m5': 'm5', 'apple-a20-pro': 'a20-pro', 'nvidia-gh100-hopper': 'h100', 'nvidia-gb202': 'rtx-5090', 'nvidia-ga102': 'rtx-3080', 'nvidia-gr200-rubin': 'rubin',
  'samsung-exynos-2600': 'exynos-2600', 'qualcomm-snapdragon-8-elite-gen-5-sm8850-ac': 'snapdragon-gen5', 'qualcomm-snapdragon-8-elite-gen-6-sm8950': 'snapdragon-gen6', 'mediatek-dimensity-9500': 'dimensity-9500', 'cerebras-wafer-scale-engine-3': 'wse-3', 'cerebras-wafer-scale-engine': 'wse-1', 'cerebras-wafer-scale-engine-2': 'wse-2',
};
/** Every chip in the source lists, oldest first. */
export const ALL = data as Entry[];
/** The ones that are not on the bench. */
export const CATALOGUE = ALL.filter((e) => !(e.id in ON_BENCH));
const byId = new Map(CATALOGUE.map((e) => [e.id, e]));
export const TOTAL = ALL.length;
/** The stage that opens a chip. */
export const doorOf = (e: Entry) => {
  const own = ON_BENCH[e.id] ?? e.id;
  return own.startsWith('wse-') || own === 'i4004' ? own : `${own}/package`;
};

export const count = (n: number) =>
  n >= 1e12 ? `${+(n / 1e12).toPrecision(3)} trillion` : n >= 1e9 ? `${+(n / 1e9).toPrecision(3)} billion` : n >= 1e6 ? `${+(n / 1e6).toPrecision(3)} million` : n.toLocaleString('en-US');
const length = (nm: number) => (nm >= 1000 ? `${+(nm / 1000).toPrecision(3)} µm` : `${nm} nm`);
export const processOf = (e: Entry) => (e.nm === 1.8 ? '18A' : length(e.nm));

/** The year and the process, for lists and names that pop up. */
export const brief = (e: Entry) => `${e.year}, ${e.guess?.includes('n') ? 'process unknown' : processOf(e)}`;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const TINT = { cpu: '#7aa3b8', soc: '#7aa3b8', mcu: '#8fae7a', basic: '#a8a27c', sound: '#a8a27c', support: '#8fa3a0', gpu: '#6d7f9c', memory: '#8d86b8', fpga: '#7fae9a', ai: '#b07a90', sensor: '#5c7da6', dsp: '#7f9a7a' };
export const tintOf = (e: Entry) => (e.year < 1985 && e.kind !== 'memory' ? '#a8a27c' : TINT[e.kind]);

const cellOf = (e: Entry): MemoryCell => {
  const m = `${e.mem ?? ''} ${e.name}`;
  if (/V-NAND|\d{2,}L/.test(m)) return 'vnand';
  if (/NAND/.test(m)) return 'nand';
  // Early memories that are wiped with electricity use the same kind of cell as NOR flash.
  if (/NOR|EEPROM/.test(m)) return 'nor';
  if (/EPROM/.test(m)) return 'eprom';
  if (/RRAM/.test(m)) return 'rram';
  if (/SRAM/.test(m)) return 'sram';
  if (/ROM/.test(m)) return 'rom';
  if (e.nm >= 1000) return e.year <= 1972 && (e.tr ?? 0) % 3 === 0 ? 'dram3' : 'dram-flat';
  return 'dram';
};

/** Metal layers in 3D flash: from the name, or usual for the year. */
const layersOf = (e: Entry) => Number(/(\d{2,})L/.exec(`${e.mem ?? ''} ${e.name}`)?.[1] ?? (e.year < 2018 ? 64 : 92));

/** Largest piece a printing machine can expose at once is 858 mm², so anything bigger is several dies. */
const RETICLE = 858;
/** The one chip here whose maker published a floorplan with sizes. */
const TPU = 'google-tpu-v1';
const isSwitch = (e: Entry) => /NVSwitch/.test(e.name);
const EDGE = { memory: 1.6, cpu: 1.12, soc: 1.08, mcu: 1.05, basic: 1.05, sound: 1.1, support: 1.1, gpu: 1.1, fpga: 1.15, ai: 1.05, sensor: 1.33, dsp: 1.1 };

export interface Shape {
  /** Size of one die, mm. */
  w: number;
  d: number;
  pieces: number;
}
const sensorOf = (e: Entry): Sensor => ({ px: e.px!, um: e.um!, bin: e.bin ?? 1, lit: e.lit!, uy: e.uy, path: e.path, phases: e.phases, mono: e.mono, edge: e.die && [(e.die[0] - (e.px![0] * e.um!) / 1000) / 2, (e.die[1] - (e.px![1] * (e.uy ?? e.um!)) / 1000) / 2] });
/** Height of a pixel, µm. */
const tallOf = (e: Entry) => e.uy ?? e.um!;
export function shapeOf(e: Entry): Shape {
  if (e.kind === 'sensor') {
    const m = sensorEdge(sensorOf(e));
    return { w: +((e.px![0] * e.um!) / 1000 + 2 * m[0]).toFixed(3), d: +((e.px![1] * tallOf(e)) / 1000 + 2 * m[1]).toFixed(3), pieces: 1 };
  }
  const pieces = e.mm2 > RETICLE ? Math.ceil(e.mm2 / 800) : 1;
  const one = e.mm2 / pieces;
  const w = Math.sqrt(one * (e.id === TPU ? 818 / 643 : EDGE[e.kind]));
  return { w: +w.toFixed(2), d: +(one / w).toFixed(2), pieces };
}

const WORK: Record<string, Work> = { SID: 'voice', 8253: 'timer', 8259: 'queue', 'Z80 SIO': 'serial', '16550A': 'serial16' };
function planOf(e: Entry, { w, d, pieces }: Shape): Plan {
  const share = (n: number) => Math.max(1, Math.round(n / pieces));
  if (e.kind === 'memory') return { kind: 'memory', cell: cellOf(e), f: Math.max(17, e.nm), layers: layersOf(e), mats: clamp(Math.round(w / 1.4), 2, 10) };
  if (e.circuit) return { kind: 'bipolar', circuit: e.circuit };
  if (e.kind === 'sensor') return { kind: 'sensor', ...sensorOf(e) };
  if (e.kind === 'fpga') return { kind: 'fpga' };
  if (e.kind === 'sound' || e.kind === 'support') return { kind: 'early', role: e.kind, work: WORK[e.name.split(' ')[0]] ?? WORK[e.name] };
  if (e.kind === 'dsp' && !(e.big! > 1)) return { kind: 'early', role: 'dsp', work: 'filter' };
  if (e.kind === 'mcu') return { kind: 'mcu', cores: clamp(e.big ?? 1, 1, 2), flash: e.flash ?? true, analog: !/8048|8051|PIC16|AT90S8515/.test(e.name) };
  if (e.id === TPU) return { kind: 'tpu' };
  if (isSwitch(e)) return { kind: 'switch', ports: 64 };
  if (e.kind === 'ai') return { kind: 'tiles', cols: Math.max(2, Math.round(w / 2.6)), rows: Math.max(2, Math.round(d / 2.6)), work: /^TPU/.test(e.name) ? 'matrix' : undefined };
  if (e.kind === 'gpu') {
    if (e.year < 1995 && (e.tr ?? 0) < 1e6) return { kind: 'early', role: 'video', work: /TIA|TMS9918|VIC-II|YM7101/.test(e.name) ? 'sprites' : undefined };
    if (e.year < 2006) return { kind: 'pipeline', pipes: e.units && e.units <= 24 ? e.units : clamp(Math.round((w * d) / 40), 1, 8) };
    const n = e.units && e.units >= 2 && e.units <= 200 ? e.units : clamp(Math.round((w * d) / 5), 2, 160);
    // Tiles come in two halves, so rows are even.
    const best = Math.sqrt((n * d) / w / 1.25);
    const off = (rows: number) => Math.abs(rows * Math.max(1, Math.round(n / rows)) - n) / n + Math.abs(Math.log(rows / best)) * 0.25;
    const rows = [2, 4, 6, 8, 10, 12, 14, 16].reduce((a, b) => (off(b) < off(a) ? b : a));
    return { kind: 'gpu', cols: Math.max(1, Math.round(n / rows)), rows, old: e.year < 2018 };
  }
  if (e.kind === 'soc') {
    if (e.nm > 180) return { kind: 'early', role: 'radio' };
    const big = clamp(e.big ?? (e.year < 2011 ? 1 : 4), 1, 12);
    return { kind: 'soc', big, small: clamp(e.small ?? 0, 0, 12), gpu: e.year < 2007 ? 0 : clamp(e.gpu ?? (e.year < 2014 ? 2 : 4), 1, 20), simple: e.year < 2011 };
  }
  if (e.year < 1989 || (e.tr ?? 1e9) < 4e5) return { kind: 'early', role: 'cpu' };
  const cores = share(e.big ?? 1);
  if (cores === 1 && e.nm > 100) return { kind: 'classic', l2: e.year >= 1999 };
  if (cores > 16) return { kind: 'mesh', cores };
  return { kind: 'cpu', big: cores, small: clamp(share(e.small ?? 0), 0, 24) * (e.small ? 1 : 0), simple: false };
}

function packageOf(e: Entry, { w, d }: Shape): { pkg: [number, number]; board: string; package: Package } {
  const S = Math.max(w, d);
  const era = e.year;
  // CCDs came in ceramic, with pins in two rows and a window.
  if (e.path && S > 3) return { pkg: [Math.max(14, w + 8), Math.max(14, d + 6)], board: '#23262c', package: { cover: 'bare', mount: 'balls', wired: 'dip', ceramic: true, glass: true } };
  if (e.kind === 'sensor') return { pkg: [w + Math.max(1.2, w * 0.18), d + Math.max(1.2, d * 0.18)], board: '#23262c', package: { cover: 'bare', mount: 'balls', wired: 'balls', ceramic: S > 9, glass: true } };
  const own = e.kind === 'sound' || e.kind === 'support' || (e.kind === 'dsp' && !(e.big! > 1));
  // Later ones were soldered flat to the board.
  if (own && era > 1989) return { pkg: [Math.max(14, S + 8), Math.max(14, S + 8)], board: '#23262c', package: { cover: 'bare', mount: 'balls', wired: 'leads' } };
  if (own || (e.kind === 'memory' ? era < 1988 : e.kind === 'gpu' ? era < 1987 : e.kind === 'cpu' && era < 1984 && S < 11)) {
    const pins = e.pins ? e.pins : e.kind === 'memory' ? (era < 1980 ? 16 : 24) : (e.bits ?? 8) > 8 ? 40 : (e.bits ?? 8) < 8 ? 24 : 40;
    return { pkg: [pins * 1.29 + 0.6, Math.max(pins > 24 ? 14.5 : 7.4, d + 4)], board: '#3a3340', package: { cover: 'bare', mount: 'balls', wired: 'dip', ceramic: true } };
  }
  if (e.kind === 'memory') return era < 2003 ? { pkg: [Math.max(18, w + 3), Math.max(8, d + 2)], board: '#23262c', package: { cover: 'bare', mount: 'balls', wired: 'leads' } } : { pkg: [Math.max(13, w + 1.5), Math.max(9, d + 1.5)], board: '#23262c', package: { cover: 'bare', mount: 'balls', wired: 'balls' } };
  if (e.kind === 'cpu' && era < 1999) {
    const side = Math.max(34, Math.ceil((S + 18) / 2.54) * 2.54);
    return { pkg: [side, side], board: '#6b5f6c', package: { cover: 'bare', mount: 'balls', wired: 'pins', ceramic: true } };
  }
  if (e.circuit) return { pkg: [CIRCUITS[e.circuit].pads.length * 1.29 + 0.6, 6.4], board: '#23262c', package: { cover: 'bare', mount: 'balls', wired: 'dip' } };
  if (e.kind === 'mcu' && era < 2000) {
    const pins = /^PIC16/.test(e.name) ? 18 : 40;
    return { pkg: [pins * 1.29 + 0.6, Math.max(pins > 24 ? 14.5 : 7.4, d + 3)], board: '#23262c', package: { cover: 'bare', mount: 'balls', wired: 'dip' } };
  }
  // Small, cheap chips still use wires today.
  const tiny = e.kind === 'mcu' || (e.kind === 'soc' && e.mm2 <= 20);
  if ((e.kind === 'gpu' && era < 1998) || (e.kind === 'soc' && era < 2001) || tiny) {
    const side = tiny ? Math.max(8, S + 4) : Math.max(20, S + 10);
    return { pkg: [side, side], board: '#23262c', package: { cover: 'bare', mount: 'balls', wired: 'leads' } };
  }
  if (e.kind === 'soc' && S < 14) {
    const side = Math.max(12, S + 4);
    if (era < 2010) return { pkg: [side, side], board: '#23262c', package: { cover: 'bare', mount: 'balls', wired: 'balls' } };
    return { pkg: [Math.max(12, w + 4), Math.max(12, d + 4)], board: '#1d4a3a', package: { cover: w * d > 45 && e.big && e.gpu !== 0 ? 'memory' : 'bare', mount: 'balls' } };
  }
  if (e.kind === 'gpu' && era < 2002) return { pkg: [Math.max(28, S + 14), Math.max(28, S + 14)], board: '#23262c', package: { cover: 'bare', mount: 'balls', wired: 'balls' } };
  const side = Math.max(e.kind === 'cpu' ? 37.5 : 29, S * 1.7);
  return { pkg: [side, side], board: '#1d4a3a', package: { cover: e.kind === 'cpu' && era >= 2003 ? 'lid' : 'bare', mount: e.kind === 'cpu' ? 'pads' : 'balls' } };
}

const KIND = { cpu: 'processor', gpu: 'graphics chip', soc: 'system on a chip', mcu: 'microcontroller', basic: 'basic chip', sound: 'sound chip', support: 'support chip', memory: 'memory chip', fpga: 'programmable logic chip', ai: 'AI processor', sensor: 'image sensor', dsp: 'signal processor' };
const article = (s: string) => (/^[aeio]/i.test(s) ? 'an' : 'a');
const WHAT: Record<Entry['kind'], string> = {
  cpu: 'The part of a computer that follows a program, one instruction after another.',
  gpu: 'It draws pictures by doing the same work on many pixels at once.',
  soc: 'Processor, graphics, radio or sound, and much of the rest of a device, all on one piece of silicon.',
  mcu: 'A whole small computer on one chip, with its program and memory inside. They run washing machines, keyboards, cars and toys, and far more of them are made than of any other processor.',
  basic: 'A few dozen parts that do one job.',
  sound: 'It made music, speech or noises for a computer, a game or a phone, so that the processor did not have to.',
  dsp: 'It works on sounds, pictures and radio signals as they come in, by multiplying and adding without a pause.',
  support: 'It took one chore off a processor that had no room for it, such as counting time or talking to a printer.',
  memory: 'Row upon row of identical cells, each holding a single bit.',
  fpga: 'Its circuits can be rewired by loading a file, long after it leaves the factory.',
  sensor: 'It lies behind the lens of a camera, catches the image and turns it into numbers.',
  ai: 'Built to multiply and add in bulk, which is most of what a neural network needs.',
};

const whatOf = (e: Entry) =>
  isSwitch(e) ? 'It carries numbers between graphics chips, so that many of them can work on one problem. It does very little arithmetic of its own.' :
  e.kind === 'gpu' && e.year < 1995 && (e.tr ?? 0) < 1e6 ? 'It turned a few numbers left in its registers into a picture, just in time for each line on the screen.' : WHAT[e.kind];
const nounOf = (e: Entry) => (e.circuit ? CIRCUITS[e.circuit].noun : isSwitch(e) ? 'switch chip' : KIND[e.kind]);
export const summary = (e: Entry) => `${e.maker} ${nounOf(e)}, ${e.year}.`;

function facts(e: Entry, s: Shape): Fact[] {
  const g = e.guess ?? '';
  const out: Fact[] = [['Maker', e.maker], ['Year', String(e.year)]];
  out.push(['Process', g.includes('n') ? `not found, drawn as ${length(e.nm)}` : processOf(e)]);
  out.push([s.pieces > 1 ? 'Total silicon' : 'Die', g.includes('t') || g.includes('a') ? `not published, drawn as ${+e.mm2.toPrecision(2)} mm²` : `${+e.mm2.toPrecision(4)} mm²`]);
  if (e.kind === 'sensor') {
    const [x, y] = e.px!;
    out.pop();
    out.push(['Pixels', `${((x * y) / 1e6).toPrecision(3).replace(/\.0+$/, '')} million (${x.toLocaleString('en-US')} × ${y.toLocaleString('en-US')})`], ['Pixel size', e.uy ? `${e.um} × ${e.uy} µm` : `${e.um} µm`], ['Area that catches light', `${+((x * e.um!) / 1000).toPrecision(3)} × ${+((y * tallOf(e)) / 1000).toPrecision(3)} mm`]);
    if (e.die) out.push(['Die', `${e.die[0]} × ${e.die[1]} mm`]);
  }
  if (e.tr) out.push(['Transistors', count(e.tr)]);
  if (e.cap) out.push(['Capacity', e.cap]);
  if (e.big) out.push(['CPU cores', e.small ? `${e.big} + ${e.small}` : String(e.big)]);
  if (e.bits) out.push(['Word size', `${e.bits} bits`]);
  if (e.voices) out.push(['Sounds at once', String(e.voices)]);
  if (e.use) out.push(['Used in', e.use]);
  return out;
}

/** Says plainly which parts of the picture come from published figures. */
function honesty(e: Entry, s: Shape): string {
  const g = e.guess ?? '';
  const node = NODES[nodeFor(e.nm, e.maker, e.kind === 'memory')];
  const out: string[] = [];
  if (e.kind === 'sensor') {
    if (s.w * s.d > RETICLE) out.push('It is larger than a machine can print in one go, so it was printed in several pieces that join up.');
    return [...out, `${e.path ? 'It is a CCD, the kind that came before the sensors in phones. ' : ''}The area that catches light is worked out from its pixels. ${e.die ? 'We did not find the process, so it is drawn' : 'We found neither the process nor the size of the strip around it, so those are typical ones,'} with ${node.label} transistors.${e.maker === 'Samsung' && e.lit === 'stacked' ? ' We take it to be stacked on a second chip, as sensors like it usually are.' : ''}`].join(' ');
  }
  if (g.includes('n')) out.push(`We could not find which process it was made on, so everything below the surface is a generic ${node.label} chip, which was usual for its year.`);
  if (g.includes('t')) out.push('Its size is not published. We worked it out from its transistor count and the density of similar chips.');
  if (g.includes('a')) out.push('Its size is not published, so it is drawn at a size typical for its kind and year.');
  if (s.pieces > 1) out.push(`The published area is more than a machine can print in one piece, so it is drawn as ${s.pieces} equal dies.`);
  if (!g.includes('n') && node.nm !== e.nm) out.push(`The transistors are drawn from our nearest model, ${node.label}.`);
  out.push(e.id === TPU ? 'The floorplan is the real one, from the paper Google wrote about it. The detail inside each block is ours.' : 'The floorplan shows the usual parts for a chip of this kind and age. It is not traced from the real one.');
  return out.join(' ');
}

export function toChip(e: Entry): Chip {
  const s = shapeOf(e);
  const { pkg, board, package: pack } = packageOf(e, s);
  const cols = Math.ceil(Math.sqrt(s.pieces));
  const rows = Math.ceil(s.pieces / cols);
  const dies = Array.from({ length: s.pieces }, (_, i): Die => ({ x: ((i % cols) - (cols - 1) / 2) * (s.w + 0.8), z: (Math.floor(i / cols) - (rows - 1) / 2) * (s.d + 0.8), w: s.w, d: s.d, tint: tintOf(e) })) as [Die, ...Die[]];
  if (s.pieces > 1) {
    pkg[0] = Math.max(pkg[0], cols * (s.w + 0.8) * 1.4);
    pkg[1] = Math.max(pkg[1], rows * (s.d + 0.8) * 1.4);
  }
  const also = e.also?.length ? ` Sold as ${e.also.slice(0, 4).join(', ')}${e.also.length > 4 ? ' and others' : ''}.` : '';
  return {
    id: e.id, name: e.name.startsWith(e.maker) || e.name.startsWith('STM32') || e.kind === 'memory' ? e.name : `${e.maker} ${e.name}`.replace(/^(\S+) \1 /, '$1 '), group: '', at: [0, 0], pkg: [+pkg[0].toFixed(1), +pkg[1].toFixed(1)], board, dies,
    node: nodeFor(e.nm, e.maker, e.kind === 'memory'), plan: planOf(e, s), package: pack, parent: 'archive', transistors: e.guess?.includes('t') || !e.tr ? undefined : e.tr,
    note: `${article(nounOf(e))[0].toUpperCase()}${article(nounOf(e)).slice(1)} ${nounOf(e)} from ${e.year}.${also}`,
    story: e.circuit ? `${CIRCUITS[e.circuit].what} Every part of it is here, though the places and the wiring are our own simplified version. We found no published size for this version, so it is drawn at a typical one.` : `${whatOf(e)} ${honesty(e, s)}`,
    facts: facts(e, s),
  };
}

const routes = new Map<string, Map<string, StageDef>>();
/** The stages of one catalogue chip, made the first time someone asks. */
export function catalogueRoute(chipId: string, anchorOf: (id: string) => Vec3): Map<string, StageDef> | undefined {
  const e = byId.get(chipId);
  if (!e) return undefined;
  let r = routes.get(chipId);
  if (!r) {
    r = new Map(chipRoute(toChip(e), anchorOf(chipId)).map((s) => [s.id, s]));
    routes.set(chipId, r);
  }
  return r;
}
export const entry = (id: string) => byId.get(id);
