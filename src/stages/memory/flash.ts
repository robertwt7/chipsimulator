import { hash11, tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { Box, Part, StageDef, StageRuntime, ToggleControl } from '../../engine/types';
import { familiar } from '../familiar';
import { hit, INK, span } from '../flat/dims';
import type { CellSlot } from './dram';

export type Trap = 'eprom' | 'nor' | 'nand' | 'rom';
const BACK: [string, string] = ['#1f5560', '#06161b'];

const TEXT: Record<Trap, { title: string; story: string; short: string }> = {
  eprom: { title: 'Electrons trapped in glass', short: 'EPROM cells', story: 'Each transistor has a second gate that touches nothing. Push electrons onto it and they stay for years, holding the transistor off. Ultraviolet light through a window in the package gives them the energy to escape, which wipes the whole chip at once.' },
  nor: { title: 'Electrons trapped in glass', short: 'Flash cells', story: 'Each transistor has a second gate that touches nothing. Push electrons onto it and they stay for years, holding the transistor off. A strong voltage pulls them out again. Every pair of cells has its own contact to the bit line, so any byte can be read directly.' },
  nand: { title: 'Electrons trapped in glass', short: 'Flash cells', story: 'Each transistor has a second gate that touches nothing. Push electrons onto it and they stay for years without power, holding the transistor off. The cells are joined end to end in strings that share one contact, which packs them as tightly as a flat layout can be. The price is that they are read a page at a time.' },
  rom: { title: 'Bits built into the wiring', short: 'ROM cells', story: 'Every crossing has a transistor, but only some are connected to the bit line. A connection reads as one value and a gap as the other. The pattern is the program, fixed for good.' },
};

/** Flat memory cells that keep their bits without power. x runs along the bit line, z along the word line. */
export function makeTrapCells(slot: CellSlot, kind: Trap): StageDef {
  const F = slot.f;
  const nand = kind === 'nand';
  const rom = kind === 'rom';
  const pitch = nand ? 2 * F : 3 * F;
  const rows = nand ? 9 : 6;
  const Z = rows * pitch;
  const X = nand ? 33 * F : 25.6 * F;
  const pairs = nand ? [0] : [-1.5, -0.5, 0.5, 1.5].map((i) => i * 6.4 * F);
  const gates = nand ? [-1, 1].flatMap((s) => [0, 1, 2, 3, 4, 5].map((k) => s * (5.4 + 2 * k) * F)) : pairs.flatMap((x) => [x - 1.6 * F, x + 1.6 * F]);
  const picks = nand ? [-2.9 * F, 2.9 * F] : [];
  const zs = Array.from({ length: rows }, (_, j) => (j + 0.5) * pitch - Z / 2);
  const w = F * (nand ? 0.5 : 0.62);
  const ox = 0.14 * F;
  const fg = rom ? 0 : (nand ? 1.3 : 0.5) * F;
  const cg = (nand ? 1.4 : 0.6) * F;
  const top = ox + fg + (rom ? 0 : ox) + cg;
  const line = [top + 0.7 * F, top + (nand ? 1.5 : 1.2) * F];
  const size = X * 1.4;
  /** The cell on show, by the near corner. */
  const [gx, gz] = [gates[nand ? 7 : 5], zs[rows - 1]];
  const thing = familiar(size * 1e-9, 1e-9, [-X * 0.25, -F, Z * 0.5 + size * 0.1]);
  const cellArea = nand ? 4 : 9.6;
  const text = TEXT[kind];
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box => hit(span(x0, x1, y0, y1, z0, z1));
  const parts: Part[] = [
    ...(rom ? [
      { id: 'made', name: 'Contact', boxes: [box(gx - 2.1 * F, gx - 1.1 * F, 0, line[0], gz - w, gz + w)], note: 'Where there is a contact, choosing the row pulls the bit line down. Where it was left out, nothing happens.' },
    ] : [
      { id: 'fg', name: 'Floating gate', toggles: 'full', boxes: [box(gx - F / 2, gx + F / 2, ox, ox + fg, gz - F * 0.75, gz + F * 0.75)], note: 'An island of silicon with glass on every side. Electrons put here have nowhere to go. Click to add or remove them.' },
      { id: 'tunnel', name: 'Thin glass', boxes: [box(gx - F / 2, gx + F / 2, 0, ox, gz - F * 0.75, gz + F * 0.75)], note: `Only about 10 nm thick, and drawn thicker here. ${kind === 'nand' ? 'A high voltage lets electrons tunnel straight through it.' : 'Fast electrons have enough energy to jump it when the cell is written.'} Each write wears it a little, which is why this kind of memory does not last forever.` },
    ] as Part[]),
    { id: 'wl', name: 'Word line', boxes: [box(gates[1] - F / 2, gates[1] + F / 2, top - cg, top, -Z / 2, Z / 2)], note: rom ? 'Chooses a row by switching on every transistor along it.' : 'The control gate of every cell along the row. A cell with trapped electrons needs a higher voltage here before it will switch on.' },
    { id: 'bl', name: 'Bit line', boxes: [box(-X / 2, X / 2, line[0], line[1], gz - F * 0.4, gz + F * 0.4)], note: 'Carries the answer to the edge of the array: current, or no current.' },
    ...(nand ? [{ id: 'pick', name: 'Select gate', boxes: [box(picks[1] - F, picks[1] + F, 0, top, -Z / 2, Z / 2)], note: 'An ordinary transistor at the end of the string that connects it to the bit line. A real string has dozens of cells, more than are drawn.' }] : []),
    thing.part,
  ];
  return {
    id: slot.id, parent: slot.parent, anchor: slot.anchor,
    title: text.title, short: text.short, unit: 1e-9, size, model: `${kind}:${F}`,
    focus: [0, top * 0.5, 0], yaw: 0.68, pitch: 0.66, backdrop: BACK,
    story: `${text.story} The layout is typical of its kind, with heights chosen for clarity, and not traced from this chip.`,
    facts: [['One cell', `about ${+((cellArea * F * F) / 1e6).toPrecision(2)} µm²`], ['Transistors for each cell', '1'], ...(rom ? [] : [['Keeps its bits', 'for years without power'] as [string, string]])],
    parts,
    build(kit): StageRuntime {
      const index = t.float(t.instanceIndex);
      const sweep = t.uniform(0);
      const here = t.uniform(1);
      const flash = t.uniform(0);
      kit.boxes([span(-X / 2, X / 2, -1.7 * F, -0.02 * F, -Z / 2, Z / 2)], { color: INK.glass, rough: 0.35, edge: 0.15 });
      kit.boxes(zs.map((z) => span(-X / 2, X / 2, -0.7 * F, 0, z - w, z + w)), { color: INK.n, metal: 0.25, rough: 0.45, edge: 0.3 });

      if (!rom) {
        const islands = gates.flatMap((x) => zs.map((z): [number, number] => [x, z])).filter(([x, z]) => x !== gx || z !== gz);
        const bit = t.vertexStage(t.step(0.5, hash11(index.add(7.7))));
        kit.boxes(islands.map(([x, z]) => span(x - F / 2, x + F / 2, ox, ox + fg, z - F * 0.75, z + F * 0.75)), { color: '#5b7f9c', metal: 0.3, rough: 0.4, glow: t.color('#46d8ff').mul(kind === 'eprom' ? bit.mul(t.oneMinus(flash)) : bit).mul(0.55) });
        kit.boxes([span(gx - F / 2, gx + F / 2, ox, ox + fg, gz - F * 0.75, gz + F * 0.75)], { color: '#6fc4ea', opacity: 0.35, glow: t.color('#46d8ff').mul(here).mul(0.3) });
      }
      const words: BoxItem[] = gates.map((x) => span(x - F / 2, x + F / 2, top - cg, top, -Z / 2, x === gx && !rom ? gz - F * 0.1 : Z / 2));
      const near = t.exp(t.abs(t.positionLocal.x.sub(sweep)).div(F).mul(-1.6));
      kit.boxes(words, { color: rom ? INK.gate : '#d07a5a', metal: 0.3, rough: 0.42, glow: t.color('#ffcf6a').mul(near).mul(rom ? 1 : 0.7) });
      if (picks.length) kit.boxes(picks.map((x) => span(x - F, x + F, ox, top, -Z / 2, Z / 2)), { color: '#9a86c8', metal: 0.3, rough: 0.45 });

      const plugs: BoxItem[] = [];
      for (const x of pairs) for (const z of zs) if (!rom || z === gz || kit.rand() > 0.42) plugs.push(span(x - 0.42 * F, x + 0.42 * F, 0, line[0], z - w * 0.8, z + w * 0.8));
      kit.boxes(plugs, { color: INK.tungsten, metal: 0.85, rough: 0.35 });
      kit.boxes(zs.map((z) => span(-X / 2, X / 2, line[0], line[1], z - F * 0.4, z + F * 0.4)), { color: F > 200 ? INK.aluminium : INK.copper, metal: 0.92, rough: 0.3, opacity: 0.6 });
      thing.draw(kit);

      let clock = 0;
      if (rom) return {
        update(dt) {
          clock = (clock + dt * 0.12) % 1;
          sweep.value = gates[Math.floor(clock * gates.length)];
        },
      };

      const spots = Array.from({ length: 26 }, () => ({ p: [gx + (kit.rand() - 0.5) * F * 0.8, 0, gz + (kit.rand() - 0.5) * F * 1.2] as [number, number, number], r: F * 0.055, c: '#c8f6ff' }));
      const cloud = kit.group(() => {
        kit.balls(spots.map((s) => ({ ...s, p: [s.p[0], (kit.rand() - 0.5) * fg * 0.75, s.p[2]] })), { detail: 1, glow: t.color('#7ee8ff').mul(1.4), jitter: F * 0.03 });
      });
      const flow = kit.carriers([[gx, -0.12 * F, gz, F * 4, 0.16 * F, w * 1.6]], 40, { size: F * 0.13, color: '#7ee8ff' });
      const wiped = kind === 'eprom' ? 'Ultraviolet light has freed the electrons.' : 'The electrons have been pulled out.';
      const full: ToggleControl = {
        id: 'full', kind: 'toggle', label: 'Electrons trapped', value: true,
        set: (v) => {
          full.value = v;
          if (!v) flash.value = 1;
        },
        readout: () => (full.value ? 'The trapped electrons hold the channel shut. No current: this reads as 0.' : `${wiped} Current flows when the row is chosen: this reads as 1.`),
      };
      const auto: ToggleControl = { id: 'auto', kind: 'toggle', label: 'Write and erase by itself', value: true, set: (v) => (auto.value = v) };
      let level = 1;
      sweep.value = gx;
      return {
        controls: [full, auto],
        update(dt) {
          if (auto.value && (clock += dt) > 4) {
            clock = 0;
            full.set(!full.value);
          }
          const e = Math.min(1, dt * 3.5);
          level += ((full.value ? 1 : 0) - level) * e;
          here.value = level;
          flash.value *= Math.exp(-0.9 * dt);
          cloud.position.y = (ox + fg / 2) * level - F * 0.42 * (1 - level);
          cloud.scale.y = 0.18 + 0.82 * level;
          cloud.visible = level > 0.02;
          flow.density.value = Math.max(0, 1 - level * 1.6);
          flow.phase.value += dt * 0.5;
        },
      };
    },
  };
}

/* ---------------- 3D NAND ---------------- */

const HOLE = 100;
const GAP = 145;
/** Layer spacing in nm. The two published figures are 48 at 232 layers and 56 at 176. */
const layerOf = (layers: number) => (layers >= 200 ? 48 : 56);
export const stackHeight = (layers: number) => layers * layerOf(layers);

/** The whole height of the stack, from the circuits below to the bit lines on top. */
export function makeStack(slot: CellSlot, layers: number, inside: string): { stage: StageDef; door: [number, number, number] } {
  const pitch = layerOf(layers);
  const H = stackHeight(layers);
  const [X, Z] = [H * 0.62, H * 0.42];
  const steps = Math.min(layers, 48);
  const run = H * 0.5;
  const size = H * 1.9;
  const x0 = -X / 2 - run * 0.4;
  const x1 = x0 + X;
  const slits = [-Z / 6, Z / 6];
  const door: [number, number, number] = [x0 + X * 0.5, H * 0.62, Z / 2];
  const thing = familiar(size * 1e-9, 1e-9, [x1 + run * 0.75, -H * 0.06, Z * 0.35 + size * 0.03]);
  const stage: StageDef = {
    id: slot.id, parent: slot.parent, anchor: slot.anchor,
    title: `A tower of ${layers} layers`, short: 'The stack',
    unit: 1e-9, size, model: `stack:${layers}`,
    focus: [run * 0.05, H * 0.52, 0], yaw: 0.6, pitch: 0.4, backdrop: BACK, mainChild: inside,
    story: `Flat flash memory ran out of room, so it was turned on its side and stacked. Sheets of metal and glass are laid down one after another, then holes are etched through all of them at once and lined with thin films. Wherever a hole passes through a metal sheet there is a memory cell. ${steps < layers ? `Each step in the staircase stands for about ${Math.round(layers / steps)} layers.` : ''} The layout is typical of its kind, and not traced from this chip.`,
    facts: [['Metal layers', `about ${layers}`], ['Height', `about ${+(H / 1000).toPrecision(2)} µm`], ['Each hole', `about ${HOLE} nm wide`]],
    parts: [
      { id: 'strings', name: 'Memory holes', enter: inside, boxes: [[door[0], H / 2, Z / 2, X * 0.9, H, HOLE * 2]], note: `Each hole is one string of cells standing on end, about ${Math.round(H / HOLE)} times as deep as it is wide. Go in to see how the cells are made.` },
      { id: 'stairs', name: 'Staircase', boxes: [[x1 + run * 0.5, H * 0.3, 0, run, H * 0.6, Z]], note: 'Every sheet of metal needs its own connection, so at the edge each one sticks out a little further than the one above, and a contact lands on each step.' },
      { id: 'slits', name: 'Slits', boxes: slits.map((z): Box => [x0 + X / 2, H * 1.004, z, X, H * 0.02, H * 0.014]), note: 'Cuts that divide the stack into blocks. Through them the first filling between the glass sheets is washed out and replaced with metal.' },
      { id: 'bits', name: 'Bit lines', boxes: [[x0 + X * 0.2, H * 1.04, 0, X * 0.38, H * 0.02, Z]], note: 'Fine wires across the top, each joined to one hole in every block. Only some are drawn.' },
      { id: 'base', name: layers >= 200 ? 'Circuits below' : 'Silicon', boxes: [[x0 + X / 2 + run / 2, -H * 0.04, 0, X + run, H * 0.08, Z]], note: layers >= 200 ? 'The control circuits sit underneath the memory instead of beside it, which saves area.' : 'The wafer. The holes end here, where the strings are joined to ground.' },
      thing.part,
    ],
    build(kit) {
      const y = t.positionLocal.y;
      const band = t.sin(y.mul((Math.PI * 2) / pitch)).mul(0.5).add(0.5);
      const seen = t.oneMinus(t.smoothstep(0.25, 0.8, t.fwidth(y.div(pitch))));
      const sheets = (b: unknown) => t.mix(b, t.color('#9fd6e6'), t.mix(t.float(0.35), band, seen));
      const metal = { color: '#a86a4a', metal: 0.6, rough: 0.4, shade: sheets };
      const edges = [-Z / 2, ...slits, Z / 2];
      const slit = H * 0.006;
      const blocks: BoxItem[] = [];
      for (let k = 0; k < 3; k++) blocks.push(span(x0, x1, 0, H, edges[k] + (k ? slit : 0), edges[k + 1] - (k < 2 ? slit : HOLE * 0.4)));
      kit.boxes(blocks, { ...metal, edge: 0.2 });
      const stairs: BoxItem[] = [];
      for (let i = 0; i < steps; i++) for (let k = 0; k < 3; k++) stairs.push(span(x1, x1 + (run * (steps - i)) / (steps + 1), (H * i) / steps, (H * (i + 1)) / steps, edges[k] + (k ? slit : 0), edges[k + 1] - (k < 2 ? slit : HOLE * 0.4)));
      kit.boxes(stairs, { ...metal, edge: 0.3 });
      kit.boxes([span(x0, x1 + run, -H * 0.08, 0, -Z / 2, Z / 2)], { color: layers >= 200 ? '#4d5a92' : INK.body, metal: 0.4, rough: 0.5 });
      // The front face is cut through a row of holes, so that they show from top to bottom.
      const n = Math.floor((X * 0.98) / GAP);
      const spots = Array.from({ length: n }, (_, i) => x0 + X / 2 + (i - (n - 1) / 2) * GAP);
      const read = t.fract(kit.time.mul(0.22));
      const pulse = t.exp(t.abs(y.div(H).sub(read)).mul(-26));
      kit.rods(spots.map((x) => ({ a: [x, 0, Z / 2 - HOLE * 0.4], b: [x, H * 1.003, Z / 2 - HOLE * 0.4], r: HOLE / 2 })), { color: '#4fb7a6', metal: 0.3, rough: 0.4, glow: t.color('#8ff0ff').mul(pulse).mul(0.9) });
      const tops: { a: [number, number, number]; b: [number, number, number]; r: number }[] = [];
      const step = Math.max(GAP * 0.87, Z / 34);
      for (let z = -Z / 2 + step, j = 0; z < Z / 2 - step; z += step, j++) {
        if (slits.some((s) => Math.abs(s - z) < step * 0.7)) continue;
        for (const x of spots) tops.push({ a: [x + (j % 2 ? GAP / 2 : 0), H * 0.998, z], b: [x + (j % 2 ? GAP / 2 : 0), H * 1.004, z], r: HOLE / 2 });
      }
      kit.rods(tops, { color: '#4fb7a6', metal: 0.3, rough: 0.4 });
      const wires: BoxItem[] = [];
      for (let x = x0 + GAP / 2; x < x0 + X * 0.4; x += GAP) wires.push(span(x - GAP * 0.2, x + GAP * 0.2, H * 1.03, H * 1.045, -Z / 2, Z / 2));
      kit.boxes(wires, { color: INK.copper, metal: 0.92, rough: 0.3 });
      const posts = [];
      for (let i = 0; i < steps; i += 2) {
        const x = x1 + (run * (steps - i - 0.5)) / (steps + 1);
        posts.push({ a: [x, (H * (i + 1)) / steps, edges[2] / 2 - Z / 6] as [number, number, number], b: [x, H * 1.03, edges[2] / 2 - Z / 6] as [number, number, number], r: (run / steps) * 0.32 });
      }
      kit.rods(posts, { color: INK.tungsten, metal: 0.85, rough: 0.35 });
      thing.draw(kit);
    },
  };
  return { stage, door };
}

/** A few layers of the stack, with one hole peeled open. */
export function makeStackCells(slot: CellSlot, layers: number): StageDef {
  const pitch = layerOf(layers);
  const n = 7;
  const H = n * pitch;
  const m = pitch * 0.55;
  const X = GAP * 4;
  const Z = GAP * 2.2;
  const size = 860;
  const y = (i: number) => (i - n / 2) * pitch;
  /** Films from the middle outwards: radius in nm. */
  const films = [
    { r: 16, c: '#a9cfe2' }, { r: 25, c: '#4fd0a6' }, { r: 31, c: '#dff0f7' }, { r: 38, c: '#f0b64a' }, { r: 46, c: '#b9dcea' }, { r: 50, c: '#c98a6a' },
  ];
  /** Where each film has been peeled down to. */
  const cut = (i: number) => H / 2 + 20 - i * (H * 0.155);
  const holes: [number, number][] = [];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) holes.push([(i - 1.5 + (j % 2 ? 0.5 : 0)) * GAP, -j * GAP * 0.87]);
  const shown = holes[2];
  const thing = familiar(size * 1e-9, 1e-9, [-X * 0.3, -H / 2, size * 0.2]);
  const ring = (i: number): Box => {
    const a = i ? cut(i + 1) : cut(1);
    return [shown[0], (cut(i) + a) / 2, shown[1], films[i].r * 2, cut(i) - a, films[i].r * 2];
  };
  return {
    id: slot.id, parent: slot.parent, anchor: slot.anchor,
    title: 'Cells wrapped around a hole', short: 'Flash cells',
    unit: 1e-9, size, model: `stack-cells:${layers >= 200 ? 48 : 56}`,
    focus: [0, 0, 0], yaw: 0.42, pitch: 0.36, backdrop: BACK,
    story: 'Here is one hole with its films peeled back. Current runs up through the thin silicon tube. At each metal sheet, electrons caught in the trapping film decide how high a voltage is needed to let the current past. Modern chips tell apart eight or sixteen levels of charge, so one cell holds three or four bits. The thickness of the films is representative.',
    facts: [['Layer to layer', `about ${pitch} nm`], ['Hole', `about ${HOLE} nm wide`]],
    parts: [
      { id: 'channel', name: 'Silicon tube', boxes: [ring(1)], note: 'The channel. It is made of many small crystals instead of one, because it is laid down inside the hole. Its hollow middle is filled with glass.' },
      { id: 'tunnel', name: 'Thin glass', boxes: [ring(2)], note: 'Thin enough for electrons to tunnel through when the voltage is high.' },
      { id: 'trap', name: 'Trapping film', boxes: [ring(3)], note: 'Silicon nitride. Electrons stick where they land and cannot move along it, so one film can serve every cell in the string.' },
      { id: 'block', name: 'Outer glass', boxes: [ring(4)], note: 'Keeps the trapped electrons from leaking into the metal.' },
      { id: 'wl', name: 'Word line', boxes: [[X * 0.36, y(5) + m / 2, -Z * 0.3, X * 0.28, m, Z * 0.6]], note: 'One sheet of tungsten is the gate of every cell in its layer.' },
      { id: 'glass', name: 'Glass', label: false, boxes: [[X * 0.36, y(5) + (pitch + m) / 2, -Z * 0.3, X * 0.28, pitch - m, Z * 0.6]], note: 'Separates one layer from the next.' },
      thing.part,
    ],
    build(kit) {
      const plates: BoxItem[] = [];
      const glass: BoxItem[] = [];
      for (let i = 0; i < n; i++) {
        plates.push(span(-X / 2, X / 2, y(i), y(i) + m, -Z, 0));
        glass.push(span(-X / 2, X / 2, y(i) + m, y(i + 1), -Z, 0));
      }
      const pick = t.floor(t.fract(kit.time.mul(0.09)).mul(n));
      const mine = t.vertexStage(t.step(t.abs(t.float(t.instanceIndex).sub(pick)), 0.5));
      kit.boxes(plates, { color: '#c07a52', metal: 0.75, rough: 0.35, glow: t.color('#ffcf6a').mul(mine).mul(0.7) });
      kit.boxes(glass, { color: '#4d8596', rough: 0.4, edge: 0.15 });
      const whole = holes.filter((h) => h !== shown);
      kit.rods(whole.map(([x, z]) => ({ a: [x, -H / 2, z], b: [x, H / 2 + 6, z], r: HOLE / 2 })), { color: '#b9dcea', rough: 0.35 });
      kit.rods(whole.flatMap(([x, z]) => films.slice(0, 4).reverse().map(({ r, c }, i) => ({ a: [x, H / 2, z] as [number, number, number], b: [x, H / 2 + 7 + i, z] as [number, number, number], r, c }))), { rough: 0.4 });
      films.forEach(({ r, c }, i) => {
        // Charge in the trapping film, different at every layer.
        const layer = t.floor(t.positionLocal.y.add(H / 2).div(pitch));
        const level = hash11(layer.add(2.3)).mul(t.step(t.fract(t.positionLocal.y.add(H / 2).div(pitch)), 0.55));
        const run = t.fract(t.positionLocal.y.div(H).mul(3).sub(kit.time.mul(0.7)));
        const glow = i === 3 ? t.color('#ffa020').mul(level).mul(1.1) : i === 1 ? t.color('#7effd8').mul(t.exp(run.mul(-9))).mul(0.8) : undefined;
        kit.rods([{ a: [shown[0], -H / 2 - 10, shown[1]], b: [shown[0], cut(i), shown[1]], r }], { color: c, metal: i === 1 ? 0.3 : 0.05, rough: 0.35, glow });
      });
      thing.draw(kit);
    },
  };
}
