import type { Control, RangeControl, ToggleControl } from '../../engine/types';

/** Early chips made of bipolar transistors: what is on them, where it is drawn, and how it behaves. No drawing code. Lengths in µm. */
export type CircuitId = '555' | '741' | '7400';
/** npn, npn with two emitters, sideways pnp, diode, resistor, capacitor. */
export type Kind = 'n' | 'm' | 'p' | 'd' | 'r' | 'c';

interface Group {
  id: string;
  name: string;
  note: string;
  parts: string;
  /** Place on the die, as fractions of the area inside the pads: left, top, right, bottom. */
  at: [number, number, number, number];
}
interface Spec {
  noun: string;
  what: string;
  groups: Group[];
  /** Wires between groups. */
  links: [number, number][];
  /** Name of each pin, and the groups it feeds. */
  pads: [name: string, ...groups: number[]][];
}

const gate = (i: number, at: Group['at']): Group => ({
  id: `gate${i}`, name: `NAND gate ${i}`, parts: 'mnnndrrrr', at,
  note: 'Its output is low only when both inputs are high. The transistor at the input has two emitters, one for each input, which was the trick that made this family fast and cheap.',
});
export const CIRCUITS: Record<CircuitId, Spec> = {
  '555': {
    noun: 'timer chip',
    what: 'It switches on and off by itself, at a pace set by one resistor and one capacitor outside the chip. It has blinked lights and beeped alarms since the early 1970s.',
    groups: [
      { id: 'threshold', name: 'Upper comparator', note: 'Watches the capacitor. When its voltage passes two thirds of the supply, it tells the memory to switch the output off.', parts: 'nnnnppppr'.concat('rr'), at: [0, 0, 0.55, 0.4] },
      { id: 'divider', name: 'Three equal resistors', note: 'Split the supply into thirds, which gives the two comparators their marks. Each is about 5,000 ohms.', parts: 'rrr', at: [0.57, 0, 1, 0.18] },
      { id: 'trigger', name: 'Lower comparator', note: 'Tells the memory to switch the output on again when the capacitor has fallen to one third of the supply.', parts: 'ppnnprr', at: [0.57, 0.2, 1, 0.52] },
      { id: 'memory', name: 'One bit of memory', note: 'Two transistors that hold each other on or off. It remembers whether the chip is filling or emptying the capacitor.', parts: 'nnpnprrr', at: [0, 0.42, 0.55, 0.7] },
      { id: 'output', name: 'Output', note: 'Large transistors that push or pull enough current for a lamp or a small loudspeaker.', parts: 'nnnnpnddrrr', at: [0, 0.72, 0.62, 1] },
      { id: 'discharge', name: 'Discharge transistor', note: 'Empties the capacitor when the memory says so.', parts: 'nr', at: [0.66, 0.6, 1, 0.8] },
    ],
    links: [[1, 0], [1, 2], [0, 3], [2, 3], [3, 4], [3, 5]],
    pads: [['Ground', 1, 4, 5], ['Trigger', 2], ['Output', 4], ['Reset', 3], ['Control', 1], ['Threshold', 0], ['Discharge', 5], ['Supply', 0, 1, 4]],
  },
  '741': {
    noun: 'amplifier chip',
    what: 'It makes the difference between two voltages about 200,000 times larger. Circuits around it hand part of the output back, which tames it into almost anything: a mixer, a filter, a thermostat.',
    groups: [
      { id: 'input', name: 'Input pair', note: 'Compares the two inputs. A difference of a few millionths of a volt tips the current from one side to the other.', parts: 'nnpppp', at: [0, 0, 0.6, 0.27] },
      { id: 'load', name: 'Mirror', note: 'Copies the current on one side to the other, so the difference between them comes out as a single signal.', parts: 'nnnrrr', at: [0, 0.29, 0.36, 0.72] },
      { id: 'bias', name: 'Steady currents', note: 'Sets the small fixed currents that every other part runs on.', parts: 'nnpprr', at: [0.63, 0, 1, 0.36] },
      { id: 'cap', name: 'Capacitor', note: 'The largest thing on the chip: a metal plate over silicon with a thin insulator between, about 25 picofarads. It slows the amplifier down just enough to stop it from howling.', parts: 'c', at: [0.4, 0.3, 0.6, 0.7] },
      { id: 'gain', name: 'Main amplifier', note: 'Two transistors, the first driving the second. Most of the amplification happens here.', parts: 'nnnrr', at: [0.63, 0.38, 1, 0.72] },
      { id: 'output', name: 'Output', note: 'One transistor pushes current out and the other pulls it in. Others watch them and step in if the output is shorted.', parts: 'npnnrrrr', at: [0, 0.75, 1, 1] },
    ],
    links: [[2, 0], [0, 1], [1, 3], [1, 4], [3, 4], [2, 4], [4, 5]],
    pads: [['Offset', 1], ['Input −', 0], ['Input +', 0], ['Supply −', 1, 5], ['Offset', 1], ['Output', 5], ['Supply +', 2, 5], ['Not used']],
  },
  '7400': {
    noun: 'logic chip',
    what: 'Four small decisions on one chip. Any digital circuit can be built from this one gate, and whole computers were: racks of boards covered in chips like this.',
    groups: [gate(1, [0, 0, 0.48, 0.48]), gate(2, [0, 0.52, 0.48, 1]), gate(3, [0.52, 0.52, 1, 1]), gate(4, [0.52, 0, 1, 0.48])],
    links: [],
    pads: [['1A', 0], ['1B', 0], ['1Y', 0], ['2A', 1], ['2B', 1], ['2Y', 1], ['Ground', 0, 1, 2, 3], ['3Y', 2], ['3A', 2], ['3B', 2], ['4Y', 3], ['4A', 3], ['4B', 3], ['Supply', 0, 1, 2, 3]],
  },
};
export const tally = (id: CircuitId) => {
  const all = CIRCUITS[id].groups.map((g) => g.parts).join('');
  const n = (k: string) => [...all].filter((c) => k.includes(c)).length;
  return { transistors: n('nmp'), diodes: n('d'), resistors: n('r'), capacitors: n('c') };
};

// ---- where things go ----
/** Wires run on this grid. */
export const GRID = 20;
export const PAD = 100;
/** Footprint, and the contacts wires can land on, measured from the centre. */
export const PIECES: Record<Kind, { w: number; d: number; pins: [number, number][] }> = {
  n: { w: 140, d: 70, pins: [[-40, 0], [0, 0], [40, 0]] },
  m: { w: 160, d: 80, pins: [[-60, 0], [-20, 0], [20, 0], [60, 0]] },
  p: { w: 140, d: 90, pins: [[-40, 0], [0, 0], [60, 0]] },
  d: { w: 90, d: 60, pins: [[-20, 0], [20, 0]] },
  r: { w: 140, d: 60, pins: [[-60, -20], [60, 20]] },
  c: { w: 240, d: 300, pins: [[-120, 0], [120, 0]] },
};
export interface Piece {
  kind: Kind;
  group: number;
  x: number;
  z: number;
}
export interface Wire {
  group: number;
  pad?: number;
  /** Straight runs. Where two wires must cross, one dives through the silicon. */
  runs: { x0: number; z0: number; x1: number; z1: number; under: boolean }[];
}
export interface Drawing {
  pieces: Piece[];
  pads: { x: number; z: number }[];
  wires: Wire[];
}

export function draw(id: CircuitId, W: number, D: number): Drawing {
  const { groups, links, pads: names } = CIRCUITS[id];
  const snap = (v: number) => Math.round(v / GRID) * GRID;
  const [hw, hd] = [snap(W / 2 - 80), snap(D / 2 - 80)];
  // Pins count round the package, down one side and up the other.
  const half = names.length / 2;
  const pads = names.map((_, i) => {
    const left = i < half;
    const k = left ? i : names.length - 1 - i;
    if (half === 4) return { x: (left ? -1 : 1) * hw, z: snap(-hd + (k * 2 * hd) / 3) };
    // Fourteen will not fit down two sides, so the ends share the top and bottom edges.
    if (k === 0 || k === half - 1) return { x: (left ? -1 : 1) * snap(hw * 0.36), z: k ? hd : -hd };
    return { x: (left ? -1 : 1) * hw, z: snap(-hd + ((k - 1) * 2 * hd) / (half - 3)) };
  });
  const [iw, id2] = [W / 2 - 150, D / 2 - (half === 4 ? 40 : 150)];
  const pieces: Piece[] = [];
  groups.forEach((g, group) => {
    const [x0, z0, x1, z1] = [(g.at[0] * 2 - 1) * iw, (g.at[1] * 2 - 1) * id2, (g.at[2] * 2 - 1) * iw, (g.at[3] * 2 - 1) * id2];
    const n = g.parts.length;
    const cols = Math.max(1, Math.min(n, Math.floor((x1 - x0) / 165)));
    const rows = Math.ceil(n / cols);
    [...g.parts].forEach((kind, i) => pieces.push({ kind: kind as Kind, group, x: snap(x0 + (((i % cols) + 0.5) * (x1 - x0)) / cols), z: snap(z0 + ((Math.floor(i / cols) + 0.5) * (z1 - z0)) / rows) }));
  });

  // ---- wires, laid one at a time by the cheapest path through what is already there ----
  const [nx, nz] = [Math.floor(W / 2 / GRID) - 1, Math.floor(D / 2 / GRID) - 1];
  const wide = nx * 2 + 1;
  const cells = wide * (nz * 2 + 1);
  const cell = (x: number, z: number) => Math.round(z / GRID + nz) * wide + Math.round(x / GRID + nx);
  const FREE = 0, TAKEN = 1, CLOSED = 2;
  const state = new Uint8Array(cells);
  /** Which pad's wire is here, plus one. Wires from one pad are the same connection, so they may share metal. */
  const owner = new Uint8Array(cells);
  const pins = pieces.map((p) => PIECES[p.kind].pins.map(([x, z]) => ({ x: p.x + x, z: p.z + z, used: 0 })));
  pins.flat().forEach((q) => (state[cell(q.x, q.z)] = CLOSED));
  for (const p of pieces) if (p.kind === 'c') for (let x = -100; x <= 100; x += GRID) for (let z = -140; z <= 140; z += GRID) state[cell(p.x + x, p.z + z)] = CLOSED;
  const padCells = pads.map(({ x, z }) => {
    const out: number[] = [];
    for (let a = -40; a <= 40; a += GRID) for (let b = -40; b <= 40; b += GRID) if (Math.abs(x + a) <= nx * GRID && Math.abs(z + b) <= nz * GRID) out.push(cell(x + a, z + b));
    out.forEach((c) => (state[c] = CLOSED));
    return out;
  });

  type Pin = { x: number; z: number; used: number };
  /** The free contact in a group nearest to a point. */
  const pick = (group: number, x: number, z: number): Pin =>
    pieces.flatMap((p, i) => (p.group === group ? pins[i] : [])).sort((a, b) => a.used - b.used || Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  const wires: Wire[] = [];
  const lay = (a: { x: number; z: number }, b: { x: number; z: number }, group: number, pad?: number) => {
    const [from, to] = [cell(a.x, a.z), cell(b.x, b.z)];
    const open = new Set(pad === undefined ? [] : padCells[pad]);
    const mine = (c: number) => pad !== undefined && owner[c] === pad + 1;
    const cost = new Float64Array(cells).fill(Infinity);
    const queue: number[][] = [[to]];
    cost[to] = 0;
    const steps = [1, -1, wide, -wide];
    const near = (c: number, s: number) => {
      const n = c + s;
      return n < 0 || n >= cells || (Math.abs(s) === 1 && Math.floor(n / wide) !== Math.floor(c / wide)) ? -1 : n;
    };
    for (let k = 0; k < queue.length; k++)
      for (const c of queue[k] ?? []) {
        if (cost[c] !== k) continue;
        for (const s of steps) {
          const n = near(c, s);
          if (n < 0 || (state[n] === CLOSED && n !== from && !open.has(n))) continue;
          const v = k + (state[n] === TAKEN && !mine(n) ? 14 : 1);
          if (v < cost[n]) (cost[n] = v), (queue[v] ??= []).push(n);
        }
      }
    if (!Number.isFinite(cost[from])) throw new Error(`${id}: no way to wire group ${group}`);
    const path = [from];
    let dir = 0;
    for (let c = from; c !== to; ) {
      const best = steps.map((s) => ({ s, n: near(c, s) })).filter(({ n }) => n >= 0 && cost[n] < cost[c]).sort((p, q) => cost[p.n] - cost[q.n] || (p.s === dir ? -1 : q.s === dir ? 1 : 0))[0];
      dir = best.s;
      path.push((c = best.n));
    }
    const under = path.map((c) => state[c] === TAKEN && !mine(c));
    const at = (c: number) => [((c % wide) - nx) * GRID, (Math.floor(c / wide) - nz) * GRID];
    const runs: Wire['runs'] = [];
    for (let i = 1, start = 0; i < path.length; i++) {
      const dive = under[i] || under[i - 1];
      const last = i === path.length - 1;
      if (!last && path[i + 1] - path[i] === path[i] - path[i - 1] && (under[i + 1] || under[i]) === dive) continue;
      const [[x0, z0], [x1, z1]] = [at(path[start]), at(path[i])];
      runs.push({ x0, z0, x1, z1, under: dive });
      start = i;
    }
    for (const c of path) {
      if (state[c] !== FREE) continue;
      state[c] = TAKEN;
      if (pad !== undefined) owner[c] = pad + 1;
    }
    wires.push({ group, pad, runs });
  };
  const join = (a: Pin, b: Pin, group: number) => {
    a.used++;
    b.used++;
    lay(a, b, group);
  };
  pieces.forEach((p, i) => {
    if (pieces[i + 1]?.group !== p.group) return;
    const best = pins[i].flatMap((a) => pins[i + 1].map((b) => ({ a, b, d: (a.used + b.used) * 1e4 + Math.hypot(a.x - b.x, a.z - b.z) }))).sort((q, r) => q.d - r.d)[0];
    join(best.a, best.b, p.group);
  });
  for (const [a, b] of links) {
    const middle = (g: number) => { const own = pieces.filter((p) => p.group === g); return own.reduce((s, p) => ({ x: s.x + p.x / own.length, z: s.z + p.z / own.length }), { x: 0, z: 0 }); };
    const q = pick(a, middle(b).x, middle(b).z);
    join(q, pick(b, q.x, q.z), a);
  }
  names.forEach(([, ...to], i) => to.forEach((g) => {
    const q = pick(g as number, pads[i].x, pads[i].z);
    q.used++;
    lay(pads[i], q, g as number, i);
  }));
  return { pieces, pads, wires };
}

// ---- how they behave ----
export interface Sim {
  controls: Control[];
  /** Advances time and returns how lit each group and pad is, 0 to 1. */
  step(dt: number, time: number): { groups: number[]; pads: number[] };
}
const range = (id: string, label: string, min: number, max: number, step: number, value: number, format: (v: number) => string): RangeControl => {
  const c: RangeControl = { id, kind: 'range', label, min, max, step, value, format, set: (v) => (c.value = v) };
  return c;
};
const toggle = (id: string, label: string, value: boolean): ToggleControl => {
  const c: ToggleControl = { id, kind: 'toggle', label, value, set: (v) => (c.value = v) };
  return c;
};

/** Seconds on and off for the usual blinking circuit, with `r2` and `c` outside the chip and a fixed 1,000 ohm resistor. */
export const blink = (r2: number, c: number) => [Math.LN2 * (1000 + r2) * c, Math.LN2 * r2 * c];

export function simulate(id: CircuitId): Sim {
  if (id === '555') {
    const r = range('r', 'Resistor', 30, 200, 1, 68, (v) => `${v} kΩ`);
    const c = range('c', 'Capacitor', 10, 47, 1, 10, (v) => `${v} µF`);
    let [v, on] = [0, true];
    r.readout = () => {
      const [up, down] = blink(r.value * 1e3, c.value * 1e-6);
      return `The light is ${on ? 'on' : 'off'}. The capacitor is ${Math.round(v * 100)}% full. One blink takes ${(up + down).toPrecision(2)} seconds, at real speed.`;
    };
    return {
      controls: [r, c],
      step(dt) {
        // Exact curves, switching at one and two thirds, however long the step.
        for (let left = dt, i = 0; left > 0 && i < 50; i++) {
          const tau = (r.value * 1e3 + (on ? 1000 : 0)) * c.value * 1e-6;
          const goal = on ? 1 : 0;
          const need = tau * Math.log((goal - v) / (goal - (on ? 2 / 3 : 1 / 3)));
          if (need > left) {
            v = goal + (v - goal) * Math.exp(-left / tau);
            break;
          }
          v = on ? 2 / 3 : 1 / 3;
          left -= Math.max(0, need);
          on = !on;
        }
        const near = (x: number) => Math.max(0, 1 - Math.abs(v - x) * 9);
        return { groups: [near(2 / 3), 0.35, near(1 / 3), on ? 0.9 : 0.25, on ? 1 : 0.1, on ? 0 : 1], pads: [0, v, on ? 1 : 0, 0.7, 0.45, v, on ? 0.5 : 0, 0.7] };
      },
    };
  }
  if (id === '741') {
    const x = range('in', 'Difference between the inputs', -100, 100, 1, 20, (v) => `${v} µV`);
    const auto = toggle('auto', 'Move it by itself', true);
    let out = 0;
    x.readout = () => `Output ${out.toFixed(1)} volts, ${Math.abs(out) > 12.9 ? 'as far as the supply lets it go' : 'about 200,000 times the input'}.`;
    const set = x.set;
    x.set = (v) => {
      set(v);
      auto.value = false;
    };
    return {
      controls: [x, auto],
      step(dt, time) {
        if (auto.value) x.value = Math.round(80 * Math.sin(time * 0.8));
        const goal = Math.max(-13, Math.min(13, x.value * 1e-6 * 200_000));
        out += (goal - out) * Math.min(1, dt * 6);
        const [i, o] = [x.value / 100, out / 13];
        return { groups: [0.3 + Math.abs(i) * 0.5, 0.35, 0.35, 0.3 + Math.abs(goal - out) / 13, 0.25 + Math.abs(o) * 0.7, 0.15 + Math.abs(o) * 0.8], pads: [0.1, 0.5 - i / 2, 0.5 + i / 2, 0.1, 0.1, 0.5 + o / 2, 0.7, 0] };
      },
    };
  }
  const a = toggle('a', 'Input 1A', true);
  const b = toggle('b', 'Input 1B', true);
  b.readout = () => `${a.value ? 'High' : 'Low'} and ${b.value ? 'high' : 'low'} in gives ${a.value && b.value ? 'low' : 'high'} out. The other three gates change by themselves.`;
  return {
    controls: [a, b],
    step(_, time) {
      const n = Math.floor(time * 0.7);
      const ins = [[a.value, b.value], ...[0, 1, 3].map((k) => [!!((n + k) & 1), !!((n + k) & 2)])];
      const outs = ins.map(([p, q]) => !(p && q));
      const L = (v: boolean) => (v ? 1 : 0.03);
      const [g1, g2, g3, g4] = ins.map(([p, q], i) => ({ a: L(p), b: L(q), y: L(outs[i]) }));
      return { groups: outs.map((y) => (y ? 0.75 : 0.25)), pads: [g1.a, g1.b, g1.y, g2.a, g2.b, g2.y, 0, g3.y, g3.a, g3.b, g4.y, g4.a, g4.b, 0.7] };
    },
  };
}

/** Share of electrons that cross a base `um` thick before meeting a hole, if they wander 10 µm on average first. */
export const across = (um: number) => 1 / Math.cosh(um / 10);
/** Output current for each unit of base current. Other losses are ignored. */
export const gain = (um: number) => across(um) / (1 - across(um));
