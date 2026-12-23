import { tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, Part, StageDef, Vec3 } from '../engine/types';
import { INK, len, span } from './flat/dims';
import type { Node, Slot } from './nodes';

interface Floor {
  id: string;
  name: string;
  note: string;
  /** True thickness, nm. */
  th: number;
  /** Set for wiring: distance from one wire to the next. */
  pitch?: number;
  color: string;
  kind: 'wire' | 'via' | 'solid' | 'devices';
  label?: boolean;
}

/** Intel 4, the most fully published modern stack. The third to eighth from last are interpolated. */
const MODERN = [30, 50, 45, 50, 45, 60, 60, 84, 84, 98, 98, 130, 130, 160, 160, 280, 1080, 4000];
/** Giant wires are flatter than fine ones: thickness as a share of their spacing. */
const GIANT = 0.6;
/** Earlier FinFET processes had fewer floors. */
const modern = (node: Node) => MODERN.filter((_, k) => (node.metal > 60 ? ![2, 4, 6, 8, 10, 12, 13, 14].includes(k) : node.metal > 45 ? ![4, 8, 10, 12, 14].includes(k) : true));

/** Intel 18A keeps 15 floors in front and moves power to six behind. Only the first is published. */
const FRONT_18A = [32, 50, 45, 50, 45, 60, 60, 84, 84, 98, 98, 130, 130, 160, 280];
const BACK_18A = [160, 160, 200, 900, 2000, 4000];

const COPPER = ['#c9684f', '#d8745c', '#dd7f56', '#e28a50', '#e6964c', '#e9a24c', '#ecae50', '#efba5a', '#f2c86a', '#f6d680'];
const ALU = ['#aab4c2', '#bec6d1', '#d2d8e0', '#e6eaf0'];

function job(k: number, n: number, back: boolean) {
  if (back) return 'Carries power in from behind. With the supply out of the way, the wires in front are free for signals.';
  if (k === 0) return 'Joins the transistors inside a gate to each other.';
  if (k < 3) return 'Joins one gate to its neighbours. Wires this fine resist current, so signals do not stay on them for long.';
  if (k < n * 0.55) return 'Carries signals between blocks of logic, tens of micrometres apart.';
  if (k < n - 2) return 'Carries signals across a core, and the clock that keeps everything in step.';
  return 'Brings power in from the solder above, and carries the longest signals. Thick metal wastes less of it as heat.';
}

/** Height of the transistor layer, nm. */
export const gateHeight = ({ flat, kind, finH, sheetY }: Node) => (flat ? flat.gateH : kind === 'finfet' ? (finH ?? 50) + 20 : sheetY[sheetY.length - 1] + 15);
/** How tall the plugs down to the transistors are, as a share of that. */
export const CONTACT = 1.1;
/** Spacing and thickness of every floor of wires in front of the transistors, lowest first, nm. */
export function wiringOf(node: Node): [pitch: number, th: number][] {
  if (node.flat) return node.flat.stack;
  return (node.backPower ? FRONT_18A : modern(node)).map((p, k) => {
    // Coarser processes push the fine lower floors out. The upper ones were coarse already, and the giant ones stay as they are.
    const v = p > 900 ? p : Math.round(p * Math.max(1, k < 5 ? node.metal / 30 : 1 + (node.metal / 30 - 1) * 0.5));
    return [k === 0 ? node.metal : v, v * (v > 900 ? GIANT : 1)];
  });
}

/** Every layer of the finished chip, bottom to top, and the height of the transistor layer in the list. */
function floorsOf(node: Node): { floors: Floor[]; base: number } {
  const { flat } = node;
  const back = !!node.backPower;
  const alu = flat?.metal === 'aluminium';
  const pitches = wiringOf(node);
  const ink = (k: number, n: number) => (alu ? ALU[Math.min(ALU.length - 1, k)] : COPPER[Math.round((k / Math.max(1, n - 1)) * (COPPER.length - 1))]);
  const metal = alu ? 'Aluminium' : 'Copper';
  const wiring = (list: [number, number][], behind: boolean): Floor[] => list.flatMap(([pitch, th], k): Floor[] => {
    const n = list.length;
    const name = behind ? `Back metal ${k + 1}` : `Metal ${k + 1}`;
    const wire: Floor = { id: `${behind ? 'b' : 'm'}${k + 1}`, name, note: `${job(k, n, behind)} ${metal}, running ${k % 2 ? 'across' : 'along'} the chip.`, th, pitch, color: ink(k, n), kind: 'wire', label: behind ? k === n - 1 : k === 0 || k === n - 1 || k === Math.round(n * 0.5) };
    return k === n - 1 ? [wire] : [wire, { id: `${behind ? 'bv' : 'v'}${k + 1}`, name: `Plugs, ${behind ? 'back ' : ''}${k + 1} to ${k + 2}`, note: 'Short upright pieces of metal that join one floor to the next, set in glass.', th: th * 0.9, pitch: list[k + 1][0], color: '#fff0d0', kind: 'via', label: false }];
  });
  const gate = gateHeight(node);
  const devices: Floor[] = [
    { id: 'devices', name: 'Transistors', note: 'The only layer that computes. Everything else on this page is here to feed it, connect it or protect it.', th: gate, pitch: node.gatePitch, color: '#8b7fc0', kind: 'devices' },
    { id: 'contacts', name: 'Contacts', note: `Plugs that reach down to each gate, source and drain. ${alu && node.nm >= 1000 ? 'On this process the aluminium itself fills them.' : 'Tungsten is usual, because it fills narrow holes well.'}`, th: gate * CONTACT, pitch: node.gatePitch, color: INK.tungsten, kind: 'via', label: false },
  ];
  const front = wiring(pitches, false);
  const thick = Math.max(...pitches.map(([, th]) => th));
  const seal: Floor = { id: 'seal', name: 'Seal', note: 'Glass and silicon nitride that keep out water and salt, which would eat the metal.', th: thick * 0.35, color: '#6fb7a8', kind: 'solid' };
  const pad: Floor = { id: 'pad', name: alu && node.nm >= 250 ? 'Bond pad' : 'Aluminium pad', note: `Where the outside world connects, through a gap in the seal. ${node.nm >= 250 ? 'A wire about 25 µm thick is welded here.' : 'A solder bump sits here, about 75 µm tall, many times the height of everything on this page.'}`, th: Math.max(thick * 0.35, 700), color: '#dfe3ea', kind: 'solid' };
  const total = front.reduce((s, f) => s + f.th, 0);
  if (!back) {
    const wafer: Floor = { id: 'wafer', name: 'Silicon wafer', note: 'One perfect crystal. It is more than half a millimetre thick to begin with, and most of it does nothing but give the chip strength, so only the top is drawn.', th: Math.max(total * 0.12, 500), color: INK.body, kind: 'solid' };
    return { floors: [wafer, ...devices, ...front, seal, pad], base: 1 };
  }
  const behind = wiring(BACK_18A.map((p): [number, number] => [p, p * (p > 900 ? GIANT : 1)]), true).reverse();
  const film: Floor = { id: 'film', name: 'Last of the silicon', note: 'The wafer was ground and etched away from behind until almost nothing was left, so that power could come through it.', th: 150, pitch: node.gatePitch * 2, color: INK.body, kind: 'via', label: false };
  const carrier: Floor = { id: 'carrier', name: 'Carrier wafer', note: 'A second, blank piece of silicon glued over the front to hold everything together while the back was being worked on. It stays, and only its lower face is drawn.', th: 500, color: INK.body, kind: 'solid' };
  return { floors: [pad, seal, ...behind, film, ...devices, ...front, carrier], base: 3 + behind.length };
}

/** Whether a process has enough floors to be worth a page of its own. */
export const hasFloors = (node: Node) => !node.flat || node.flat.stack.length > 2;
const COLUMN = 0.3;
export function floorsShape(node: Node) {
  const { floors, base } = floorsOf(node);
  const T = floors.reduce((s, f) => s + f.th, 0);
  const below = floors.slice(0, base).reduce((s, f) => s + f.th, 0);
  return { T, below, side: T * COLUMN, size: T * 1.42 };
}

/** A core sample through the whole chip, once at true thickness and once with every layer opened out. */
export const makeFloors = (slot: Slot): StageDef => {
  const { node } = slot;
  const { floors, base } = floorsOf(node);
  const { T, size } = floorsShape(node);
  const n = floors.length;
  const W = T * COLUMN;
  const [xt, xe] = [-T * 0.3, T * 0.24];
  const wide = W * 1.25;
  // Wires get more room than the plugs between them.
  const share = floors.map((f) => (f.kind === 'via' ? 0.55 : f.kind === 'solid' ? 1.25 : 1));
  const all = share.reduce((a, b) => a + b, 0);
  let [a, b] = [-T / 2, -T / 2];
  const rows = floors.map((f, i) => {
    const row = { f, true0: a, true1: a + f.th, even0: b, even1: b + (T * share[i]) / all };
    a = row.true1;
    b = row.even1;
    return row;
  });
  const wires = floors.filter((f) => f.kind === 'wire');
  const parts: Part[] = rows.map(({ f, true0, true1, even0, even1 }) => ({
    id: f.id, name: f.name, note: f.note, label: f.label,
    boxes: [[xe, (even0 + even1) / 2, 0, wide, even1 - even0, wide], [xt, (true0 + true1) / 2, 0, W, true1 - true0, W]] as Box[],
    facts: [['Thickness', `about ${len(f.th)}`], ...(f.kind === 'wire' ? [['Wire to wire', `about ${len(f.pitch!)}`] as [string, string]] : [])],
  }));
  const back = !!node.backPower;
  return {
    id: `${slot.chip}/floors`, parent: slot.parent, anchor: slot.anchor,
    title: 'Every layer, bottom to top', short: 'Every layer',
    unit: 1e-9, size, model: `floors:${node.id}`, focus: [0, 0, 0], yaw: 0.5, pitch: 0.24, backdrop: ['#5a3a34', '#140b0c'],
    story: `Two views of the same core sample. On the left everything is to scale: the transistors are the thin line near the ${back ? 'middle' : 'bottom'}, and nearly all the height is wiring. On the right each layer is opened out so that you can see it, and the wires are drawn further apart than they are.${back ? ' This process brings power in from behind, so there is metal on both sides of the transistors.' : ''} ${node.flat ? 'The wiring follows published figures for this process where they exist.' : 'The spacings follow what Intel has published for its own processes, adjusted to this one. Thicknesses are typical.'}`,
    facts: [['Floors of wiring', String(wires.length)], ['Whole stack', `about ${len(+rows.filter((r) => r.f.kind !== 'solid').reduce((s, r) => s + r.f.th, 0).toPrecision(2))}`], ['Transistors take up', `about ${Math.max(0.1, +((floors[base].th / T) * 100).toPrecision(1))}% of the height shown`]],
    parts,
    build(kit) {
      const metal: BoxItem[] = [];
      const plugs: BoxItem[] = [];
      const solid: BoxItem[] = [];
      const glass: BoxItem[] = [];
      const gates: BoxItem[] = [];
      const column = (x: number, w: number, y0: number, y1: number, { f }: (typeof rows)[number], i: number, most: number) => {
        if (f.kind === 'solid') {
          const inset = f.id === 'pad' ? 0.22 : 0;
          solid.push(span(x - w / 2 + w * inset, x + w / 2 - w * inset, y0, y1, -w / 2 + w * inset, w / 2 - w * inset, f.color));
          return;
        }
        glass.push(span(x - w / 2, x + w / 2, y0, y1, -w / 2, w / 2));
        const count = Math.max(2, Math.min(most, Math.round(w / f.pitch!)));
        const p = w / count;
        const h = y1 - y0;
        // Slightly proud of the glass, so that the cut ends show on the faces.
        const e = w * 0.004;
        if (f.kind === 'via') {
          const across = Math.min(count, 9);
          for (let q = 0; q < across; q++) for (const z of [0, 1, 2, 3, 4, 5, 6]) {
            if (z && kit.rand() > 0.45) continue;
            const s = (w / across) * 0.32;
            const [px, pz] = [x + ((q + 0.5) / across - 0.5) * w, w / 2 - s / 2 + e - (z * w) / 7];
            plugs.push(span(px - s / 2, px + s / 2, y0, y1, pz - s / 2, pz + s / 2, f.color));
          }
          return;
        }
        const alongX = f.kind === 'devices' ? false : i % 4 < 2;
        for (let q = 0; q < count; q++) {
          const c = ((q + 0.5) / count - 0.5) * w;
          const [lo, hi] = [c - p * 0.27, c + p * 0.27];
          const box = alongX ? span(x - w / 2 - e, x + w / 2 + e, y0 + h * 0.08, y1 - h * 0.08, lo, hi, f.color) : span(x + lo, x + hi, y0 + h * 0.08, y1 - h * 0.08, -w / 2 - e, w / 2 + e, f.color);
          (f.kind === 'devices' ? gates : metal).push(box);
        }
      };
      rows.forEach((r, i) => {
        column(xt, W, r.true0, r.true1, r, i, 24);
        column(xe, wide, r.even0, r.even1, r, i, 16);
      });
      const seed = t.attribute('aSeed', 'float');
      const dim = t.attribute('aDim', 'vec3');
      const p = t.positionLocal;
      const along = t.mix(p.z, p.x, t.step(dim.z, dim.x));
      const f = t.fract(along.div(W * 1.6).sub(kit.time.mul(seed.mul(0.3).add(0.2))).add(seed.mul(17)));
      kit.boxes(metal, { metal: 0.92, rough: 0.3, edge: 0.15, glow: t.color('#ffce6b').mul(t.smoothstep(0.88, 1, f)).mul(1.8) });
      kit.boxes(plugs, { metal: 0.85, rough: 0.35, edge: 0 });
      kit.boxes(gates, { metal: 0.4, rough: 0.4, edge: 0.2, glow: t.color('#c060ff').mul(0.5) });
      kit.boxes(solid, { metal: 0.35, rough: 0.45, edge: 0.4 });
      kit.boxes(glass, { color: INK.glass, opacity: 0.13, edge: 0.5 });
      // Threads that tie each layer on the left to the same layer on the right.
      const z = W / 2;
      kit.rods(rows.flatMap((r) => (r.f.kind === 'via' ? [] : [{ a: [xt + W / 2, (r.true0 + r.true1) / 2, z] as Vec3, b: [xe - wide / 2, (r.even0 + r.even1) / 2, wide / 2] as Vec3, r: T * 0.0011, c: r.f.color }])), { rough: 0.6, glow: t.color('#ffffff').mul(0.08) });
      const [lo, hi] = [rows[base].even1, back ? rows[1].even0 : rows[n - 1].even0];
      kit.packets(Array.from({ length: 16 }, () => {
        const [x, zz] = [xe + (kit.rand() - 0.5) * wide * 0.9, wide * (0.51 + kit.rand() * 0.015)];
        return { a: [x, hi, zz] as Vec3, b: [x, lo, zz] as Vec3, n: 4 };
      }), { size: T * 0.007, speed: T * 0.12, color: '#ffe08a' });
    },
  };
};
