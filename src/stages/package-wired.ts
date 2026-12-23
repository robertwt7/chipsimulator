import * as THREE from 'three/webgpu';
import { dieShade, tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Part, RangeControl, StageDef, Vec3 } from '../engine/types';
import type { Chip } from './chips';
import { roundedPlate } from './shared';

type Layer = 'lid' | 'wires' | 'die' | 'base' | 'contacts' | 'board';
const DIE = 0.5;

/** A package whose chip lies face up and is joined by wires as thin as a hair. */
export function makeWiredPackage(chip: Chip, anchor: Vec3): StageDef {
  const { wired = 'dip', ceramic = false, glass = false } = chip.package;
  const [w, d] = chip.pkg;
  const die = chip.dies[0];
  const S = Math.max(w, d);
  // The catalogue table is about 1.9 m across, and a stage may be at most 150 times smaller.
  const size = Math.max(14, S * 1.55, Math.max(die.w, die.d) * 1.42 * 1.95);
  const slim = wired === 'balls' || wired === 'leads';
  const base = slim ? 0.35 : 1.6;
  const cap = slim ? 0.6 : 1.3;
  const reach = wired === 'dip' ? 4.2 : wired === 'pins' ? 4 : wired === 'leads' ? 0.9 : 0.5;
  /** Height at which the wires land, a little below the top of the die. */
  const shelf = -0.15;
  const floor = -DIE - base;
  const board = floor - reach;
  const pitch = wired === 'dip' || wired === 'pins' ? 2.54 : wired === 'leads' ? 0.8 : 1;
  const cavity: [number, number] = [Math.min(w * 0.8, die.w + (ceramic ? 5 : 2.4)), Math.min(d * 0.86, die.d + (ceramic ? 5 : 2.4))];

  const away: Record<Layer, number> = { lid: 0.34, wires: 0.12, die: 0, base: -0.13, contacts: -0.13, board: -0.34 };
  const P = (layer: Layer, p: Part): Part & { layer: Layer } => ({ ...p, layer });
  const [bw, bd] = [die.w, die.d];
  const CONTACT = {
    dip: ['Pins', 'Two rows of metal legs, a tenth of an inch apart. They push through holes in the board and are soldered underneath.'],
    pins: ['Pins', 'A grid of gold-plated pins, a tenth of an inch apart, which slide into a socket so the chip can be replaced.'],
    leads: ['Leads', 'Fine legs bent outward, soldered flat onto the surface of the board.'],
    balls: ['Solder balls', 'Melted once to join the package to the board for good. Using the whole underside leaves room for many more connections than legs around the edge.'],
  }[wired];
  const parts = [
    P('die', { id: 'die', name: 'The die', enter: chip.id, boxes: [[die.x, -DIE / 2, die.z, bw, DIE, bd]], note: 'The piece of silicon that does the work, lying face up. Everything else here protects it and connects it.', facts: [['Size', `${+bw.toFixed(1)} × ${+bd.toFixed(1)} mm`], ['Thickness', 'about half a millimetre']] }),
    P('lid', { id: 'lid', name: glass ? 'Glass' : ceramic ? 'Lid' : 'Plastic cover', boxes: [ceramic ? [0, 0.5 + cap * 0.2, 0, cavity[0] * 1.14, 0.35, cavity[1] * 1.14] : [0, cap / 2, 0, w, cap, d]], note: glass ? 'A window that keeps dust off. One speck would show in every picture. The lens of the camera sits right above it.' : ceramic ? 'A plate of metal or ceramic, sealed on so that no moisture can reach the chip.' : 'Black plastic, melted and squeezed around the chip and its wires. It is mostly glass powder, so that it swells about as little as the silicon when it warms up.' }),
    P('wires', { id: 'wires', name: 'Bond wires', boxes: [[die.x, 0.2, die.z, Math.min(cavity[0], bw + 2.6), 0.5, Math.min(cavity[1], bd + 2.6)]], note: 'Gold or aluminium, about 25 µm thick, a third of a hair. A machine welds them one at a time from the pads on the chip to the package.' }),
    P('base', { id: 'base', name: ceramic ? 'Ceramic base' : wired === 'balls' ? 'Wiring board' : 'Metal frame', boxes: [[0, -DIE - base / 2, 0, w, base, d]], note: ceramic ? 'Layers of alumina, a very hard ceramic, with metal tracks baked in between. The chip sits in a hollow in the middle.' : wired === 'balls' ? 'A thin circuit board that carries each signal from the end of its wire to a solder ball below.' : 'Stamped from one sheet of metal. The chip is glued to the paddle in the middle, and the fingers around it become the legs.' }),
    P('contacts', { id: 'contacts', name: CONTACT[0], boxes: [wired === 'dip' ? [0, floor - reach / 2 + 0.6, d / 2 + 0.3, w * 0.94, reach, 0.6] : [0, floor - reach / 2, 0, w * (wired === 'leads' ? 1.12 : 0.94), reach, d * (wired === 'leads' ? 1.12 : 0.94)]], note: CONTACT[1] }),
    P('board', { id: 'board', name: 'Circuit board', boxes: [[0, board - 0.8, 0, w * 1.24, 1.6, Math.max(d * 1.24, d + 5)]], note: 'Copper tracks on glass fibre. It joins this chip to all the others.' }),
  ] as (Part & { layer: Layer })[];

  return {
    id: `${chip.id}/package`,
    parent: chip.parent ?? 'bench',
    title: `${chip.name}, opened up`,
    short: 'Package',
    unit: 1e-3,
    size,
    anchor,
    focus: [0, -S * 0.04, 0],
    yaw: 0.52,
    pitch: 0.62,
    backdrop: ['#3a4a5e', '#0c1118'],
    mainChild: chip.id,
    story: `The chip itself is the small piece of silicon in the middle. The rest of the package is there so that a person or a machine can pick it up, solder it down and connect to it. Slide to close it up or pull it apart. The package is typical for a chip of this age and kind, not traced from this one, and only some of the wires are drawn.`,
    facts: [['Package', `about ${Math.round(w)} × ${Math.round(d)} mm`]],
    parts,
    build(kit) {
      const groups = {} as Record<Layer, THREE.Group>;
      const layer = (k: Layer, fn: () => void) => (groups[k] = kit.group(fn));
      const body = ceramic ? { color: '#8d7f8c', rough: 0.75 } : { color: '#23262c', rough: 0.7 };
      const gold = { color: '#e8c05a', metal: 0.95, rough: 0.28 };
      const tin = { color: '#c9ced8', metal: 0.9, rough: 0.35 };

      layer('lid', () => {
        if (glass) kit.mesh(roundedPlate(ceramic ? cavity[0] * 1.14 : w, ceramic ? cavity[1] * 1.14 : d, 0.4, 0.35), { color: '#bfe3f2', metal: 0.1, rough: 0.05, opacity: 0.3, shadow: false }, [0, 0.35 + cap * 0.2, 0]);
        else if (ceramic) kit.mesh(roundedPlate(cavity[0] * 1.14, cavity[1] * 1.14, 0.5, 0.35), gold, [0, 0.35 + cap * 0.2, 0]);
        else {
          kit.mesh(roundedPlate(w, d, 0.4, cap - 0.45), body, [0, 0.45, 0]);
          kit.mesh(new THREE.CylinderGeometry(S * 0.02, S * 0.02, 0.05, 32), { color: '#3a3f48', rough: 0.9 }, [-w * 0.42, cap, d * 0.34]);
        }
      });
      layer('die', () => kit.boxes([{ p: [die.x, -DIE / 2, die.z], s: [bw, DIE, bd] }], { color: die.tint, metal: 0.8, rough: 0.3, edge: 0.4, shade: dieShade([0.9, 3, 9], 0.45) }));

      layer('base', () => {
        const [cw, cd] = cavity;
        const wall = 0.5;
        const ring = (y: number, h: number, a: number, b: number): BoxItem[] => [
          { p: [0, y, -(b + d) / 4], s: [w, h, (d - b) / 2] }, { p: [0, y, (b + d) / 4], s: [w, h, (d - b) / 2] },
          { p: [-(a + w) / 4, y, 0], s: [(w - a) / 2, h, b] }, { p: [(a + w) / 4, y, 0], s: [(w - a) / 2, h, b] },
        ].filter((x) => x.s[0] > 0.01 && x.s[2] > 0.01) as BoxItem[];
        if (wired === 'leads' || (wired === 'dip' && !ceramic)) {
          kit.boxes([{ p: [die.x, -DIE - 0.06, die.z], s: [bw + 0.8, 0.12, bd + 0.8] }], { ...tin, edge: 0.3 });
          kit.boxes([{ p: [0, -DIE - 0.12 - (base - 0.12) / 2, 0], s: [w, base - 0.12, d] }], { ...body, edge: 0.3 });
        } else {
          kit.boxes([{ p: [0, -DIE - base / 2, 0], s: [w, base, d] }], { ...(wired === 'balls' ? { color: '#2f7458', rough: 0.5 } : body), edge: 0.3 });
          kit.boxes([{ p: [die.x, -DIE + 0.01, die.z], s: [Math.min(cw, bw + 1), 0.03, Math.min(cd, bd + 1)] }], { ...gold, edge: 0 });
        }
        if (ceramic) kit.boxes([...ring(-DIE / 2 + 0.1, DIE - 0.3, cw - 1.6, cd - 1.6), ...ring(shelf + 0.25, wall, cw, cd)], { ...body, edge: 0.3 });
      });

      // Pads around the die, each with a wire arching out to the package.
      const count = Math.min(26, Math.max(4, Math.round(Math.max(bw, bd) / (S < 24 ? 0.45 : 0.6))));
      const far: Vec3[] = [];
      layer('wires', () => {
        const arcs: { a: Vec3; b: Vec3; r: number }[] = [];
        const shelves: BoxItem[] = [];
        const r = Math.max(0.0125, size * 0.0011);
        for (let side = 0; side < 4; side++)
          for (let i = 0; i < count; i++) {
            const u = (i + 0.5) / count - 0.5;
            const flip = side % 2 ? 1 : -1;
            const [nx, nz] = side < 2 ? [0, flip] : [flip, 0];
            const from: Vec3 = side < 2 ? [die.x + u * bw * 0.94, 0.02, die.z + nz * bd * 0.485] : [die.x + nx * bw * 0.485, 0.02, die.z + u * bd * 0.94];
            const out = Math.min(1.5, (side < 2 ? cavity[1] - bd : cavity[0] - bw) / 2 - 0.25);
            const to: Vec3 = [from[0] * (side < 2 ? 1.12 : 1) + nx * out, slim ? -DIE + 0.03 : shelf, from[2] * (side < 2 ? 1 : 1.12) + nz * out];
            let last = from;
            for (let k = 1; k <= 6; k++) {
              const q = k / 6;
              const lift = Math.sin(Math.min(1, q * 1.25) * Math.PI * 0.8) * 0.32;
              const p: Vec3 = [from[0] + (to[0] - from[0]) * q, from[1] + (to[1] - from[1]) * q + lift * (1 - q ** 4), from[2] + (to[2] - from[2]) * q];
              arcs.push({ a: last, b: p, r });
              last = p;
            }
            shelves.push({ p: [to[0] + nx * 0.25, to[1] - 0.02, to[2] + nz * 0.25], s: side < 2 ? [0.24, 0.05, 0.7] : [0.7, 0.05, 0.24] });
            far.push(to);
          }
        kit.rods(arcs, { ...gold, glow: t.color('#ffcf5a').mul(0.12) });
        kit.boxes(shelves, { ...(ceramic || wired === 'balls' ? gold : tin), edge: 0 });
      });

      layer('contacts', () => {
        const metal: BoxItem[] = [];
        const along = (len: number): number[] => Array.from({ length: Math.max(2, Math.floor(len / pitch)) }, (_, i) => i * pitch).map((v, _, all) => v - ((all.length - 1) / 2) * pitch);
        if (wired === 'dip')
          for (const x of along(w * 0.97)) for (const s of [-1, 1]) metal.push({ p: [x, -DIE + 0.1, s * (d / 2 + 0.25)], s: [1.3, 0.25, 0.7] }, { p: [x, -DIE - 0.75, s * (d / 2 + 0.55)], s: [1.3, 1.9, 0.25] }, { p: [x, floor - reach / 2 - 0.1, s * (d / 2 + 0.55)], s: [0.5, reach, 0.25] });
        else if (wired === 'leads')
          // Long memory packages have legs on two sides, square ones on all four.
          for (const [len, wide, turn] of ([[w, d, true], [d, w, false]] as const).slice(0, w > d * 1.5 ? 1 : 2))
            for (const q of along(len * 0.9)) for (const s of [-1, 1]) {
              const put = (u: number, y: number, su: number, sy: number): BoxItem => (turn ? { p: [q, y, s * u], s: [0.35, sy, su] } : { p: [s * u, y, q], s: [su, sy, 0.35] });
              metal.push(put(wide / 2 + 0.25, -DIE + 0.05, 0.6, 0.14), put(wide / 2 + 0.5, (-DIE + board) / 2 + 0.05, 0.14, -DIE - board + 0.1), put(wide / 2 + 0.85, board + 0.09, 0.7, 0.14));
            }
        if (metal.length) kit.boxes(metal, { ...tin, edge: 0.2 });
        else {
          const at: Vec3[] = [];
          // Pins leave the middle of a ceramic package free, under the chip.
          for (const x of along(w * 0.94)) for (const z of along(d * 0.94)) if (wired === 'balls' || Math.abs(x) > bw / 2 + 1 || Math.abs(z) > bd / 2 + 1) at.push([x, floor, z]);
          if (wired === 'pins') kit.rods(at.map(([x, y, z]) => ({ a: [x, y, z], b: [x, y - reach, z], r: 0.23 })), gold);
          else kit.balls(at.map(([x, y, z]) => ({ p: [x, y - reach / 2, z], r: 0.3, c: '#d8dde6' })), { metal: 0.8, rough: 0.3, detail: 3 });
        }
      });
      layer('board', () => {
        const bdp = Math.max(d * 1.24, d + 5);
        kit.boxes([{ p: [0, board - 0.8, 0], s: [w * 1.24, 1.6, bdp] }], { color: '#1d5a44', rough: 0.6, metal: 0.1, edge: 0.4 });
        // Tracks leaving each side of the package.
        const tracks: BoxItem[] = [];
        const n = Math.max(4, Math.round((w * 0.9) / pitch));
        for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
          const x = ((i + 0.5) / n - 0.5) * w * 0.92;
          tracks.push({ p: [x, board + 0.01, s * (bdp / 2 + d * 0.3) * 0.62], s: [Math.min(0.5, pitch * 0.3), 0.04, bdp * 0.5 - d * 0.32] });
        }
        kit.boxes(tracks.filter((b) => b.s[2] > 0), { color: '#c98a4c', metal: 0.7, rough: 0.4, edge: 0 });
      });

      const spots = far.filter((_, i) => i % 2 === 0);
      const reachY = t.uniform(0);
      kit.packets(spots.map((p) => (kit.rand() > 0.5 ? { a: [p[0], 0, p[2]] as Vec3, b: [p[0] * 1.02, 1, p[2] * 1.02] as Vec3, n: 2 } : { a: [p[0] * 1.02, 1, p[2] * 1.02] as Vec3, b: [p[0], 0, p[2]] as Vec3, n: 2 })), {
        size: S * 0.009, speed: 0.35, color: '#ffce6b', gain: 2.4,
        place: (p) => t.vec3(p.x, t.float(-DIE).sub(p.y.mul(reachY)), p.z),
      });

      let live = 0;
      let e = 0;
      let seen = -1;
      const apart: RangeControl = {
        id: 'apart', kind: 'range', label: 'Pull it apart', min: 0, max: 100, step: 1, value: 78,
        format: (v) => (v < 1 ? 'Closed' : `${Math.round(v)}%`),
        set: (v) => (apart.value = v),
      };
      const move = (k: Layer): Vec3 => [0, away[k] * S * e * (k === 'wires' ? 0.35 : 1), k === 'lid' ? -S * 0.42 * e : 0];
      const place = () => {
        e = live * live * (3 - 2 * live);
        for (const k of Object.keys(groups) as Layer[]) groups[k].position.set(...move(k));
        reachY.value = -board - DIE - away.board * S * e;
      };
      place();
      return {
        controls: [apart],
        moves: (p) => move((p as Part & { layer: Layer }).layer),
        update(dt, time) {
          if (time - seen > 1) live = 0;
          seen = time;
          live += (apart.value / 100 - live) * Math.min(1, dt * 2.2);
          place();
        },
      };
    },
  };
}
