import { hash11, tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { Box, Part, StageDef, StageRuntime, ToggleControl, Vec3 } from '../../engine/types';
import { familiar } from '../familiar';
import { hit, INK, len, span } from '../flat/dims';

/** Where a cell stage hangs, and the smallest feature of its chip in nm. */
export interface CellSlot {
  id: string;
  parent: string;
  anchor: Vec3;
  f: number;
}

const BACK: [string, string] = ['#33407e', '#0b0e22'];
const LEAK = 'The charge leaks away within a fraction of a second, so the chip reads every row and writes it back many times a second, whether anyone needs it or not. That is what the moving stripe shows.';

/**
 * Charge that drains away until its row is read and written back. `x` is where the cell sits along the
 * direction the refresh travels, from 0 to 1. Returns brightness nodes and the switch that stops it.
 */
function refresher() {
  const sweep = t.uniform(0);
  const gone = t.uniform(0);
  const on = t.uniform(1);
  /** 1 or 0 for each instance, about half of each. */
  const bit = t.vertexStage(t.step(0.45, hash11(t.float(t.instanceIndex).add(3.1))));
  const age = (x: unknown) => t.fract(sweep.sub(x));
  const charge = (x: unknown) => bit.mul(t.exp(age(x).mul(-1.7))).mul(t.oneMinus(gone));
  const row = (x: unknown) => t.exp(age(x).mul(-26)).mul(on);
  let lost = 0;
  const control: ToggleControl = {
    id: 'refresh', kind: 'toggle', label: 'Keep refreshing', value: true,
    set: (v) => (control.value = v),
    readout: () => (control.value ? (lost > 0.4 ? 'Switched back on, but the old bits are gone. New ones are being written.' : 'Each row is topped up in turn. On modern chips every row gets its turn within about 64 milliseconds.') : lost > 0.8 ? 'The charge has drained away, and so has everything the memory held.' : 'No refresh. The charge is leaking away.'),
  };
  const update = (dt: number) => {
    on.value += ((control.value ? 1 : 0) - on.value) * Math.min(1, dt * 6);
    if (control.value) sweep.value = (sweep.value + dt * 0.16) % 1;
    lost = Math.min(1, Math.max(0, lost + (control.value ? -dt * 0.8 : dt * 0.3)));
    gone.value = lost;
  };
  return { charge, row, control, update };
}

/* ---------------- One transistor and a tall capacitor: from about 1987 ---------------- */

function tall(f: number) {
  const buried = f <= 60;
  const F = f * (buried ? 1.04 : 1);
  /** Distance between capacitors along the bit line. */
  const cell = buried ? 3 * F : 4 * F;
  const pairs = buried ? 8 : 4;
  const rows = buried ? 20 : 10;
  const [X, Z] = [pairs * cell * 2, rows * 2 * F];
  const capH = buried ? 1500 : f >= 500 ? 600 : 1000;
  const foot = 5.2 * F;
  const size = Math.max(X * 1.35, (capH + 14 * F) * 1.32);
  return { buried, F, cell, pairs, rows, X, Z, capH, foot, size, area: (cell * 2 * F) / 1e6 };
}

export function makeTallDram(slot: CellSlot): StageDef {
  const { f } = slot;
  const { buried, F, cell, pairs, rows, X, Z, capH, foot, size, area } = tall(f);
  /** Centre of each strip of silicon, which two cells share. */
  const strips: { x: number; z: number }[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = -1; i <= pairs; i++) {
      const x = (i + 0.5) * cell * 2 - X / 2 + (buried ? ((j % 3) - 1) * 2 * F : j % 2 ? cell : 0);
      if (x > -X / 2 + cell * 0.6 && x < X / 2 - cell * 0.6) strips.push({ x, z: (j + 0.5) * 2 * F - Z / 2 });
    }
  const off = buried ? 1.5 * F : 2 * F;
  const at = strips.flatMap(({ x, z }) => [-1, 1].map((s) => ({ x: x + s * off, z, s, open: x + s * off > X * 0.04 && z > Z * 0.06 })));
  const standing = at.filter((c) => !c.open);
  /** A pair near the middle of the cut, for the labels. */
  const near = strips.filter((s) => s.x > X * 0.1 && s.z > Z * 0.12).sort((a, b) => Math.hypot(a.x - X * 0.25, a.z - Z * 0.3) - Math.hypot(b.x - X * 0.25, b.z - Z * 0.3))[0];
  const gate = buried ? [-7 * F, -2.6 * F] : [0.12 * F, 1.1 * F];
  const deep = buried ? 11 * F : 2.4 * F;
  const wl = buried ? F * 0.95 : F * 0.9;
  const line = { y0: 2.2 * F, y1: 3.4 * F, w: 0.6 * F };
  const lone = standing.filter((c) => c.x > 0).sort((a, b) => b.z - a.z)[0] ?? standing[0];
  const thing = familiar(size * 1e-9, 1e-9, [X * 0.5 + size * 0.1, -deep, Z * 0.2]);
  const wide = buried ? 1.9 * F : 3.1 * F;
  const parts: Part[] = [
    { id: 'cap', name: 'Capacitor', boxes: [[lone.x, foot + capH / 2, lone.z, wide, capH, buried ? wide : 1.3 * F]], note: `Holds the bit as a little electric charge: full is 1, empty is 0. ${buried ? `It is about ${Math.round(capH / (1.9 * F))} times as tall as it is wide, because a cell this small has nowhere to grow but up.` : 'It stands above the transistor, because on the surface there was no longer room for one large enough.'}` },
    { id: 'access', name: 'Transistor', boxes: [[near.x + off * 0.75, buried ? -4.5 * F : 0.6 * F, near.z, F * 1.6, buried ? 5.4 * F : 1.4 * F, F * 1.2]], note: buried ? 'The gate is sunk into a groove in the silicon and current runs down one side and up the other. The longer path leaks less, so the charge lasts longer.' : 'A flat transistor that connects the capacitor to its bit line when the row is chosen.' },
    { id: 'wl', name: 'Word line', boxes: [[near.x - F, (gate[0] + gate[1]) / 2, Z * 0.3, wl, gate[1] - gate[0], Z * 0.4]], note: 'Runs under the whole row and forms the gate of every transistor along it. Raising it empties the entire row onto the bit lines at once.' },
    { id: 'bl', name: 'Bit line', boxes: [[X * 0.25, (line.y0 + line.y1) / 2, near.z + F, X * 0.5, line.y1 - line.y0, line.w]], note: 'Carries the charge to a sense amplifier at the end. The line holds far more charge than the cell does, so the change is small, and reading it empties the cell. The amplifier writes the bit straight back.' },
    { id: 'silicon', name: 'Silicon', boxes: [[near.x, -deep * 0.25, near.z, cell * 1.5, deep * 0.5, F]], note: 'One strip serves two cells, which share the contact to the bit line in the middle.' },
    ...(buried ? [{ id: 'brace', name: 'Braces', boxes: [[-X * 0.25, foot + capH * 0.62, Z * 0.5 - F, X * 0.4, capH * 0.03, F * 2] as Box], note: 'Thin sheets of glass-like nitride that keep the capacitors from leaning on each other.' }] : []),
    thing.part,
  ];
  return {
    id: slot.id, parent: slot.parent, anchor: slot.anchor,
    title: 'One bit, one transistor, one capacitor', short: 'DRAM cells',
    unit: 1e-9, size, model: `dram:${f}`,
    focus: [0, (foot + capH) * 0.42, 0], yaw: 0.78, pitch: buried ? 0.42 : 0.62, backdrop: BACK,
    story: `Each cell of main memory is a single switch and a store of charge. ${LEAK} The near corner has been cut away to show what the capacitors stand on. The outer shell they all share is left out. The layout is typical for this size, simplified, and not traced from this chip.`,
    facts: [['One cell', `about ${+area.toPrecision(2)} µm²`], ['Capacitor', `about ${len(capH)} tall`]],
    parts,
    build(kit): StageRuntime {
      const { charge, row, control, update } = refresher();
      const along = (p: unknown) => (p as { div: (n: number) => { add: (n: number) => unknown } }).div(X).add(0.5);
      const px = t.positionLocal.x;
      kit.boxes([span(-X / 2, X / 2, -deep * 1.25, -deep, -Z / 2, Z / 2)], { color: INK.body, metal: 0.3, rough: 0.5 });
      kit.boxes([span(-X / 2, X / 2, -deep, -0.02 * F, -Z / 2, Z / 2)], { color: INK.glass, opacity: 0.28, edge: 0.3 });
      const half = buried ? 2.35 * F : 2.7 * F;
      kit.boxes(strips.map(({ x, z }) => span(Math.max(-X / 2, x - half), Math.min(X / 2, x + half), -deep, 0, z - F * 0.48, z + F * 0.48)), { color: INK.n, metal: 0.25, rough: 0.45, edge: 0.3 });
      const words: BoxItem[] = [];
      for (let x = -X / 2 + F; x < X / 2; x += 2 * F) words.push(span(x - wl / 2, x + wl / 2, gate[0], gate[1], -Z / 2, Z / 2 + (buried ? 0.02 * F : 0)));
      kit.boxes(words, { color: buried ? '#b9c2d2' : INK.gate, metal: 0.8, rough: 0.35, glow: t.color('#5ec8ff').mul(row(along(px))).mul(1.6) });
      const joints: BoxItem[] = [];
      for (const { x, z } of strips) joints.push(span(x - 0.35 * F, x + 0.35 * F, 0, line.y0, z - 0.35 * F, z + 1.1 * F));
      for (const { x, z, s } of at) {
        const cx = x + (buried ? s * 0.35 * F : 0);
        joints.push(span(cx - 0.36 * F, cx + 0.36 * F, 0, foot - 0.7 * F, z - 0.36 * F, z + 0.3 * F), span(x - 0.75 * F, x + 0.75 * F, foot - 0.7 * F, foot, z - 0.62 * F, z + 0.62 * F));
      }
      kit.boxes(joints, { color: INK.tungsten, metal: 0.85, rough: 0.35, edge: 0.2 });
      const bitLines = Array.from({ length: rows }, (_, j) => (j + 1) * 2 * F - Z / 2).map((z) => span(-X / 2, X / 2, line.y0, line.y1, z - line.w / 2, Math.min(Z / 2, z + line.w / 2)));
      const busy = t.vertexStage(t.step(0.5, hash11(t.float(t.instanceIndex).add(t.floor(kit.time.mul(3))))));
      kit.boxes(bitLines, { color: '#dba75c', metal: 0.9, rough: 0.3, glow: t.color('#ffc65a').mul(busy).mul(0.4) });

      const lit = t.color('#ffb63d').mul(charge(along(px))).mul(0.85);
      if (buried) {
        kit.rods(standing.map(({ x, z }) => ({ a: [x, foot, z], b: [x, foot + capH, z], r: 0.95 * F })), { color: '#8f9bb8', metal: 0.55, rough: 0.38, glow: lit });
        for (const y of [0.34, 0.64, 0.97]) {
          const [a, b] = [foot + capH * y, foot + capH * (y + 0.018)];
          kit.boxes([span(-X / 2, X / 2, a, b, -Z / 2, Z * 0.06), span(-X / 2, X * 0.04, a, b, Z * 0.06, Z / 2)], { color: '#6fd0b8', opacity: 0.55, edge: 0.3 });
        }
      } else kit.boxes(standing.map(({ x, z }) => span(x - 1.55 * F, x + 1.55 * F, foot, foot + capH, z - 0.65 * F, z + 0.65 * F)), { color: '#8f9bb8', metal: 0.55, rough: 0.38, glow: lit });
      thing.draw(kit);
      return { controls: [control], update };
    },
  };
}

/* ---------------- One transistor and a flat capacitor: the 1970s and early 1980s ---------------- */

export function makeFlatDram(slot: CellSlot): StageDef {
  const F = slot.f;
  const [cell, pitch, pairs, rows] = [5.6 * F, 2.5 * F, 3, 6];
  const [X, Z] = [pairs * cell * 2, rows * pitch];
  const h = 0.5 * F;
  const size = X * 1.42;
  const xs = Array.from({ length: pairs }, (_, i) => (i + 0.5) * cell * 2 - X / 2);
  const zs = Array.from({ length: rows }, (_, j) => (j + 0.5) * pitch - Z / 2);
  const thing = familiar(size * 1e-9, 1e-9, [X * 0.3, -h, Z * 0.5 + size * 0.09]);
  const metal = [2.6 * h, 3.4 * h];
  const mid = xs[1];
  const parts: Part[] = [
    { id: 'cap', name: 'Capacitor', boxes: [span(mid + 2.2 * F, mid + 5.6 * F, 0, h * 0.9, zs[4] - F * 0.8, zs[4] + F * 0.8)].map(hit), note: 'A sheet of silicon lies over the surface with thin glass between them. Charge collects underneath: full is 1, empty is 0.' },
    { id: 'access', name: 'Transistor', boxes: [span(mid + 0.7 * F, mid + 1.9 * F, 0, h * 1.6, zs[4] - F * 0.8, zs[4] + F * 0.8)].map(hit), note: 'Connects the capacitor to its bit line when the row is chosen.' },
    { id: 'wl', name: 'Word line', boxes: [span(mid - 1.9 * F, mid - 0.7 * F, h * 0.2, h * 1.6, -Z / 2, Z / 2)].map(hit), note: 'The gate of every transistor along the row. Raising it empties the entire row onto the bit lines at once.' },
    { id: 'bl', name: 'Bit line', boxes: [span(-X / 2, X / 2, metal[0], metal[1], zs[5] - F * 0.45, zs[5] + F * 0.45)].map(hit), note: 'Carries the charge to a sense amplifier at the end. Reading empties the cell, so the amplifier writes the bit straight back.' },
    { id: 'plate', name: 'Upper plate', label: false, boxes: [span(xs[0] + 2.2 * F, xs[1] - 2.2 * F, h * 0.2, h * 0.9, -Z / 2, Z / 2)].map(hit), note: 'One sheet serves as the other side of many capacitors.' },
    thing.part,
  ];
  const stretch = h / 500;
  return {
    id: slot.id, parent: slot.parent, anchor: slot.anchor,
    title: 'One bit, one transistor, one capacitor', short: 'DRAM cells',
    unit: 1e-9, size, model: `dram-flat:${F}`, focus: [0, h, 0], yaw: 0.72, pitch: 0.72, backdrop: BACK,
    story: `Main memory became cheap when a bit was cut down to a single switch and a store of charge. ${LEAK} In these early cells the capacitor lies flat beside the transistor and takes most of the room.${stretch > 1.3 ? ` Heights are stretched about ${+stretch.toPrecision(1)} times.` : ''} The layout is typical for this size, simplified, and not traced from this chip.`,
    facts: [['One cell', `about ${Math.round((cell * pitch) / 1e6)} µm²`], ['Transistors for each bit', '1']],
    parts,
    build(kit): StageRuntime {
      const { charge, row, control, update } = refresher();
      const at = t.positionLocal.x.div(X).add(0.5);
      kit.boxes([span(-X / 2, X / 2, -h * 1.6, -h * 0.02, -Z / 2, Z / 2)], { color: INK.glass, rough: 0.35, edge: 0.15 });
      kit.boxes(xs.flatMap((x) => zs.map((z) => span(x - 2.3 * F, x + 2.3 * F, -h * 0.05, h * 0.1, z - 0.6 * F, z + 0.6 * F))), { color: INK.n, metal: 0.25, rough: 0.45 });
      const stores = xs.flatMap((x) => zs.flatMap((z) => [-1, 1].map((s) => ({ x: x + s * 3.8 * F, z }))));
      kit.boxes(stores.map(({ x, z }) => span(x - 1.5 * F, x + 1.5 * F, -h * 0.05, h * 0.14, z - 0.95 * F, z + 0.95 * F)), { color: '#7a8fb0', metal: 0.3, rough: 0.45, glow: t.color('#ffb63d').mul(charge(at)).mul(1.3) });
      const plates: BoxItem[] = [span(-X / 2, xs[0] - 2.2 * F, h * 0.2, h * 0.9, -Z / 2, Z / 2), span(xs[pairs - 1] + 2.2 * F, X / 2, h * 0.2, h * 0.9, -Z / 2, Z / 2)];
      for (let i = 1; i < pairs; i++) plates.push(span(xs[i - 1] + 2.2 * F, xs[i] - 2.2 * F, h * 0.2, h * 0.9, -Z / 2, Z / 2));
      kit.boxes(plates, { color: '#d08a72', opacity: 0.42 });
      kit.boxes(xs.flatMap((x) => [-1, 1].map((s) => span(x + s * 1.3 * F - F / 2, x + s * 1.3 * F + F / 2, h * 0.2, h * 1.5, -Z / 2, Z / 2))), { color: INK.gate, metal: 0.3, rough: 0.45, glow: t.color('#5ec8ff').mul(row(at)).mul(1.5) });
      kit.boxes(xs.flatMap((x) => zs.map((z) => span(x - 0.4 * F, x + 0.4 * F, h * 0.1, metal[0], z - 0.4 * F, z + 0.4 * F))), { color: INK.aluminium, metal: 0.9, rough: 0.35 });
      kit.boxes(zs.map((z) => span(-X / 2, X / 2, metal[0], metal[1], z - 0.45 * F, z + 0.45 * F)), { color: INK.aluminium, metal: 0.92, rough: 0.3, opacity: 0.75 });
      thing.draw(kit);
      return { controls: [control], update };
    },
  };
}

/* ---------------- Three transistors: 1970 to 1972 ---------------- */

export function makeThreeDram(slot: CellSlot): StageDef {
  const F = slot.f;
  const [W, D, n] = [7.5 * F, 5 * F, 3];
  const [X, Z] = [W * n, D * n];
  const h = 0.45 * F;
  const size = X * 1.42;
  const cells = Array.from({ length: n * n }, (_, i): [number, number] => [((i % n) - (n - 1) / 2) * W, (Math.floor(i / n) - (n - 1) / 2) * D]);
  /** A box in every cell, given in multiples of F. */
  const each = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c?: string) => cells.map(([x, z]) => span(x + x0 * F, x + x1 * F, y0 * h, y1 * h, z + z0 * F, z + z1 * F, c));
  const one = (...a: [number, number, number, number, number, number]): Box => hit(each(...a)[4]);
  const thing = familiar(size * 1e-9, 1e-9, [X * 0.3, 0, Z * 0.5 + size * 0.09]);
  const parts: Part[] = [
    { id: 'store', name: 'Storage gate', boxes: [one(-1.5, -0.5, 0.1, 1.3, -1.6, 1.7)], note: 'The bit is the charge sitting on this gate. There is no separate capacitor: the gate itself is enough.' },
    { id: 'write', name: 'Write transistor', boxes: [one(0.4, 1.5, 0.1, 1.3, -1.7, -0.3)], note: 'Opens to let charge onto the storage gate, then closes to trap it there.' },
    { id: 'read', name: 'Read transistor', boxes: [one(0.4, 1.5, 0.1, 1.3, 0.3, 1.7)], note: 'Connects the cell to the read line. If the storage gate is charged, current flows through both to ground.' },
    { id: 'lines', name: 'Select lines', boxes: [one(0.1, 0.9, 2.4, 3.2, -2.5, 2.5), one(1.2, 2, 2.4, 3.2, -2.5, 2.5)], note: 'One chooses a row to write, the other a row to read.' },
    { id: 'data', name: 'Data lines', boxes: [one(-3.75, 3.75, -0.1, 0.12, -2.45, -1.95), one(-3.75, 3.75, -0.1, 0.12, 1.95, 2.45)], note: 'Strips of doped silicon that carry bits in along one side of the cell and out along the other.' },
    thing.part,
  ];
  return {
    id: slot.id, parent: slot.parent, anchor: slot.anchor,
    title: 'Three transistors for one bit', short: 'DRAM cells',
    unit: 1e-9, size, model: `dram-three:${F}`, focus: [0, h, 0], yaw: 0.72, pitch: 0.78, backdrop: BACK,
    story: `The first memory chips to replace magnetic cores stored each bit as charge on the gate of a transistor, with two more transistors to write it and read it. ${LEAK} Heights are stretched about ${Math.round(h / 500)} times. The layout is an illustration of the circuit, not traced from this chip.`,
    facts: [['One cell', `about ${Math.round((W * D) / 1e6).toLocaleString('en-US')} µm²`], ['Transistors for each bit', '3']],
    parts,
    build(kit): StageRuntime {
      const { charge, row, control, update } = refresher();
      const at = t.positionLocal.x.div(X).add(0.5);
      kit.boxes([span(-X / 2, X / 2, -h * 1.8, -h * 0.03, -Z / 2, Z / 2)], { color: INK.glass, rough: 0.35, edge: 0.15 });
      kit.boxes([
        ...each(-3.75, 3.75, -0.1, 0.12, -2.4, -2), ...each(-3.75, 3.75, -0.1, 0.12, 2, 2.4),
        ...each(-1.6, 2.9, -0.1, 0.1, -1.4, -0.6), ...each(2.3, 2.9, -0.1, 0.11, -2, -1.4),
        ...each(-3.4, 2.9, -0.1, 0.1, 0.6, 1.4), ...each(2.3, 2.9, -0.1, 0.11, 1.4, 2),
      ], { color: INK.p, metal: 0.3, rough: 0.45 });
      kit.boxes(each(-1.5, -0.5, 0.12, 1.2, -1.5, 1.7), { color: INK.gate, metal: 0.3, rough: 0.45, glow: t.color('#ffb63d').mul(charge(at)).mul(1.4) });
      kit.boxes([...each(0.4, 1.4, 0.12, 1.2, -1.7, -0.3), ...each(0.4, 1.4, 0.12, 1.2, 0.3, 1.7), ...each(1.4, 1.95, 0.12, 1.2, 0.7, 1.3)], { color: INK.gate, metal: 0.3, rough: 0.45, glow: t.color('#5ec8ff').mul(row(at)).mul(1.2) });
      kit.boxes([...each(0.3, 0.8, 1.2, 2.4, -1.25, -0.75), ...each(1.4, 1.9, 1.2, 2.4, 0.75, 1.25), ...each(-3.3, -2.8, 0.1, 2.4, 0.75, 1.25)], { color: INK.aluminium, metal: 0.9, rough: 0.35 });
      const metal = { color: INK.aluminium, metal: 0.92, rough: 0.3, opacity: 0.85 };
      kit.boxes([...each(0.15, 0.95, 2.4, 3.2, -2.5, 2.5), ...each(1.25, 2.05, 2.4, 3.2, -2.5, 2.5)], { ...metal, glow: t.color('#5ec8ff').mul(row(at)).mul(1.1) });
      kit.boxes(each(-3.5, -2.6, 2.4, 3.2, -2.5, 2.5, '#8aa8d8'), metal);
      thing.draw(kit);
      return { controls: [control], update };
    },
  };
}
