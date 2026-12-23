import type { StageDef, Vec3 } from '../../engine/types';
import { playSteps, type Life, type Recipe, type Step } from '../fab';
import type { Slot } from '../nodes';
import { dims, INK, len } from './dims';

const UP: Vec3 = [0, 1, 0];
const DOWN: Vec3 = [0, -1, 0];
const RESIST = '#c9527a';
const NITRIDE = '#7fd8a8';

/** The order a factory of the time followed for one flat transistor. Cleaning, measuring and printing steps are left out. */
function recipe(slot: Slot): Recipe & { x: number; back: number; wafer: [floor: number, top: number] } {
  const { node } = slot;
  const d = dims(node);
  const { f, L, G, SP } = d;
  const X = G * 1.02;
  const back = -d.deep;
  const steps: Step[] = [];
  const solid: Life[] = [];
  const glass: Life[] = [];
  const step = (name: string, text: string, fx: Step['fx'] = null) => steps.push({ name, text, fx }) - 1;
  const add = (into: Life[], c: string, [x0, x1, y0, y1, z0 = back, z1 = 0]: number[], from: number, more: Partial<Life> = {}) =>
    into.push({ p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0], c, from, ...more });
  /** The same box on both sides of the gate. */
  const pair = (into: Life[], c: string, [x0, x1, ...r]: number[], from: number, more: Partial<Life> = {}) => {
    add(into, c, [x0, x1, ...r], from, more);
    const m = { ...more };
    for (const k of ['grow', 'shrink'] as const) if (m[k]) m[k] = [-m[k]![0], m[k]![1], m[k]![2]];
    add(into, c, [-x1, -x0, ...r], from, m);
  };
  const cmos = f.logic === 'cmos';
  const pType = f.logic !== 'nmos';
  const ink = pType ? INK.p : INK.n;
  const wafer = node.nm >= 6000 ? 50 : node.nm >= 3000 ? 100 : node.nm >= 1000 ? 150 : node.nm > 130 ? 200 : 300;
  const diffused = node.nm >= 6000;
  const old = node.nm >= 1000;
  const ion = pType ? 'boron' : 'arsenic or phosphorus';
  const grown = f.isolation === 'grown';
  // A little in front of the cut, so new material hides what it replaces.
  const e = G * 0.002;

  // ---- the steps ----
  step('Start with a perfect wafer', `A disc of silicon about ${wafer} mm across, cut from a single crystal and polished flat.`);
  const mask = grown
    ? step('Cover the working areas', 'A thin film of silicon nitride is laid down and removed everywhere except where a transistor will be. Oxygen cannot get through it.', 'light')
    : step('Cut trenches between transistors', 'Light prints a pattern, and charged gas digs a trench around each spot where a transistor will be.', 'light');
  const iso = grown
    ? step('Grow thick glass around them', 'The wafer bakes in steam for hours. Wherever the silicon is bare it turns to glass, and swells to about twice its thickness. Some creeps in under the edge of the cover.', 'rain')
    : step('Fill the trenches with glass', 'Glass fills the trenches. Then the wafer is polished flat with a slurry of fine grit, which became a normal step in the 1990s.', 'rain');
  const strip = grown ? step('Take the cover off', 'Hot acid dissolves the nitride and leaves the glass alone. Bare silicon is exposed again.', 'etch') : iso;
  const tune = cmos
    ? step('Make a well', `The wafer is lightly doped one way, so half of its transistors need a pool of the other kind to sit in. Ions fired at the wafer make that pool. A lighter dose afterwards sets the voltage at which the transistor turns on.`, 'ions')
    : f.logic === 'nmos'
      ? step('Leave this one switched on', 'This transistor has to conduct even with no voltage on its gate, because it replaces a resistor. A dose of arsenic just below the surface does that. The ordinary transistors are covered while it happens.', 'ions')
      : step('Clean the surface', 'Strong acids wash away dust, grease and stray metal. A little sodium left here would make the transistor drift for years, which was a real problem in the 1960s.', 'etch');
  const ox = step('Grow the gate insulator', `The silicon is heated in pure oxygen until ${len(f.oxide)} of its surface has turned to glass. This is the most delicate layer on the chip.${f.highK ? ' On this process it is only a stand-in for now.' : ''}`, 'rain');
  const blanket = step('Cover it with gate material', `A gas containing silicon settles on the hot wafer and builds up a film of many small crystals.${f.highK ? ' On this process the film is a placeholder that will be taken out again.' : ''}`, 'rain');
  const cut = step('Cut the gate to length', `The finest pattern on the chip is printed here. The strip that is left is about ${len(node.gateLength)} long in the direction the current will flow.${old ? '' : ' It ends up narrower than the light can print, because it is trimmed after printing.'}`, 'light');
  const tips = f.spacer ? step('Dope the edges lightly', `Ions of ${ion} are fired in, but only just below the surface. The gate shields whatever is beneath it, so its edge and the edge of the doping line up by themselves.`, 'ions') : -1;
  const wall = f.spacer ? step('Build a wall beside the gate', 'An insulating film coats everything evenly. Gas then eats straight down until only the film on the vertical sides is left.', 'rain') : -1;
  const sd = f.strained
    ? step('Regrow the source and drain', 'For this p-type transistor the silicon beside the gate is dug out, and silicon-germanium with boron grows in its place. It is slightly too big for the space, and the squeeze makes current flow faster.', 'rain')
    : diffused
      ? step('Soak in boron', 'The hot wafer sits in a gas containing boron, which seeps into the bare silicon. The gate protects what is beneath it, so the source and drain line up with it by themselves. That trick was new in the late 1960s.', 'rain')
      : step('Make the source and drain', `A heavier dose of ${ion} goes deeper. ${f.spacer ? 'The walls keep it away from the channel. ' : 'The gate shields the channel, so everything lines up by itself. '}A short bake then repairs the crystal.`, 'ions');
  const sal = f.silicide ? step('Turn the surface into metal', `A film of ${f.silicide} reacts with silicon wherever the two touch, and is washed away everywhere else. The compound it leaves carries current about ten times better.`, 'rain') : -1;
  const ild = step('Bury it in glass', node.nm > 800 ? 'A thick layer of glass covers everything. It is heated until it softens and its bumps smooth out.' : 'A thick layer of glass covers everything and is polished flat.', 'rain');
  const pull = f.highK ? step('Take out the placeholder', 'The stand-in gate is dissolved along with the thin glass beneath it. It leaves an empty slot of exactly the right shape.', 'etch') : -1;
  const real = f.highK ? step('Pour in the real gate', 'Hafnium oxide goes in one layer of atoms at a time, followed by metals. In 2007 this was the biggest change to the transistor since the 1960s.', 'rain') : -1;
  const holes = step('Open the contacts', `Holes are cut down to the source and drain and filled with ${old ? 'aluminium' : 'tungsten'}.`, 'light');
  const m1 = step('Add the wires', f.metal === 'copper' ? `Grooves are cut into another layer of glass and filled with copper. This process stacks about ${f.stack.length} layers of wiring.` : `Aluminium covers the wafer and is cut into wires. This process has ${f.stack.length === 1 ? 'a single layer' : `${f.stack.length} layers`} of them.`, 'rain');

  // ---- the silicon ----
  // A deep trench runs out of the bottom of the picture.
  const buried = !grown && d.iso > d.cut;
  const lower = buried ? d.cut : Math.max(d.iso, d.junction) * 1.02;
  const floor = buried ? -lower : -Math.max(lower * 1.3, G * 0.24);
  if (!buried) add(solid, INK.body, [-X, X, floor, -lower], -9);
  add(solid, INK.body, [-d.edge, d.edge, -lower, 0], -9);
  if (grown) {
    const [lo, hi] = [-d.iso * 0.55, d.iso * 0.45];
    pair(solid, INK.body, [d.edge, X, -lower, lo], -9);
    pair(solid, INK.body, [d.edge, X, lo, 0], -9, { until: iso, shrink: UP });
    pair(solid, INK.glass, [d.edge, X, lo, 0], iso, { grow: DOWN });
    pair(solid, INK.glass, [d.edge, X, 0, hi], iso);
    // The creeping edge, thinner than the rest.
    const beak = (d.edge - SP) * 0.3;
    pair(solid, INK.glass, [d.edge - beak, d.edge, lo * 0.4, hi * 0.35, back, e], iso, { grow: [-1, 0, 0] });
    add(solid, NITRIDE, [-d.edge, d.edge, d.oxide * 0.2, d.oxide * 0.2 + d.gate * 0.35], mask, { until: strip, shrink: UP });
  } else {
    pair(solid, INK.body, [d.edge, X, -lower, 0], -9, { until: mask, shrink: UP });
    pair(solid, INK.glass, [d.edge, X, -lower, 0], iso);
  }
  if (cmos) add(solid, '#7a7f9c', [-d.edge, d.edge, -lower * 0.96, -e, back + e, e * 0.5], tune, { grow: DOWN });
  else if (f.logic === 'nmos') add(solid, '#6d9c8e', [-d.edge, d.edge, -d.junction * 0.3, -e, back + e, e * 0.5], tune, { grow: DOWN });

  // ---- insulator and gate ----
  const film = Math.max(d.oxide, d.gate * 0.03);
  const topY = d.gate;
  const pullAt = f.highK ? { until: pull, shrink: UP } : {};
  add(solid, '#d8f0ff', [-L, L, 0, film], ox, pullAt);
  pair(solid, '#d8f0ff', [L, d.edge, 0, film], ox, { until: cut, shrink: UP });
  add(solid, INK.gate, [-L, L, film, topY], blanket, pullAt);
  pair(solid, INK.gate, [L, X, grown ? d.iso * 0.45 : film, topY], blanket, { until: cut, shrink: UP });
  if (grown) pair(solid, INK.gate, [L, d.edge, film, d.iso * 0.45], blanket, { until: cut, shrink: UP });
  add(solid, RESIST, [-L, L, topY, topY * 1.35], cut - 0.9, { until: cut + 0.4, shrink: UP });
  if (f.spacer) {
    pair(solid, ink, [L * 0.9, d.edge, -d.tip, e, back + e, e], tips, { grow: DOWN });
    for (const [w, y0, y1] of [[1, 0, 0.36], [0.72, 0.36, 0.7], [0.4, 0.7, 0.96]]) pair(solid, INK.spacer, [L, L + f.spacer * w, y0 * topY, y1 * topY], wall, { grow: [1, 0, 0] });
  }
  pair(solid, f.strained ? '#e8924c' : ink, [f.spacer ? SP : L * 0.94, d.edge, -d.junction, f.strained ? d.gate * 0.06 : e * 2, back + e, e * 2], sd, { grow: f.strained ? UP : DOWN });
  const h = d.junction * 0.12;
  if (f.silicide) {
    pair(solid, INK.silicide, [SP, d.edge, -h * 0.5, h * 0.8 + (f.strained ? d.gate * 0.06 : 0), back + e, e * 3], sal, { grow: DOWN });
    if (!f.highK) add(solid, INK.silicide, [-L, L, topY, topY + h], sal);
  }
  if (f.highK) {
    const t = Math.min(L * 0.3, 2.6);
    add(solid, '#ffcf5a', [-L, L, 0, t], real);
    add(solid, INK.metalGate, [-L, L, t, topY], real);
    pair(solid, '#ffcf5a', [L - t, L, t, topY, back, e], real);
  }

  // ---- glass, contacts, wires ----
  const half = d.plug / 2;
  const [c0, c1] = [G / 2 - half, G / 2 + half];
  pair(glass, '#b8dcf0', [SP, X, grown ? 0 : 0, d.m0], ild);
  add(glass, '#b8dcf0', [-SP, SP, topY + h, d.m0], ild);
  const plug = old ? INK.aluminium : INK.tungsten;
  pair(solid, plug, [c0, c1, 0, d.m0, back * 0.7, back * 0.12], holes, { grow: UP });
  const wire = f.metal === 'copper' ? INK.copper : INK.aluminium;
  pair(solid, wire, [G / 2 - half * 1.5, X, d.m0, d.m1, back, back * 0.04], m1);
  return { steps, solid, glass, top: d.m1, x: X, back, wafer: buried ? [floor, -d.junction * 1.1] : [floor, -lower] };
}

/** A flat transistor going up layer by layer, in the order factories of its time did it. */
export const makeFlatFab = (slot: Slot): StageDef => {
  const { node } = slot;
  const d = dims(node);
  const r = recipe(slot);
  const { logic, stretch } = d.f;
  return {
    id: `${slot.chip}/fab`,
    parent: slot.parent,
    title: 'How a transistor was built',
    short: 'Being built',
    unit: 1e-9,
    size: d.size * 1.06,
    model: `flat-fab:${node.id}`,
    anchor: slot.anchor,
    focus: [0, d.gate * 0.55, r.back * 0.35],
    yaw: 0.5,
    pitch: 0.42,
    backdrop: ['#6a5212', '#1c1303'],
    story: `Every transistor on the chip is made at the same moment, layer by layer, across the whole wafer. Here is one ${logic === 'nmos' ? 'n-type' : 'p-type'} transistor, cut through the middle, in ${r.steps.length} steps typical of ${node.label} factories.${stretch > 1 ? ` Heights are stretched ${stretch} times.` : ''}`,
    facts: [['Gate length', `about ${len(node.gateLength)}`]],
    parts: [{ id: 'block', name: 'Wafer', boxes: [[0, (r.wafer[0] + r.wafer[1]) / 2, r.back / 2, r.x * (d.iso > d.cut ? 1 : 2), r.wafer[1] - r.wafer[0], -r.back]], note: 'The silicon everything is built on. The rest of it, about half a millimetre, is there for strength.' }],
    build: (kit) => playSteps(kit, r),
  };
};
