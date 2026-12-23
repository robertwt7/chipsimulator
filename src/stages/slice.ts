import { tsl as t } from '../engine/kit';
import type { Box, Part, StageDef, ToggleControl, Vec3 } from '../engine/types';
import type { Sym } from './elements';
import { gateControl } from './gate-control';
import { Atoms, type Matter } from './matter';
import type { Slot } from './nodes';
import { A, finHeight, gaa } from './shared';

/** x0, x1, y0, y1 in the transistor's own nanometres. */
type Rect = [kind: Matter, x0: number, x1: number, y0: number, y1: number];

const IL = 0.8;
const HK = 1.7;
const TIN = 2.6;
/** Two crystal repeats deep: four sheets of atoms. */
const DEEP = (A / Math.SQRT2) * 2;
const REACH = 27;

/** Origin of this stage inside the transistor: a point in the middle of the channel. */
export const sliceOrigin = (slot: Slot): Vec3 => (slot.node.kind === 'finfet' ? [0, finHeight(slot.node) * 0.6, slot.node.finPitch / 2] : [0, gaa(slot.node).sheetY[1], 0]);

function cuts(slot: Slot) {
  const { node } = slot;
  const fin = node.kind === 'finfet';
  const L = node.gateLength / 2;
  const g = gaa(node);
  const SP = L + g.spacer;
  const top = fin ? finHeight(node) : g.epiTop - 2;
  const gateTop = fin ? finHeight(node) + 12 : g.gateTop;
  const along: Rect[] = [];
  const across: Rect[] = [];
  const both = (kind: Matter, x0: number, x1: number, y0: number, y1: number) => along.push([kind, x0, x1, y0, y1], [kind, -x1, -x0, y0, y1]);

  // ---- along the current: source, gate, drain ----
  along.push(['si', -REACH, REACH, -9, fin ? 3 : 0]);
  if (!fin) along.push(['sio2', -REACH, REACH, 0, 3]);
  const plug = SP + 5;
  both('siP', SP, plug, 3, top);
  both('siP', plug, REACH, 3, top - 11);
  both('tisi2', plug, REACH, top - 11, top - 8);
  both('w', plug, REACH, top - 8, gateTop + 4);
  both('sin', SP, plug, top, gateTop + 4);
  if (fin) {
    along.push(['si', -SP, SP, 3, top], ['sio2', -L, L, top, top + IL], ['hfo2', -L, L, top + IL, top + IL + HK]);
    along.push(['tin', -L, L, top + IL + HK, top + IL + HK + TIN], ['w', -L + 2, L - 2, top + IL + HK + TIN, gateTop]);
    both('tin', L - 2, L, top + IL + HK + TIN, gateTop);
    both('spacer', L, SP, top, gateTop + 4);
  } else {
    const h = g.thickness / 2;
    let floor = 3;
    for (const y of g.sheetY) {
      along.push(['si', -SP, SP, y - h, y + h]);
      along.push(['sio2', -L, L, y - h - IL, y - h], ['sio2', -L, L, y + h, y + h + IL]);
      along.push(['hfo2', -L, L, y - h - IL - HK, y - h - IL], ['hfo2', -L, L, y + h + IL, y + h + IL + HK]);
      // Between sheets the gap is so tight that the work-function metal fills it completely.
      along.push(['tin', -L + HK, L - HK, floor, y - h - IL - HK]);
      both('hfo2', L - HK, L, floor, y - h - IL - HK);
      both('spacer', L, SP, floor === 3 ? 3 : floor - IL - HK, y - h);
      floor = y + h + IL + HK;
    }
    both('spacer', L, SP, floor - IL - HK, gateTop + 4);
    both('hfo2', L - HK, L, floor, gateTop);
    along.push(['tin', -L + HK, L - HK, floor, floor + TIN], ['w', -L + HK + TIN, L - HK - TIN, floor + TIN, gateTop]);
    both('tin', L - HK - TIN, L - HK, floor + TIN, gateTop);
  }
  along.push(['sin', -L, L, gateTop, gateTop + 4]);

  // ---- across the gate: the current now runs toward you ----
  const ring = (cx: number, cy: number, w: number, h: number, th: number, kind: Matter, bottom = true) => {
    across.push([kind, cx - w - th, cx - w, bottom ? cy - h - th : cy - h, cy + h + th], [kind, cx + w, cx + w + th, bottom ? cy - h - th : cy - h, cy + h + th], [kind, cx - w, cx + w, cy + h, cy + h + th]);
    if (bottom) across.push([kind, cx - w, cx + w, cy - h - th, cy - h]);
  };
  if (fin) {
    const w = node.body / 2;
    const FLOOR = 3;
    const out = w + IL + HK + TIN;
    const centres = [0, -node.finPitch, node.finPitch].filter((c) => Math.abs(c) - w < REACH);
    for (const c of centres) {
      across.push(['si', c - w, c + w, -9, top]);
      const mid = (FLOOR + top) / 2;
      const half = (top - FLOOR) / 2;
      ring(c, mid, w, half, IL, 'sio2', false);
      ring(c, mid, w + IL, half + IL, HK, 'hfo2', false);
      ring(c, mid, w + IL + HK, half + IL + HK, TIN, 'tin', false);
    }
    const edges = centres.sort((a, b) => a - b);
    let x = -REACH;
    for (const c of [...edges, Infinity]) {
      if (Math.min(REACH, c - out) > x) across.push(['w', x, Math.min(REACH, c - out), FLOOR, gateTop]);
      if (Math.min(REACH, c - w) > (x === -REACH ? x : x - out + w)) across.push(['sio2', x === -REACH ? x : x - out + w, Math.min(REACH, c - w), -9, FLOOR]);
      if (c < Infinity) across.push(['w', c - out, c + out, top + IL + HK + TIN, gateTop]);
      x = c + out;
    }
  } else {
    const W = 15;
    const h = g.thickness / 2;
    const out = W + IL + HK;
    across.push(['si', -W - 1, W + 1, -9, 0], ['sio2', -REACH, -W - 1, -9, 3], ['sio2', W + 1, REACH, -9, 3], ['sio2', -W - 1, W + 1, 0, 3]);
    let floor = 3;
    for (const y of g.sheetY) {
      across.push(['si', -W, W, y - h, y + h]);
      ring(0, y, W, h, IL, 'sio2');
      ring(0, y, W + IL, h + IL, HK, 'hfo2');
      across.push(['tin', -out, out, floor, y - h - IL - HK]);
      floor = y + h + IL + HK;
    }
    across.push(['tin', -out - TIN, -out, 3, floor + TIN], ['tin', out, out + TIN, 3, floor + TIN], ['tin', -out, out, floor, floor + TIN]);
    across.push(['w', -REACH, -out - TIN, 3, gateTop], ['w', out + TIN, REACH, 3, gateTop], ['w', -out - TIN, out + TIN, floor + TIN, gateTop]);
  }
  return { along, across, top, gateTop, L, SP, plug, g };
}

/** One transistor sliced open, with every atom of the slice drawn. */
export const makeSlice = (slot: Slot): StageDef => {
  const { node } = slot;
  const fin = node.kind === 'finfet';
  const { along, across, top, gateTop, L, SP, plug, g } = cuts(slot);
  const [, oy] = sliceOrigin(slot);
  const b = (x0: number, x1: number, y0: number, y1: number): Box => [(x0 + x1) / 2, (y0 + y1) / 2 - oy, 0, x1 - x0, y1 - y0, DEEP];
  const h = g.thickness / 2;
  const W = 15;
  const w = node.body / 2;
  const y1 = g.sheetY[1];
  const last = g.sheetY[g.sheetY.length - 1];
  const thing = fin ? 'fin' : 'sheet';
  const door: Box = fin ? b(-w, w, oy - 12, oy + 12) : b(-L, L, y1 - h, y1 + h);
  const P = (view: 'along' | 'across' | 'both', p: Part): Part & { view: string } => ({ ...p, view });
  const parts = [
    P('both', { id: 'body', name: fin ? 'Silicon fin' : 'Silicon sheet', enter: `${slot.chip}/channel`, boxes: [door], note: `The channel. Look along the crystal and its atoms line up in pairs, just as they do in a real electron microscope image. Go in to stand next to them.` }),
    P('along', { id: 'source', name: 'Source', boxes: [b(-REACH, -SP, 3, top - 11)], note: 'Silicon grown with about one atom in twenty swapped for phosphorus, the orange ones. Each brings a spare electron.' }),
    P('along', { id: 'drain', name: 'Drain', boxes: [b(SP, REACH, 3, top - 11)], note: 'The same material as the source. Which end is which depends only on the wiring.' }),
    P('along', { id: 'plug', name: 'Contact', boxes: [b(plug, REACH, top - 8, gateTop + 4), b(-REACH, -plug, top - 8, gateTop + 4)], note: 'A tungsten plug that carries the current up to the wiring.' }),
    P('along', { id: 'silicide', name: 'Silicide', boxes: [b(plug, REACH, top - 11, top - 8), b(-REACH, -plug, top - 11, top - 8)], note: 'Titanium joined with silicon, about 3 nm thick. Without it, metal and silicon would meet with a high resistance, a large share of all the resistance in the transistor.' }),
    P('along', { id: 'spacer', name: 'Spacer', boxes: fin ? [b(-SP, -L, top, gateTop), b(L, SP, top, gateTop)] : [b(-SP, -L, last + h, gateTop), b(L, SP, last + h, gateTop)], note: 'An insulator with some carbon mixed in, about 5 nm wide. It keeps the gate and the source apart.' }),
    P('along', { id: 'oxide', name: 'Gate insulator', boxes: fin ? [b(-L, L, top, top + IL + HK)] : [b(-L, L, last + h, last + h + IL + HK)], note: 'First a few atoms of glass, then hafnium oxide, the yellow and red layer. Together about 2.5 nm.' }),
    P('both', { id: 'fill', name: 'Tungsten', boxes: fin ? [b(-L + 2, L - 2, top + 6, gateTop)] : [b(-L + HK + TIN, L - HK - TIN, last + h + IL + HK + TIN, gateTop)], note: 'Fills the rest of the gate and carries the signal along it.' }),
    P('across', { id: 'wrap', name: 'Work-function metal', boxes: fin ? [b(w + IL + HK, w + IL + HK + TIN, 3, top)] : [b(W + IL + HK, W + IL + HK + TIN, 3, last + h + IL + HK + TIN)], note: `Titanium nitride. The type and thickness of this film set the voltage at which the transistor turns on.${fin ? '' : ' It has to flow in between the sheets, through a gap about 5 nm high.'}` }),
    P('across', { id: 'insulator', name: 'Gate insulator', boxes: fin ? [b(-w - IL - HK, w + IL + HK, top, top + IL + HK)] : [b(-W - IL - HK, W + IL + HK, last + h, last + h + IL + HK)], note: fin ? 'It covers the two sides and the top of the fin. The bottom is out of reach.' : 'It covers every sheet on all four sides. This closed loop is what “gate-all-around” means.' }),
    P('along', { id: 'sub', name: fin ? 'Wafer' : 'Insulating floor', boxes: [fin ? b(-REACH, REACH, -9, 0) : b(-REACH, REACH, 0, 3)], note: fin ? 'The fin and the wafer below it are the same piece of crystal.' : 'Keeps current from sneaking through the wafer below. The wafer itself continues down for about half a millimetre.' }),
  ] as (Part & { view: string })[];
  return {
    id: `${slot.chip}/slice`,
    parent: slot.parent,
    title: 'Every atom in the slice',
    short: 'Every atom',
    unit: 1e-9,
    size: 60,
    model: `slice:${node.id}`,
    anchor: slot.anchor,
    yaw: 0.2,
    pitch: 0.12,
    backdrop: ['#1d3a78', '#050a1e'],
    mainChild: `${slot.chip}/channel`,
    story:
      `The transistor again, cut through the middle into a slice four atoms deep. Each dot is one atom, in the right place for its material: neat rows are crystals, and the scattered layers are glasses with no order at all. Tint shows the layer: silicon is blue in the ${thing} and green in the source and drain. Turn the cut around to see the gate from its end.`,
    facts: [['Slice', 'about 0.8 nm thick'], ['Silicon atoms', 'about 50 per nm³'], ['Gate insulator', 'about 2.5 nm']],
    parts,
    build(kit) {
      const charge = t.uniform(1);
      const make = (rects: Rect[], turned: boolean) => {
        const atoms = new Atoms(kit.rand);
        for (const [kind, x0, x1, ya, yb] of rects) if (Math.max(x0, -REACH) < Math.min(x1, REACH)) atoms.fill(kind, Math.max(x0, -REACH), Math.min(x1, REACH), ya - oy, yb - oy, -DEEP / 2, DEEP / 2);
        const sprite = atoms.addTo(kit, {
          jitter: 0.012,
          // Electrons crowd close under the gate insulator, so that is where the silicon lights up.
          shade: (c, p) => {
            const y = p.y.add(oy);
            const edge = fin
              ? turned
                ? t.exp(t.float(w).sub(t.abs(p.x)).sub(1).abs().mul(-1.1)).mul(t.step(t.abs(p.x), w)).mul(t.step(3, y)).mul(t.step(y, top))
                : t.exp(t.float(top).sub(y).sub(1).abs().mul(-1.1)).mul(t.step(y, top)).mul(t.step(t.abs(p.x), SP))
              : g.sheetY
                  .map((s) => t.exp(t.float(h).sub(t.abs(y.sub(s))).sub(1).abs().mul(-1.1)).mul(t.step(t.abs(y.sub(s)), h)))
                  .reduce((q: any, v: any) => q.add(v))
                  .mul(t.step(t.abs(p.x), turned ? W : SP));
            return c.add(t.color('#3fd8ff').mul(edge).mul(charge).mul(0.55));
          },
        });
        return { sprite, count: atoms.count, tally: atoms.tally };
      };
      const A1 = make(along, false);
      const A2 = make(across, true);
      A2.sprite.visible = false;

      const lanes: Box[] = fin ? [[0, 3, 0, REACH * 2 - 4, (top - 8) * 0.9, 0.3]] : g.sheetY.map((y) => [0, y - oy, 0, REACH * 2 - 6, g.thickness - 1.6, 0.3]);
      const flow = kit.carriers(lanes.map(([x, y, , sx, sy, sz]) => [x, y, DEEP / 2 + 0.25, sx, sy, sz]), fin ? 90 : 42, { size: 0.42, color: '#7df6ff' });
      const cut: ToggleControl = {
        id: 'cut', kind: 'toggle', label: 'Cut across the gate', value: false,
        set: (v) => (cut.value = v),
        readout: () => {
          const { count, tally } = cut.value ? A2 : A1;
          const top3 = (Object.entries(tally) as [Sym, number][]).sort((p, q) => q[1] - p[1]).slice(0, 3).map(([s, n]) => `${Math.round((n / count) * 100)}% ${s}`);
          return `${count.toLocaleString('en-US')} atoms drawn: ${top3.join(', ')} and others.`;
        },
      };
      const volts = gateControl(fin ? 'the fin' : 'all the sheets', node.volts);
      return {
        controls: [cut, ...volts.controls],
        hides: (p) => (p as Part & { view: string }).view === (cut.value ? 'along' : 'across'),
        update(dt, time) {
          const { charge: q, current } = volts.step(dt, time);
          charge.value = q * q;
          A1.sprite.visible = !cut.value;
          A2.sprite.visible = cut.value;
          flow.density.value = cut.value ? 0 : Math.sqrt(current);
          flow.phase.value += dt * (0.2 + 0.5 * Math.sqrt(current));
        },
      };
    },
  };
};
