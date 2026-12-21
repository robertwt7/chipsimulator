import type { StageDef } from '../engine/types';
import { atom } from './atom';
import { bench } from './bench';
import { cell } from './cell';
import { channel } from './channel';
import { core } from './core';
import { i4004 } from './i4004';
import { lattice } from './lattice';
import { logic } from './logic';
import { nanosheet } from './nanosheet';
import { phone } from './phone';
import { planar } from './planar';
import { waferCores } from './wafer-cores';
import { waferDie } from './wafer-die';
import { wires } from './wires';

/** Add a stage here and set its `parent`; ruler, routing and preloading follow. */
const all: StageDef[] = [
  bench,
  phone, core, logic, wires, cell, nanosheet, channel, lattice, atom,
  waferDie, waferCores,
  i4004, planar,
];

export const ROOT = bench.id;
export const registry = new Map(all.map((s) => [s.id, s]));
