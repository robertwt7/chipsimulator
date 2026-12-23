import type { Vec3 } from '../engine/types';

/** A process generation. Lengths in nm unless noted. Sources: docs/facts.md. */
export interface Node {
  id: string;
  /** What people call it: "2 nm", "18A". */
  label: string;
  /** The marketing number, also drawn as a true-length bar. */
  nm: number;
  kind: 'nanosheet' | 'finfet';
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
  /** Power is wired from the back of the wafer. */
  backPower?: boolean;
  blurb: string;
}

const finfet = { kind: 'finfet' as const, finPitch: 28, body: 6, sheetY: [] };

export const NODES = {
  n2: { id: 'n2', label: '2 nm', nm: 2, kind: 'nanosheet', gatePitch: 48, gateLength: 14, metal: 24, row: 0.15, density: 313, sram: 0.0175, volts: 0.7, finPitch: 0, body: 5, sheetY: [13, 28, 43], blurb: 'nanosheet' },
  i18a: { id: 'i18a', label: '18A', nm: 1.8, kind: 'nanosheet', gatePitch: 50, gateLength: 14, metal: 32, row: 0.16, density: 238, sram: 0.021, volts: 0.75, finPitch: 0, body: 5, sheetY: [12, 25, 38, 51], backPower: true, blurb: 'nanosheet' },
  n3: { ...finfet, id: 'n3', label: '3 nm', nm: 3, gatePitch: 48, gateLength: 16, metal: 23, row: 0.143, density: 216, sram: 0.021, volts: 0.7, finPitch: 26, blurb: 'FinFET' },
  n4: { ...finfet, id: 'n4', label: '4 nm', nm: 4, gatePitch: 51, gateLength: 17, metal: 28, row: 0.21, density: 138, sram: 0.021, volts: 0.75, blurb: 'FinFET' },
  n5: { ...finfet, id: 'n5', label: '5 nm', nm: 5, gatePitch: 51, gateLength: 17, metal: 28, row: 0.21, density: 138, sram: 0.021, volts: 0.75, blurb: 'FinFET' },
  s8: { ...finfet, id: 's8', label: '8 nm', nm: 8, gatePitch: 64, gateLength: 20, metal: 44, row: 0.38, density: 61, sram: 0.026, volts: 0.8, finPitch: 42, body: 7, blurb: 'FinFET' },
} satisfies Record<string, Node> as Record<'n2' | 'i18a' | 'n3' | 'n4' | 'n5' | 's8', Node>;
export type NodeId = keyof typeof NODES;

/** Where a stage hangs: which route it belongs to, and its place in the parent. */
export interface Slot {
  chip: string;
  parent: string;
  anchor: Vec3;
  node: Node;
}
