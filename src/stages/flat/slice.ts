import { tsl as t } from '../../engine/kit';
import type { Box, Part, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import type { Sym } from '../elements';
import { gateControl } from '../gate-control';
import { Atoms, type Matter } from '../matter';
import type { Slot } from '../nodes';
import { A } from '../shared';
import { dims, EDGE_FROM, len } from './dims';

const REACH = 27;
const [LOW, HIGH] = [-17, 23];
const D = A / Math.SQRT2;
const DEEP = D * 2;

/** Short gates fit in the view whole. For longer ones, look at the edge. */
const centreOf = (slot: Slot) => (slot.node.gateLength <= 48 ? 0 : slot.node.gateLength / 2);
export const flatSliceOrigin = (slot: Slot): Vec3 => (slot.node.gateLength >= EDGE_FROM ? [0, 0, -DEEP / 2] : [centreOf(slot), 0, -DEEP / 2]);

/** The centre of a unit cell just under the surface, lined up with the crystal drawn here. */
export const flatLattice = (slot: Slot): Vec3 => [centreOf(slot) ? -D * 14 : 0, -A * 1.5, 0];

export const makeFlatSlice = (slot: Slot): StageDef => {
  const { node } = slot;
  const { f, L, SP } = dims(node);
  const holes = f.logic === 'pmos';
  const ox = centreOf(slot);
  const drain: Matter = holes ? 'siB' : 'siN';
  const inView = f.oxide < HIGH - 3;
  const right = ox ? 0 : L;
  const reach = f.junction * 0.35 * 0.55;
  const tip = Math.min(-LOW, f.spacer ? f.junction * 0.35 : f.junction);
  const wall = right + (SP - L);
  const film = f.highK ? 2.5 : f.oxide;
  const box = (x0: number, x1: number, y0: number, y1: number): Box => [(x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, DEEP];
  const door = flatLattice(slot);
  const left = ox ? -REACH : -right;
  const under = Math.min(reach, right ? L * 0.35 : 9);
  const parts: Part[] = [
    { id: 'body', name: 'Silicon crystal', enter: `${slot.chip}/lattice`, boxes: [[door[0], door[1] - 1.6, 0, 9, 4.6, DEEP]], note: 'One flawless crystal, its rows of atoms running straight through the picture. The current flows in the top few layers. Go in to see how the atoms join.' },
    { id: 'oxide', name: 'Gate insulator', boxes: [box(left, right, 0, Math.min(film, HIGH))], note: f.highK ? 'A few atoms of glass, then hafnium oxide, the yellow and red layer. Hafnium oxide holds charge more strongly than glass, so it can be thicker and leak less.' : `Glass, ${len(f.oxide)} thick${f.oxide < 5 ? ', or about ' + Math.round(f.oxide / 0.3) + ' layers of molecules' : ''}. Its atoms have no pattern, yet it joins the crystal below almost without a fault.` },
    ...(inView ? [{ id: 'gate', name: 'Gate', boxes: [box(left, right, film, HIGH)], note: f.highK ? 'Titanium nitride sets the voltage at which the transistor turns on, and tungsten fills the rest. Real gates of this kind use several more films.' : 'Silicon again, but in many small crystals, each turned its own way. Its atoms line up within a grain and stop lining up at the boundary.' }] : []),
    { id: 'drain', name: holes ? 'Doped with boron' : 'Doped with arsenic', boxes: [box(Math.max(right - under, right - 9), REACH, -tip, -0.4)], note: `The start of the drain. In the drawing about one silicon atom in a hundred has been swapped for ${holes ? 'boron' : 'arsenic'}. The doping reaches slightly under the gate.` },
    ...(f.spacer ? [{ id: 'spacer', name: 'Spacer', boxes: [box(right, Math.min(REACH, wall), 0, HIGH)], note: 'Silicon nitride, an insulator that stands between the gate and the drain contact.' }] : []),
  ];
  return {
    id: `${slot.chip}/slice`,
    parent: slot.parent,
    title: 'Where glass meets crystal',
    short: 'Every atom',
    unit: 1e-9,
    size: 60,
    model: `flat-slice:${node.id}`,
    anchor: slot.anchor,
    yaw: 0.2,
    pitch: 0.12,
    backdrop: ['#1d3a78', '#050a1e'],
    mainChild: `${slot.chip}/lattice`,
    story: `${ox ? 'The edge of the gate' : 'The middle of the transistor'}, cut into a slice four atoms deep. Each dot is one atom, in the right place for its material. The neat rows below are the silicon crystal, and the jumble above is glass.${inView ? '' : ` The glass is ${len(f.oxide)} thick on this process, so the gate itself is far out of view above.`} Atoms of a 1971 chip and a new one are the same size. Only the number of them in each part has changed.`,
    facts: [['Slice', 'about 0.8 nm thick'], ['Silicon atoms', 'about 50 per nm³'], ['Atoms along this gate', `about ${(+((node.gateLength / D) * 2).toPrecision(2)).toLocaleString('en-US')}`]],
    parts,
    build(kit) {
      const charge = t.uniform(1);
      const atoms = new Atoms(kit.rand);
      const [z0, z1] = [-DEEP / 2, DEEP / 2];
      const fill = (m: Matter, x0: number, x1: number, y0: number, y1: number) => {
        const [a, b] = [Math.max(x0, -REACH), Math.min(x1, REACH)];
        const [c, e] = [Math.max(y0, LOW), Math.min(y1, HIGH)];
        if (b - a > 0.05 && e - c > 0.05) atoms.fill(m, a, b, c, e, z0, z1);
      };
      const sides: 1 | -1 = ox ? 1 : -1;
      const inner = right - under;
      fill('si', ox ? -REACH : -inner, inner, LOW, 0);
      const both = (m: Matter, x0: number, x1: number, y0: number, y1: number) => {
        fill(m, x0, x1, y0, y1);
        if (sides < 0) fill(m, -x1, -x0, y0, y1);
      };
      // Past the shallow tip the doping goes deep.
      both('si', inner, wall, LOW, -tip);
      both(drain, inner, wall, -tip, 0);
      both(drain, wall, REACH, LOW, f.silicide ? -3 : 0);
      const metal = ({ titanium: 'tisi2', cobalt: 'cosi2', nickel: 'nisi' } as const)[f.silicide ?? 'nickel'];
      if (f.silicide) both(metal, wall, REACH, -3, 0);
      if (f.highK) {
        fill('sio2', left, right, 0, 0.8);
        fill('hfo2', left, right, 0.8, 2.5);
        fill('tin', left, right, 2.5, 6);
        fill('w', left, right, 6, HIGH);
      } else {
        fill('sio2', left, right, 0, f.oxide);
        if (inView)
          for (let x = left; x < right - 0.1; ) {
            let w = 9 + kit.rand() * 8;
            if (right - x - w < 5) w = right - x;
            for (let y = f.oxide; y < HIGH - 0.1; ) {
              let h = 9 + kit.rand() * 14;
              if (HIGH - y - h < 5) h = HIGH - y;
              atoms.grain('poly', x, x + w, y, y + h, z0, z1, kit.rand() * Math.PI);
              y += h;
            }
            x += w;
          }
      }
      both('sin', right, wall, 0, HIGH);
      both('sio2', wall, REACH, 0, HIGH);
      atoms.addTo(kit, {
        jitter: 0.012,
        shade: (c, p) => {
          const lit = t.exp(p.y.add(1).abs().mul(-0.9)).mul(t.step(p.y, 0)).mul(t.step(left - 0.01, p.x)).mul(t.step(p.x, right));
          return c.add(t.color(holes ? '#ff9f5e' : '#3fd8ff').mul(lit).mul(charge).mul(0.6));
        },
      });
      const flow = kit.carriers([[0, -1.1, DEEP / 2 + 0.25, REACH * 2 - 2, 1.5, 0.3]], 70, { size: 0.42, color: holes ? '#ffc08a' : '#7df6ff' });
      const tell: ToggleControl = {
        id: 'show', kind: 'toggle', label: 'Show the current', value: true, set: (v) => (tell.value = v),
        readout: () => `${atoms.count.toLocaleString('en-US')} atoms drawn: ${(Object.entries(atoms.tally) as [Sym, number][]).sort((p, q) => q[1] - p[1]).filter(([, n]) => n > atoms.count * 0.005).slice(0, 3).map(([s, n]) => `${Math.round((n / atoms.count) * 100)}% ${s}`).join(', ')}${Object.keys(atoms.tally).length > 3 ? ' and others' : ''}.`,
      };
      const volts = gateControl('the surface', node.volts, holes);
      return {
        controls: [...volts.controls, tell],
        update(dt, time) {
          const { charge: q, current } = volts.step(dt, time);
          charge.value = q * q;
          flow.density.value = tell.value ? Math.sqrt(current) : 0;
          flow.phase.value += dt * (0.2 + 0.5 * Math.sqrt(current));
        },
      };
    },
  };
};
