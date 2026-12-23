import { tsl as t } from '../engine/kit';
import type { BoxItem, Kit } from '../engine/kit';
import type { RangeControl, StageDef, StageRuntime, ToggleControl, Vec3 } from '../engine/types';
import type { Slot } from './nodes';
import { finHeight, gaa } from './shared';

export type Life = BoxItem & { from: number; until?: number; grow?: Vec3; shrink?: Vec3; swap?: 'in' | 'out' | 'both' };
type Fx = 'rain' | 'etch' | 'light' | 'ions' | null;
export interface Step {
  name: string;
  text: string;
  fx: Fx;
}

const C = {
  si: '#86aefc', sige: '#d9688c', oxide: '#a9cfe2', poly: '#9aa0ae', spacer: '#5fd0b4', epi: '#e8924c',
  hk: '#ffcf5a', tin: '#b183e8', w: '#c3cbd8', contact: '#ecd6ac', silicide: '#c98f5a', cu: '#ee9a4e',
};
export interface Recipe {
  steps: Step[];
  solid: Life[];
  glass: Life[];
  top: number;
}

const UP: Vec3 = [0, 1, 0];
const BACK = -40; // the block is cut at z = 0, through the middle of the transistor
const X = 36;

const cap = (n: string) => n[0].toUpperCase() + n.slice(1);

/** The order a real factory follows, for one transistor. Hundreds of cleaning and measuring steps are left out. */
function recipe(slot: Slot): Recipe {
  const { node } = slot;
  const g = gaa(node);
  const L = node.gateLength / 2;
  const SP = L + g.spacer;
  const steps: Step[] = [];
  const solid: Life[] = [];
  const glass: Life[] = [];
  const add = (into: Life[], c: string, [x0, x1, y0, y1, z0, z1]: number[], from: number, more: Partial<Life> = {}) =>
    into.push({ p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0], c, from, ...more });
  /** The same box on both sides of the gate. */
  const pair = (into: Life[], c: string, [x0, x1, ...r]: number[], from: number, more: Partial<Life> = {}, flip = false) => {
    add(into, c, [x0, x1, ...r], from, more);
    const m = { ...more };
    if (flip) for (const k of ['grow', 'shrink'] as const) if (m[k]) m[k] = [-m[k]![0], m[k]![1], m[k]![2]];
    add(into, c, [-x1, -x0, ...r], from, m);
  };
  const step = (name: string, text: string, fx: Fx = null) => steps.push({ name, text, fx }) - 1;

  if (node.kind === 'nanosheet') {
    const h = node.body / 2;
    const W = 15;
    const TOP = g.sheetY[g.sheetY.length - 1] + h;
    const gate = g.gateTop;
    const sige = g.sheetY.map((y, i) => [i ? g.sheetY[i - 1] + h : 0, y - h]);
    const words = ['', 'one', 'two', 'three', 'four'][g.sheetY.length];

    step('Start with a perfect wafer', 'A disc of silicon 300 mm across and polished until it is flat to within a few atoms. The whole disc is a single crystal.');
    const cake = step('Grow a layer cake', `Gases deposit silicon and silicon-germanium in turn, one layer of atoms after another. The pink germanium layers are only there to hold the space between the sheets. They will be removed later. There will be ${words} sheets.`, 'rain');
    const carve = step('Carve a ridge', 'Extreme ultraviolet light, with a wavelength of 13.5 nm, prints a pattern on a light-sensitive film. Charged gas then cuts away everything the film leaves bare.', 'light');
    const sti = step('Fill the gaps with glass', 'Silicon dioxide between the ridges keeps each transistor from leaking into the next.', 'rain');
    const dummy = step('Build a stand-in gate', 'A temporary gate made of ordinary silicon goes over the ridge. The real gate would not survive the heat of the steps to come, so this one holds its place.', 'rain');
    const spacer = step('Coat its walls', 'A thin insulating spacer on each side fixes the distance between the gate and the contacts. Its width is set by how long the coating runs, not by printing.', 'rain');
    const recess = step('Cut out the ends', 'The ridge is removed everywhere the gate and spacers do not cover it. The cut ends of the sheets are now exposed.', 'etch');
    const indent = step('Hollow out the germanium', 'A chemical that dissolves silicon-germanium and ignores silicon eats a few nanometres into the pink layers from the side.', 'etch');
    const inner = step('Plug the hollows', 'Insulator fills the notches. These inner spacers will keep the gate metal away from the source and drain.', 'rain');
    const epi = step('Grow the source and drain', 'New crystal grows outward from the exposed ends of the sheets and joins up. For this p-type transistor it is silicon-germanium with boron. It is slightly too big for the space, and the squeeze makes current flow faster.', 'rain');
    const ild = step('Bury it in glass', 'Glass covers everything and is polished flat.', 'rain');
    const pull = step('Take out the stand-in', 'The temporary gate has done its job and is dissolved. It leaves an empty trench.', 'etch');
    const release = step('Free the sheets', 'The same selective chemistry removes the rest of the pink layers. The silicon sheets now hang in empty space, held only at their ends. Each is about 5 nm thick.', 'etch');
    const insul = step('Wrap each sheet', 'A few atoms of glass, then hafnium oxide, coat every exposed surface. The coating is laid down one layer of atoms at a time, so it is just as thick underneath as on top.', 'rain');
    const metal = step('Pour in the real gate', 'Titanium nitride flows into every gap, even between the sheets, and tungsten fills what is left. The gate now surrounds the channel.', 'rain');
    const contact = step('Open the contacts', 'Holes are cut down to the source and drain, lined to lower the resistance, and filled with metal.', 'light');
    step('Join the first wires', `Copper is set into grooves in the next layer of glass. More than a dozen further layers of wiring follow, and the whole process takes around three months.${node.backPower ? ' On this chip the wafer is then turned over and thinned, and the power wiring is built on its back.' : ''}`, 'rain');
    const m0 = steps.length - 1;

    // Whole blocks first. Each hands over to its pieces at the moment it is cut.
    const side: Partial<Life> = { until: carve, shrink: UP, swap: 'in' };
    add(solid, C.si, [-X, X, -26, 0, BACK, 0], -9, { until: carve, swap: 'out' });
    add(solid, C.si, [-X, X, -26, -6, BACK, 0], carve, { swap: 'in' });
    add(solid, C.si, [-X, X, -6, 0, -W, 0], carve, { swap: 'in' });
    add(solid, C.si, [-X, X, -6, 0, BACK, -W], carve, side);
    sige.forEach(([a, b], i) => {
      const y = g.sheetY[i];
      const at = cake + (i / sige.length) * 0.01;
      for (const [c, lo, hi] of [[C.sige, a, b], [C.si, y - h, y + h]] as [string, number, number][]) {
        add(solid, c, [-X, X, lo, hi, BACK, 0], at, { until: carve, swap: 'out' });
        add(solid, c, [-X, X, lo, hi, BACK, -W], carve, side);
        add(solid, c, [-X, X, lo, hi, -W, 0], carve, { until: recess, swap: 'both' });
        pair(solid, c, [SP, X, lo, hi, -W, 0], recess, { until: recess, shrink: UP, swap: 'in' });
      }
      add(solid, C.si, [-SP, SP, y - h, y + h, -W, 0], recess, { swap: 'in' });
      add(solid, C.sige, [-SP, SP, a, b, -W, 0], recess, { until: indent, swap: 'both' });
      pair(solid, C.sige, [L, SP, a, b, -W, 0], indent, { until: indent, shrink: [-1, 0, 0], swap: 'in' }, true);
      add(solid, C.sige, [-L, L, a, b, -W, 0], indent, { until: release, shrink: [0, 0, 1], swap: 'in' });
      pair(solid, C.spacer, [L, SP, a, b, -W, 0], inner, { grow: [1, 0, 0] }, true);
      // Insulator on the top and bottom of the sheet, and round its far edge.
      for (const [d0, d1, c] of [[h, h + 0.8, C.oxide], [h + 0.8, h + 2.5, C.hk]] as [number, number, string][]) {
        const out = -W - (d1 - h);
        add(solid, c, [-L, L, y + d0, y + d1, out, 0], insul, { grow: UP });
        add(solid, c, [-L, L, y - d1, y - d0, out, 0], insul, { grow: [0, -1, 0] });
        add(solid, c, [-L, L, y - d0, y + d0, out, out + d1 - d0], insul, { grow: [0, 0, -1] });
      }
    });
    add(solid, C.oxide, [-X, X, -6, 2, BACK, -W], sti);
    add(solid, C.poly, [-L, L, TOP, gate, -W, 0], dummy, { until: pull, shrink: UP });
    add(solid, C.poly, [-L, L, 2, gate, -34, -W], dummy, { until: pull, shrink: UP });
    pair(solid, C.spacer, [L, SP, TOP, gate, -W, 0], spacer, { grow: [1, 0, 0] }, true);
    pair(solid, C.spacer, [L, SP, 2, gate, -34, -W], spacer, { grow: [1, 0, 0] }, true);
    pair(solid, C.epi, [SP, X, 1, g.epiTop, -W - 3, 0], epi, { grow: [1, 0, 0] }, true);
    const gaps = [0, ...g.sheetY.flatMap((y) => [y - h - 2.5, y + h + 2.5])];
    for (let i = 0; i < g.sheetY.length; i++) add(solid, C.tin, [-L, L, gaps[i * 2], gaps[i * 2 + 1], -W - 2.5, 0], metal, { grow: [0, 0, 1] });
    add(solid, C.tin, [-L, L, TOP + 2.5, TOP + 5, -W - 5, 0], metal);
    add(solid, C.tin, [-L, L, 2, TOP + 5, -W - 5, -W - 2.5], metal);
    add(solid, C.w, [-L, L, TOP + 5, gate, -W - 5, 0], metal);
    add(solid, C.w, [-L, L, 2, gate, -34, -W - 5], metal);
    pair(glass, '#b8dcf0', [SP, X, 2, gate, BACK, -W - 3], ild);
    pair(glass, '#b8dcf0', [SP, X, g.epiTop, gate, -W - 3, 0], ild);
    pair(solid, C.silicide, [SP + 5, X, g.epiTop, g.epiTop + 2, -W, 0], contact);
    pair(solid, C.contact, [SP + 5, X, g.epiTop + 2, gate + 3, -W, 0], contact);
    for (const z of [-7, -31]) add(solid, C.cu, [-X, X, gate + 8, gate + 20, z - 6, z + 6], m0);
    pair(solid, C.cu, [SP + 9, SP + 19, gate + 3, gate + 8, -12, -2], m0);
    return { steps, solid, glass, top: gate };
  }

  // ---- fins ----
  const FIN_H = finHeight(node);
  const w = node.body / 2;
  const P = node.finPitch;
  const gate = FIN_H + 12;
  const zs = [0, -P].filter((z) => z - w > BACK);
  const inGaps = (f: (z0: number, z1: number) => void) => {
    let hi = -w;
    for (const z of [...zs.slice(1), -Infinity]) {
      f(Math.max(BACK, z + w), hi);
      hi = z - w;
    }
  };
  step('Start with a perfect wafer', 'A disc of silicon 300 mm across and polished until it is flat to within a few atoms. The whole disc is a single crystal.');
  const carve = step('Carve the fins', `Light prints a pattern of lines, and charged gas cuts away the silicon between them. What remains are walls about ${node.body} nm thick, still part of the wafer below.`, 'light');
  const sti = step('Fill the gaps with glass', 'Silicon dioxide covers the feet of the fins and keeps each transistor from leaking into the next.', 'rain');
  const dummy = step('Build a stand-in gate', 'A temporary gate made of ordinary silicon folds over the fins. The real gate would not survive the heat of the steps to come, so this one holds its place.', 'rain');
  const spacer = step('Coat its walls', 'A thin insulating spacer on each side fixes the distance between the gate and the contacts. Its width is set by how long the coating runs, not by printing.', 'rain');
  const recess = step('Cut away the ends', 'The fins are removed on both sides of the gate and spacers.', 'etch');
  const epi = step('Grow the source and drain', 'New crystal grows outward from the cut ends of the fins until neighbours meet. For this p-type transistor it is silicon-germanium with boron. It is slightly too big for the space, and the squeeze makes current flow faster.', 'rain');
  const ild = step('Bury it in glass', 'Glass covers everything and is polished flat.', 'rain');
  const pull = step('Take out the stand-in', 'The temporary gate has done its job and is dissolved. It leaves an empty trench with bare fins crossing it.', 'etch');
  const insul = step('Wrap the fins', 'A few atoms of glass, then hafnium oxide, coat both sides and the top. The coating is laid down one layer of atoms at a time, so it is equally thick everywhere.', 'rain');
  const metal = step('Pour in the real gate', 'Titanium nitride lines the trench and tungsten fills what is left. The gate now grips each fin on three sides.', 'rain');
  const contact = step('Open the contacts', 'Holes are cut down to the source and drain, lined to lower the resistance, and filled with metal.', 'light');
  step('Join the first wires', 'Copper is set into grooves in the next layer of glass. More than a dozen further layers of wiring follow, and the whole process takes around three months.', 'rain');
  const m0 = steps.length - 1;

  add(solid, C.si, [-X, X, -26, FIN_H, BACK, 0], -9, { until: carve, swap: 'out' });
  add(solid, C.si, [-X, X, -26, -14, BACK, 0], carve, { swap: 'in' });
  inGaps((a, b) => {
    if (b <= a) return;
    add(solid, C.si, [-X, X, -14, FIN_H, a, b], carve, { until: carve, shrink: UP, swap: 'in' });
    add(solid, C.oxide, [-X, X, -14, 0, a, b], sti);
    add(solid, C.poly, [-L, L, 0, FIN_H, a, b], dummy, { until: pull, shrink: UP });
    pair(solid, C.spacer, [L, SP, 0, FIN_H, a, b], spacer, { grow: [1, 0, 0] }, true);
    add(solid, C.w, [-L, L, 0, FIN_H + 2.5, a, b], metal);
  });
  for (const z of zs) {
    const front = z === 0 ? 0 : z + w;
    add(solid, C.si, [-X, X, -14, FIN_H, z - w, front], carve, { until: recess, swap: 'both' });
    add(solid, C.si, [-X, X, -14, 0, z - w, front], recess, { swap: 'in' });
    add(solid, C.si, [-SP, SP, 0, FIN_H, z - w, front], recess, { swap: 'in' });
    pair(solid, C.si, [SP, X, 0, FIN_H, z - w, front], recess, { until: recess, shrink: UP, swap: 'in' });
    for (const [d0, d1, c] of [[0, 0.8, C.oxide], [0.8, 2.5, C.hk], [2.5, 5, C.tin]] as [number, number, string][]) {
      const at = c === C.tin ? metal : insul;
      add(solid, c, [-L - 0.05 * d1, L + 0.05 * d1, 0, FIN_H + d1, z - w - d1, z - w - d0], at, { grow: [0, 0, -1] });
      if (z) add(solid, c, [-L - 0.05 * d1, L + 0.05 * d1, 0, FIN_H + d1, z + w + d0, z + w + d1], at, { grow: [0, 0, 1] });
      add(solid, c, [-L - 0.05 * d1, L + 0.05 * d1, FIN_H + d0, FIN_H + d1, z - w - d0, z === 0 ? 0 : z + w + d0], at, { grow: UP });
    }
  }
  const deep = Math.max(BACK + 1, zs[zs.length - 1] - w - 6);
  add(solid, C.poly, [-L, L, FIN_H, gate, BACK, 0], dummy, { until: pull, shrink: UP });
  pair(solid, C.spacer, [L, SP, FIN_H, gate, BACK, 0], spacer, { grow: [1, 0, 0] }, true);
  pair(solid, C.epi, [SP, X, 0.5, FIN_H + 2, deep, 0], epi, { grow: [1, 0, 0] }, true);
  add(solid, C.w, [-L, L, FIN_H + 5, gate, BACK, 0], metal);
  pair(glass, '#b8dcf0', [SP, X, FIN_H + 2, gate, BACK, 0], ild);
  pair(solid, C.silicide, [SP + 5, X, FIN_H + 2, FIN_H + 4, deep, 0], contact);
  pair(solid, C.contact, [SP + 5, X, FIN_H + 4, gate + 3, deep, 0], contact);
  for (const z of [-7, -31]) add(solid, C.cu, [-X, X, gate + 8, gate + 20, z - 6, z + 6], m0);
  pair(solid, C.cu, [SP + 9, SP + 19, gate + 3, gate + 8, -12, -2], m0);
  return { steps, solid, glass, top: gate };
}

/** Runs a recipe: a slider through the steps, or one after another by itself. */
export function playSteps(kit: Kit, { steps, solid, glass, top, x: X, back: BACK }: Recipe & { x: number; back: number }): StageRuntime {
  /** Particle sizes and speeds were set for a block 72 nm wide. */
  const k = X / 36;
  const last = steps.length - 1;
  const at = t.uniform(0);
  kit.timeline(solid, { step: at, metal: 0.3, rough: 0.42, edge: 0.4 });
  kit.timeline(glass, { step: at, opacity: 0.22, rough: 0.1, edge: 0.6 });

  const drops = (up: boolean, color: string, n: number, speed: number, gain: number) =>
    kit.packets(
      Array.from({ length: n }, () => {
        const x = (kit.rand() - 0.5) * X * 2;
        const z = BACK * kit.rand();
        const lo: Vec3 = [x, top * 0.5 + kit.rand() * 20 * k, z];
        const hi: Vec3 = [x + (kit.rand() - 0.5) * 16 * k, top + 46 * k, z];
        return up ? { a: lo, b: hi, n: 2 } : { a: hi, b: lo, n: 2 };
      }),
      { size: 1.5 * k, speed: speed * k, color, gain },
    );
  const fx = { rain: drops(false, '#bfe4ff', 90, 42, 1.6), etch: drops(true, '#ff9a5e', 90, 60, 2), light: drops(false, '#c08cff', 220, 170, 3), ions: drops(false, '#ffd75e', 120, 130, 2.4) };

  let live = 0;
  let hold = 0;
  let seen = -1;
  const auto: ToggleControl = { id: 'auto', kind: 'toggle', label: 'Keep building', value: true, set: (v) => ((auto.value = v), (hold = 0)) };
  const step: RangeControl = {
    id: 'step', kind: 'range', label: 'Step', min: 0, max: last, step: 1, value: 0,
    format: (v) => `${v + 1} of ${steps.length}`,
    set: (v) => {
      step.value = v;
      auto.value = false;
    },
  };
  return {
    controls: [step, auto],
    caption: () => ({ heading: cap(steps[step.value].name), text: steps[step.value].text }),
    update(dt, time) {
      // Coming back after a while starts the build again.
      if (time - seen > 1 && auto.value) live = step.value = hold = 0;
      seen = time;
      const gap = step.value - live;
      live += Math.sign(gap) * Math.min(Math.abs(gap), dt * Math.max(0.55, Math.abs(gap) * 1.6));
      at.value = live;
      const busy = Math.abs(gap) > 0.02 && gap > 0;
      const now = busy ? steps[step.value].fx : null;
      for (const f of ['rain', 'etch', 'light', 'ions'] as const) fx[f].visible = now === f;
      if (auto.value && !busy && (hold += dt) > 4.2) {
        hold = 0;
        step.value = step.value === last ? 0 : step.value + 1;
      }
    },
  };
}

/** A transistor going up layer by layer, in the order a factory does it. */
export const makeFab = (slot: Slot): StageDef => {
  const { node } = slot;
  const { steps, solid, glass, top } = recipe(slot);
  return {
    id: `${slot.chip}/fab`,
    parent: slot.parent,
    title: 'How a transistor is built',
    short: 'Being built',
    unit: 1e-9,
    size: 104,
    model: `fab:${node.id}`,
    anchor: slot.anchor,
    focus: [0, top * 0.5, -14],
    yaw: 0.5,
    pitch: 0.42,
    backdrop: ['#6a5212', '#1c1303'],
    story: `Every transistor on the chip is made at the same moment, layer by layer, across the whole wafer. Here is one, cut through the middle, in ${steps.length} steps. A real factory needs over a thousand.`,
    facts: [],
    parts: [
      { id: 'block', name: `Wafer`, boxes: [[0, -16, BACK / 2, X * 2, 20, -BACK]], note: 'The silicon that everything is built on. Only its top fiftieth of a micrometre becomes transistors. The rest is there for strength.' },
    ],
    build: (kit) => playSteps(kit, { steps, solid, glass, top, x: X, back: BACK }),
  };
};
