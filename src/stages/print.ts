import type { StageDef, Vec3 } from '../engine/types';
import { playSteps, type Life, type Recipe, type Step } from './fab';
import { INK, len } from './flat/dims';
import type { Node, Slot } from './nodes';

const UP: Vec3 = [0, 1, 0];
const DOWN: Vec3 = [0, -1, 0];
const FILM = '#c9527a';
const LIT = '#f7b7cc';
const SEAL = '#7fd8a8';
const LINER = '#8f86d8';
const GLASS = '#a9cfe2';

/** The light that printed the finest patterns. Typical of each generation: makers switched at different times. */
export function lightOf(nm: number): { nm: number; short: string; text: string } {
  if (nm <= 5) return { nm: 13.5, short: 'extreme ultraviolet', text: 'It is made by hitting droplets of molten tin with a laser, tens of thousands of times a second. Air and glass both swallow it, so it travels in a vacuum and bounces off mirrors instead of passing through lenses.' };
  if (nm <= 45) return { nm: 193, short: 'deep ultraviolet', text: 'It comes from a laser and passes through a film of water between the lens and the wafer, which sharpens the picture. The lines are still much finer than the light, so the finest patterns are printed in several rounds.' };
  if (nm <= 90) return { nm: 193, short: 'deep ultraviolet', text: 'It comes from a laser. The lines are finer than the light itself, so the pattern on the mask is bent on purpose to come out straight.' };
  if (nm <= 250) return { nm: 248, short: 'deep ultraviolet', text: 'It comes from a laser, through a lens that shrinks the pattern onto a small patch of the wafer. The wafer then moves and the next patch is printed.' };
  if (nm <= 800) return { nm: 365, short: 'near ultraviolet', text: 'It comes from a mercury lamp, through a lens that shrinks the pattern onto a small patch of the wafer. The wafer then moves and the next patch is printed.' };
  return { nm: 436, short: 'violet, just visible', text: 'It comes from a mercury lamp. The room is lit yellow, because the film does not react to yellow light.' };
}

/** nm. One floor of wiring: lines run away from the viewer, over a line of the floor below. */
export function printShape(node: Node) {
  const { flat } = node;
  const P = node.metal;
  const real = flat ? flat.stack[0][1] : P;
  /** Early wires were wide, flat ribbons. Heights are stretched so that they read as wires. */
  const v = Math.max(1, Math.round((P * 0.35) / real));
  const T = real * v;
  const X = P * 2;
  return { P, T, V: T * 0.9, w: P / 2, v, X, back: -P * 2.2, floors: flat ? flat.stack.length : null, size: X * 2.9 };
}

function recipe(node: Node): Recipe & { x: number; back: number; wired: number } {
  const { P, T, V, w, X, back, floors } = printShape(node);
  const h = w / 2;
  const VT = V + T;
  const e = P * 0.004;
  const light = lightOf(node.nm);
  const steps: Step[] = [];
  const solid: Life[] = [];
  const glass: Life[] = [];
  const step = (name: string, text: string, fx: Step['fx'] = null) => steps.push({ name, text, fx }) - 1;
  const add = (into: Life[], c: string, [x0, x1, y0, y1, z0 = back, z1 = 0]: number[], from: number, more: Partial<Life> = {}) =>
    into.push({ p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0], c, from, ...more });
  const lines = [-P, 0, P].map((x) => [x - h, x + h]);
  const gaps = [[-X, -P - h], [-P + h, -h], [h, P - h], [P + h, X]];
  const copper = node.flat?.metal !== 'aluminium';
  const only = floors === 1;
  const wire = copper ? INK.copper : INK.aluminium;
  const print = `The pattern comes from a mask, a plate with the drawing of this one layer. The light has a wavelength of ${light.nm} nm. ${light.text}`;

  // The floor below: wires crossing under the new ones, or plain glass over the transistors.
  add(solid, GLASS, [-X, X, -T * 1.45, -T], -9);
  const across = (z0: number, z1: number, c: string) => add(solid, c, [-X, X, -T, 0, z0, z1], -9);
  if (only) across(back, 0, '#5d6a88');
  else {
    across(-w, 0, wire);
    across(-P, -w, GLASS);
    across(-P - w, -P, wire);
    across(back, -P - w, GLASS);
  }

  if (copper) {
    const c = P * 0.08;
    const b = P * 0.07;
    step('Start on a finished floor', 'These copper wires are done: polished flat and sealed with a thin green film, because copper that leaks into glass or silicon ruins the chip. A new floor goes on top.');
    const lay = step('Cover it with glass', 'A fresh layer of glass covers the wafer. It is not ordinary glass: carbon and tiny pores are added, so that signals in neighbouring wires disturb each other less.', 'rain');
    const drill = step('Drill down to the wire below', 'First come the holes for the plugs that join one floor to the next. They are printed and cut the same way as the grooves in the next steps.', 'etch');
    const film = step('Spread a film that reacts to light', 'A drop of liquid is spun across the wafer until it is a thin, even film. It also fills the holes and protects them.', 'rain');
    const shine = step('Print the pattern', print, 'light');
    const wash = step('Wash away what the light changed', 'Where the light landed, the film now dissolves in a developer. The rest stays and will act as a stencil.', 'etch');
    const groove = step('Cut the grooves', 'Charged gas eats straight down wherever the film left the glass bare. It stops part of the way down, except in the holes. Then the film is burned off.', 'etch');
    const line = step('Line the walls', 'A barrier a few nanometres thick covers every surface so the copper cannot escape. In the finest wires this lining takes up a real share of the width. It is drawn thicker than it is.', 'rain');
    const fill = step('Grow copper from the bottom up', 'The wafer goes into a bath and electricity pulls copper out of the liquid. Additives make it grow fastest at the bottom of the grooves, so no gap is trapped inside.', 'rain');
    const over = step('Let it overflow', 'The copper ends up covering everything. Gas cannot cut copper neatly, which is why the grooves were made first and filled afterwards.', 'rain');
    const polish = step('Polish it flat', 'A spinning pad and a slurry of fine grit grind off everything above the grooves. What remains is separate wires, joined to the floor below by their plugs.', 'etch');
    step('Seal it and start again', `Another thin film seals the copper. The whole round then repeats for the next floor, with wires running the other way.${floors ? ` This process has about ${floors} floors.` : ' A modern chip has more than a dozen floors.'}`, 'rain');
    const seal = steps.length - 1;

    add(solid, SEAL, [-X, -h, 0, c], -9);
    add(solid, SEAL, [h, X, 0, c], -9);
    add(solid, SEAL, [-h, h, 0, c, back, -w], -9);
    add(solid, SEAL, [-h, h, 0, c, -w, 0], -9, { until: drill, shrink: UP });
    add(solid, GLASS, [-X, X, c, VT], lay, { until: drill, swap: 'out' });
    const stay: Partial<Life> = { swap: 'in' };
    add(solid, GLASS, [-X, -h, c, V], drill, stay);
    add(solid, GLASS, [h, X, c, V], drill, stay);
    add(solid, GLASS, [-h, h, c, V, back, -w], drill, stay);
    add(solid, GLASS, [-h, h, c, VT, -w, 0], drill, { until: drill, shrink: UP, swap: 'in' });
    for (const [x0, x1] of gaps) add(solid, GLASS, [x0, x1, V, VT], drill, stay);
    for (const [x0, x1] of lines) add(solid, GLASS, [x0, x1, V, VT, back, x0 === -h ? -w : 0], drill, { until: groove, shrink: UP, swap: 'in' });

    const top = VT + P * 0.4;
    add(solid, FILM, [-h, h, 0, VT, -w, 0], film, { until: groove, shrink: UP });
    add(solid, FILM, [-X, X, VT, top], film, { until: wash, swap: 'out' });
    for (const [x0, x1] of gaps) add(solid, FILM, [x0, x1, VT, top], wash, { until: groove + 0.4, shrink: UP, swap: 'in' });
    for (const [x0, x1] of lines) {
      add(solid, LIT, [x0, x1, VT, top + e, back, e], shine, { until: wash, grow: DOWN, shrink: UP });
      // Lining: two walls and a floor. The middle groove has the hole in its floor.
      const mid = x0 === -h;
      const z1 = mid ? -w : 0;
      add(solid, LINER, [x0, x0 + b, V, VT], line, { grow: [1, 0, 0] });
      add(solid, LINER, [x1 - b, x1, V, VT], line, { grow: [-1, 0, 0] });
      add(solid, LINER, [x0 + b, x1 - b, V, V + b, back, z1], line);
      add(solid, INK.copper, [x0 + b, x1 - b, V + b, VT, back, mid ? -w + b : 0], fill);
      if (!mid) continue;
      add(solid, LINER, [x0, x0 + b, 0, V, -w, 0], line, { grow: [1, 0, 0] });
      add(solid, LINER, [x1 - b, x1, 0, V, -w, 0], line, { grow: [-1, 0, 0] });
      add(solid, LINER, [x0 + b, x1 - b, 0, V, -w, -w + b], line, { grow: [0, 0, 1] });
      add(solid, LINER, [x0 + b, x1 - b, 0, b, -w + b, 0], line);
      add(solid, INK.copper, [x0 + b, x1 - b, b, VT, -w + b, 0], fill);
    }
    for (const [x0, x1] of gaps) add(solid, LINER, [x0, x1, VT, VT + b], line, { until: polish, shrink: UP });
    add(solid, INK.copper, [-X, X, VT + b, VT + T * 0.55], over, { until: polish, shrink: UP });
    for (const [x0, x1] of lines) add(solid, INK.copper, [x0, x1, VT, VT + b], over, { until: polish, shrink: UP });
    add(solid, SEAL, [-X, X, VT, VT + c], seal);
    return { steps, solid, glass, top: VT, x: X, back, wired: fill };
  }

  const plugged = node.nm <= 800;
  step(only ? 'Start above the transistors' : 'Start on a finished floor', `${only ? 'The transistors are finished' : 'These aluminium wires are done'} and buried in glass. The next wires go on top of it.`);
  const drill = step('Open the holes', `Holes are printed and cut in the glass wherever a wire has to reach ${only ? 'the silicon' : 'the floor below'}.`, 'etch');
  const plug = plugged ? step('Plug them with tungsten', 'A gas containing tungsten fills the narrow holes completely, which aluminium could not. The surface is then cleared again.', 'rain') : -1;
  const lay = step('Cover everything with aluminium', `Atoms knocked loose from a block of aluminium, or boiled off it, settle on the wafer as an even sheet.${plugged ? '' : ' It runs down into the holes and makes contact there.'}`, 'rain');
  const film = step('Spread a film that reacts to light', 'A drop of liquid is spun across the wafer until it is a thin, even film.', 'rain');
  const shine = step('Print the pattern', print, 'light');
  const wash = step('Wash away what the light changed', 'Where the light landed, the film now dissolves in a developer. The rest stays and protects the metal beneath it. Some films work the other way round.', 'etch');
  const cut = step('Cut the metal', node.nm >= 3000 ? 'Acid dissolves the bare aluminium. It also eats sideways under the film, which is one reason lines had to be wide. The film is then washed off.' : 'Charged gas containing chlorine eats the bare aluminium straight down and leaves the wires. The film is then burned off.', 'etch');
  const fill = step('Bury the wires in glass', 'Glass covers the wires and fills the gaps between them. Its surface follows every bump below.', 'rain');
  const flat = node.nm <= 800
    ? step('Polish it flat', `The bumps are ground away, so the next floor starts level. This process has ${floors} floors of wiring.`, 'etch')
    : step(only ? 'Finished' : 'Do it once more', only ? 'With one floor of metal this is the last layer, apart from openings for the bond wires.' : `Nothing flattens the bumps completely, so each floor is rougher than the last. That is one reason this process stops at ${['', 'one floor', 'two floors', 'three floors'][floors!]}.`);

  add(solid, GLASS, [-X, -h, 0, V], -9);
  add(solid, GLASS, [h, X, 0, V], -9);
  add(solid, GLASS, [-h, h, 0, V, back, -w], -9);
  add(solid, GLASS, [-h, h, 0, V, -w, 0], -9, { until: drill, shrink: UP });
  if (plugged) add(solid, INK.tungsten, [-h, h, 0, V, -w, 0], plug);
  else add(solid, wire, [-h, h, 0, V, -w, 0], lay);
  add(solid, wire, [-X, X, V, VT], lay, { until: cut, swap: 'out' });
  const top = VT + P * 0.4;
  add(solid, FILM, [-X, X, VT, top], film, { until: wash, swap: 'out' });
  for (const [x0, x1] of lines) {
    add(solid, wire, [x0, x1, V, VT], cut, { swap: 'in' });
    add(solid, FILM, [x0, x1, VT, top], wash, { until: cut + 0.4, shrink: UP, swap: 'in' });
    // Glass piles up over each wire.
    add(glass, '#b8dcf0', [x0 - h * 0.2, x1 + h * 0.2, V + T * 1.35, V + T * 1.8], fill, node.nm <= 800 ? { until: flat, shrink: UP } : {});
  }
  for (const [x0, x1] of gaps) {
    add(solid, wire, [x0, x1, V, VT], cut, { until: cut, shrink: UP, swap: 'in' });
    add(solid, LIT, [x0, x1, VT, top + e, back, e], shine, { until: wash, grow: DOWN, shrink: UP });
    add(glass, '#b8dcf0', [x0, x1, V, VT], fill);
  }
  add(glass, '#b8dcf0', [-X, X, VT, V + T * 1.35], fill);
  return { steps, solid, glass, top: VT, x: X, back, wired: lay };
}

/** How one floor of wiring is made: grooves filled with copper, or a sheet of aluminium cut into lines. */
export const makePrint = (slot: Slot): StageDef => {
  const { node } = slot;
  const s = printShape(node);
  const r = recipe(node);
  const metal = node.flat?.metal ?? 'copper';
  const light = lightOf(node.nm);
  return {
    id: `${slot.chip}/print`,
    parent: slot.parent,
    title: 'How the wires are made',
    short: 'Printing wires',
    unit: 1e-9,
    size: s.size,
    model: `print:${node.id}`,
    anchor: slot.anchor,
    focus: [0, s.T * 0.6, s.back * 0.35],
    yaw: 0.5,
    pitch: 0.42,
    backdrop: ['#5a2f12', '#1a0b03'],
    story: `Nobody places these wires one by one. A pattern is printed with light, and every wire of a floor is made at once across the whole wafer. This is a cut through ${s.floors === 1 ? 'the only floor' : 'one floor'} of ${metal}, in ${r.steps.length} steps. Cleaning and measuring are left out.${s.v > 1 ? ` Heights are stretched ${s.v} times.` : ''}`,
    facts: [['Wire width', `about ${len(node.metal / 2)}`], ['Light used', `${light.nm} nm, ${light.short}`]],
    parts: [
      { id: 'wire', name: 'New wire', boxes: [[0, s.V + s.T / 2, s.back / 2, s.w, s.T, -s.back]], note: `Carries signals between transistors. It runs across the wires of the floor below, not along them.` },
      { id: 'plug', name: 'Plug', boxes: [[0, s.V / 2, -s.w / 2, s.w, s.V, s.w]], note: 'Joins this floor to the one beneath. Engineers call it a via.' },
      { id: 'below', name: s.floors === 1 ? 'Silicon' : 'Floor below', boxes: [[0, -s.T / 2, s.back / 2, s.X * 2, s.T, -s.back]], note: s.floors === 1 ? 'The source or drain of a transistor, which the wire has to reach.' : 'Made earlier in exactly the same way.' },
    ],
    build(kit) {
      const run = playSteps(kit, r);
      const [step] = run.controls!;
      return { ...run, hides: (part) => part.id !== 'below' && (step.value as number) < r.wired };
    },
  };
};
