import * as THREE from 'three/webgpu';
import { dieShade, hash21, lines, resolvable, tsl as t } from '../engine/kit';
import type { BoxItem, Kit } from '../engine/kit';
import type { Box, Part, RangeControl, StageDef, Vec3 } from '../engine/types';
import type { Chip } from './chips';
import { memoryOf } from './memory/stack';
import { roundedPlate } from './shared';

/** Heights in mm, measured down from the top of the die. */
const DIE = 0.5;
const BUMP = 0.075;
const BRIDGE = 0.1;
const FILM = 0.04; // one build-up layer
const CORE = 0.8;

type Layer = 'cover' | 'tim' | 'die' | 'bumps' | 'bridge' | 'upper' | 'core' | 'lower' | 'contacts' | 'board';

/** A chip's package, from the lid to the circuit board, which can be pulled apart. */
export function makePackage(chip: Chip, anchor: Vec3): StageDef {
  const { cover, mount, bridge, contacts } = chip.package;
  const [w, d] = chip.pkg;
  const S = Math.max(w, d);
  const main = chip.dies[0];
  const dieSize = Math.max(main.w, main.d) * 1.42;
  const small = S < 30;
  const memory = memoryOf(chip);
  const inside = `${chip.id}/memory`;
  const size = Math.max(S * 1.62, dieSize * 1.95);

  // Assembled heights, top of each layer.
  let y = -DIE;
  const Y: Record<string, number> = { bumps: y };
  y -= BUMP;
  if (bridge) {
    Y.bridge = y;
    y -= BRIDGE + 0.05;
  }
  Y.upper = y;
  y -= FILM * 4;
  Y.core = y;
  y -= CORE;
  Y.lower = y;
  y -= FILM * 4;
  Y.contacts = y;
  const ball = small ? 0.22 : 0.5;
  const pitch = small ? 0.4 : 1;
  const tall = mount === 'balls' ? ball * 0.8 : 0.12;
  y -= tall;
  Y.board = y;

  /** How far each layer travels when fully apart, as a share of the package width. */
  const away: Record<Layer, Vec3> = {
    cover: [0, 0.3, -0.62], tim: [0, 0.17, -0.02], die: [0, 0, 0], bumps: [0, -0.07, 0], bridge: [0, -0.15, 0],
    upper: [0, bridge ? -0.24 : -0.17, 0], core: [0, bridge ? -0.33 : -0.27, 0], lower: [0, bridge ? -0.41 : -0.36, 0],
    contacts: [0, bridge ? -0.49 : -0.45, 0], board: [0, bridge ? -0.58 : -0.55, 0],
  };
  const move = (k: Layer, e: number): Vec3 => away[k].map((v) => v * S * e) as Vec3;
  const plate = (top: number, h: number, inset = 1): Box => [0, top - h / 2, 0, w * inset, h, d * inset];
  const lidH = 3;
  const coverBox: Record<Chip['package']['cover'], Box | null> = {
    lid: [0, lidH / 2 + 0.2, 0, w * 0.92, lidH, d * 0.92],
    memory: [0, 0.45, 0, w * 0.96, 0.6, d * 0.96],
    frame: [0, -0.1, 0, w * 0.98, 0.9, d * 0.98],
    bare: null,
  };
  const cb = coverBox[cover];
  const P = (layer: Layer, p: Part): Part & { layer: Layer } => ({ ...p, layer });
  const parts = [
    P('die', { id: 'die', name: chip.dies.length - memory.length > 1 ? 'Main die' : 'The die', enter: chip.id, boxes: [[main.x, -DIE / 2, main.z, main.w, DIE, main.d]], note: 'The piece of silicon that does the work, and the only part most people mean by “chip”. It sits face down: the transistors are on the underside, about 10 µm thick with all their wiring. Everything above them is plain silicon that carries heat away. Go in and the picture turns over, so the wiring is on top.', facts: [['Size', `${main.w} × ${main.d} mm`], ['Thickness', 'under 1 mm']] }),
    ...(cb && cover === 'lid' ? [P('cover', { id: 'cover', name: 'Metal lid', boxes: [cb], note: 'Copper plated with nickel. It protects the silicon and spreads its heat to the cooler, which clamps on top.', facts: [['Thickness', 'about 3 mm']] })] : []),
    ...(cb && cover === 'memory' ? [P('cover', { id: 'cover', name: 'Main memory', boxes: [cb], note: 'In most phones the memory chips sit right on top of the processor in a package of their own, which saves board space and keeps the wires short. Some recent designs put it alongside instead. This view is typical, not traced from this phone.' })] : []),
    ...(cb && cover === 'frame' ? [P('cover', { id: 'cover', name: 'Stiffener', boxes: [cb], note: 'A metal frame that keeps a package this large from bending as it heats up. The die is left bare so the cooler can touch it.' })] : []),
    ...(cover === 'lid' ? [P('tim', { id: 'tim', name: 'Thermal solder', boxes: [[main.x, 0.1, main.z, main.w, 0.2, main.d]], note: 'A thin layer of soft metal, usually indium, that fills the last gaps between silicon and lid. Air trapped there would act like a blanket.' })] : []),
    ...(memory.length > 3 ? [P('die', { id: 'hbm', name: 'Memory stacks', enter: inside, boxes: memory.map((m) => [m.x, -DIE / 2, m.z, m.w, DIE, m.d] as Box), note: 'High-bandwidth memory: thin memory chips stacked on top of one another and joined by thousands of wires that run straight down through the silicon. Go in to take one apart.' })]
      : memory.length ? [P('die', { id: 'dram', name: 'Memory', enter: inside, boxes: memory.map((m) => [m.x, -DIE / 2, m.z, m.w, DIE, m.d] as Box), note: 'The computer’s main memory, in the same package as the processor so the wires stay short. Go in to see how a bit is kept.' })] : []),
    P('bumps', { id: 'bumps', name: 'Solder bumps', boxes: [[main.x, Y.bumps - BUMP / 2, main.z, main.w, BUMP, main.d]], note: 'The die is joined to the package by thousands of tiny solder bumps spread over its whole face. Most of them carry power: a big chip draws more than a hundred amperes.', facts: [['Height', 'about 75 µm, a human hair'], ['Spacing', 'about 0.13 mm']] }),
    ...(bridge ? [P('bridge', { id: 'bridge', name: bridge === 'interposer' ? 'Interposer' : 'Base tile', boxes: [plate(Y.bridge, BRIDGE, 0.86)], note: bridge === 'interposer' ? 'A sheet of wiring almost as fine as a chip’s own. It lets the processor talk to its memory over thousands of short wires at once, far more than a circuit board could hold.' : 'A slab of silicon under all the dies. It carries the signals between them as if they were one chip.' })] : []),
    P('upper', { id: 'upper', name: 'Build-up layers', boxes: [plate(Y.upper, FILM * 4)], note: 'Films of plastic with copper wiring on each. They fan the closely spaced bumps out to connections far enough apart for a circuit board.', facts: [['One layer', 'about 0.03 to 0.04 mm']] }),
    P('core', { id: 'core', name: 'Core', boxes: [plate(Y.core, CORE)], note: 'Glass cloth set in resin, drilled and lined with copper. It keeps the package flat.' }),
    P('lower', { id: 'lower', name: 'More build-up layers', label: false, boxes: [plate(Y.lower, FILM * 4)], note: 'The same number of layers again underneath. Matching the two sides stops the package from curling when it warms up.' }),
    P('contacts', { id: 'contacts', name: mount === 'balls' ? 'Solder balls' : 'Contact pads', boxes: [plate(Y.contacts, tall)], note: mount === 'balls' ? 'Melted once to join the package to the board for good.' : 'Flat gold-plated pads. They press on springs in the socket, so the chip can be swapped.', facts: contacts ? [['Count', contacts]] : undefined }),
    P('board', { id: 'board', name: mount === 'pads' ? 'Socket and board' : 'Circuit board', boxes: [[0, Y.board - 0.8, 0, w * 1.24, 1.6, d * 1.24]], note: 'Copper and glass fibre in many layers. From here power comes in and signals go out to the rest of the machine.' }),
  ] as (Part & { layer: Layer })[];

  return {
    id: `${chip.id}/package`,
    parent: chip.parent ?? 'bench',
    title: `${chip.name}, taken apart`,
    short: 'Package',
    unit: 1e-3,
    size,
    anchor,
    focus: [0, -S * 0.08, 0],
    yaw: 0.52,
    pitch: 0.46,
    backdrop: ['#3a4a5e', '#0c1118'],
    mainChild: chip.id,
    story: `What you can hold in your hand is mostly packaging. The silicon is one thin slab in the middle. Everything around it feeds in power, carries signals out and takes heat away. Slide to put it together or pull it apart. The layers are at true thickness and the order is right, but the details are typical of this kind of package, not traced from this one.`,
    facts: [['Package', `about ${w} × ${d} mm`], ...(chip.dies.length > 1 ? [['Pieces of silicon', String(chip.dies.length)] as [string, string]] : [])],
    parts,
    *build(kit) {
      const groups = {} as Record<Layer, THREE.Group>;
      const layer = (k: Layer, fn: () => void) => (groups[k] = kit.group(fn));
      const traces = (scale: number, color: string) => (b: any) => {
        // Copper tracks fanning out from the die, bent at 45 degrees like real ones.
        const p = t.positionLocal.xz.mul(scale);
        const ax = t.abs(p.x);
        const az = t.abs(p.y);
        const c = t.select(ax.greaterThan(az), p.y.add(ax.mul(0.35).mul(t.sign(p.y))), p.x.add(az.mul(0.35).mul(t.sign(p.x))));
        // Tracks run in bundles, and each one breaks off where it dives to another layer.
        const out = t.max(ax, az);
        const side = t.select(ax.greaterThan(az), t.sign(p.x), t.sign(p.y).mul(3));
        const track = t.floor(c.add(0.5));
        const bundle = t.step(0.3, hash21(t.vec2(t.floor(track.div(7)), side)));
        const stretch = t.floor(out.add(hash21(t.vec2(track, side)).mul(14)).div(14));
        const on = bundle.mul(t.step(0.3, hash21(t.vec2(track, stretch.add(side.mul(31)))))).mul(t.step(0.5, t.normalLocal.y));
        // From far away the tracks blend into an even tint.
        return t.mix(b, t.color(color), t.mix(t.float(0.16), lines(c, 0.12).mul(on).mul(0.85), resolvable(c)));
      };

      if (cb)
        layer('cover', () => {
          if (cover === 'lid') {
            const metal = { color: '#c6ccd6', metal: 0.92, rough: 0.34 };
            kit.mesh(roundedPlate(cb[3] * 0.9, cb[5] * 0.9, S * 0.03, lidH - 1.2), metal, [0, 1.4, 0]);
            kit.mesh(roundedPlate(cb[3], cb[5], S * 0.03, 1), metal, [0, 0.4, 0]);
            const [a, b] = [cb[3] / 2 - 1.4, cb[5] / 2 - 1.4];
            const legs: BoxItem[] = [[0, -b, a * 2 + 2.8, 2.4], [0, b, a * 2 + 2.8, 2.4], [-a, 0, 2.4, b * 2], [a, 0, 2.4, b * 2]].map(([x, z, sx, sz]) => ({ p: [x, -0.15, z], s: [sx * 0.97, 1.15, sz * 0.97] }));
            kit.boxes(legs, { ...metal, edge: 0.15 });
          } else if (cover === 'memory') {
            kit.mesh(roundedPlate(cb[3], cb[5], 0.3, 0.5), { color: '#20242c', rough: 0.75 }, [0, 0.24, 0]);
            kit.boxes([{ p: [0, 0.18, 0], s: [cb[3], 0.12, cb[5]] }], { color: '#2f6b4a', rough: 0.6 });
            dots(kit, rim(w * 0.92, d * 0.92, 0.4, 2), 0.1, 0.02, '#d5dae2');
          } else {
            const [a, b] = [cb[3] / 2 - S * 0.03, cb[5] / 2 - S * 0.03];
            const t0 = S * 0.06;
            kit.boxes(([[0, -b, a * 2 + t0, t0], [0, b, a * 2 + t0, t0], [-a, 0, t0, b * 2 - t0], [a, 0, t0, b * 2 - t0]] as number[][]).map(([x, z, sx, sz]) => ({ p: [x, -0.1, z] as Vec3, s: [sx, 0.9, sz] as Vec3 })), { color: '#c9b27c', metal: 0.9, rough: 0.35, edge: 0.2 });
          }
        });
      yield;
      if (cover === 'lid') layer('tim', () => kit.boxes(chip.dies.map((x) => ({ p: [x.x, 0.1, x.z] as Vec3, s: [x.w, 0.2, x.d] as Vec3 })), { color: '#dfe4ee', metal: 0.95, rough: 0.42 }));

      yield;
      layer('die', () => {
        const compute = chip.dies.filter((x) => !memory.includes(x));
        kit.boxes(compute.map((x) => ({ p: [x.x, -DIE / 2, x.z] as Vec3, s: [x.w, DIE, x.d] as Vec3, c: x.tint })), { metal: 0.85, rough: 0.28, edge: 0.4, shade: dieShade([0.5, 1.8, 5], 0.45), glow: t.color('#ffb45a').mul(t.sin(kit.time.mul(1.3).add(t.attribute('aSeed', 'float').mul(9))).mul(0.5).add(0.5)).mul(0.07) });
        if (memory.length > 3) {
          // Stacks of thin dies on a base die.
          const slices = 8;
          const h = DIE / (slices + 1);
          kit.boxes(memory.flatMap((m) => Array.from({ length: slices + 1 }, (_, i) => ({ p: [m.x, -DIE + h * (i + 0.5), m.z] as Vec3, s: [m.w * (i ? 0.96 : 1), h * 0.8, m.d * (i ? 0.96 : 1)] as Vec3, c: i ? '#4a5468' : '#7a6a9c' }))), { metal: 0.5, rough: 0.4, edge: 0.5 });
        } else if (memory.length) kit.boxes(memory.map((m) => ({ p: [m.x, -DIE / 2 + 0.1, m.z] as Vec3, s: [m.w, DIE + 0.2, m.d] as Vec3 })), { color: '#262a33', rough: 0.7 });
      });

      yield;
      layer('bumps', () => {
        const at: Vec3[] = [];
        const step = Math.max(0.13, S / 260);
        for (const x of chip.dies)
          for (let i = step / 2; i < x.w; i += step) for (let j = step / 2; j < x.d; j += step) at.push([x.x - x.w / 2 + i, Y.bumps - BUMP / 2, x.z - x.d / 2 + j]);
        dots(kit, at, step * 0.33, 0, '#e4e8f0');
      });

      yield;
      if (bridge)
        layer('bridge', () => {
          kit.boxes([{ p: [0, Y.bridge - BRIDGE / 2, 0], s: [w * 0.86, BRIDGE, d * 0.86] }], { color: '#3c4a78', metal: 0.7, rough: 0.35, shade: traces(1.6, '#e8a860'), edge: 0.5 });
          const routes = chip.dies.slice(1).flatMap((m) =>
            Array.from({ length: 6 }, (_, i) => {
              const z = m.z + ((i + 0.5) / 6 - 0.5) * m.d * 0.8;
              const x = m.x + (Math.abs(m.x - main.x) > 1 ? -Math.sign(m.x - main.x) * m.w * 0.3 : ((i + 0.5) / 6 - 0.5) * m.w);
              const to: Vec3 = Math.abs(m.x - main.x) > 1 ? [main.x + Math.sign(m.x - main.x) * main.w * 0.35, Y.bridge + S * 0.004, z] : [x, Y.bridge + S * 0.004, main.z + Math.sign(m.z - main.z) * main.d * 0.3];
              const from: Vec3 = [x, Y.bridge + S * 0.004, z];
              return kit.rand() > 0.4 ? { a: from, b: to, n: 3 } : { a: to, b: from, n: 3 };
            }),
          );
          kit.packets(routes, { size: S * 0.007, speed: S * 0.12, color: '#ffd98a' });
        });

      yield;
      const fans: ((e: number) => void)[] = [];
      const films = (top: number, k: Layer) =>
        layer(k, () => {
          const gap = S * 0.018;
          for (let i = 0; i < 4; i++) {
            const g = kit.group(() => kit.boxes([{ p: [0, top - FILM * (i + 0.5), 0], s: [w, FILM, d] }], { color: i % 2 ? '#25604a' : '#2f7458', rough: 0.45, metal: 0.2, shade: traces(small ? 5 - i : 2.2 - i * 0.35, '#e9a660'), edge: 0.6 }));
            fans.push((e) => (g.position.y = -i * gap * e));
          }
        });
      films(Y.upper, 'upper');
      yield;
      layer('core', () => {
        kit.boxes([{ p: [0, Y.core - CORE / 2, 0], s: [w, CORE, d] }], {
          color: '#b9a662', rough: 0.7, edge: 0.4,
          // Woven glass cloth, with a grid of plated holes.
          shade: (b) => {
            const p = t.positionLocal.xz.mul(small ? 3 : 1);
            const weave = t.max(lines(p.x.mul(3), 0.25), lines(p.y.mul(3), 0.25)).mul(0.16);
            const hole = t.smoothstep(0.24, 0.2, t.length(t.fract(p).sub(0.5)));
            return t.mix(b.mul(t.oneMinus(weave)), t.color('#e89a4c'), hole.mul(0.9));
          },
        });
      });
      yield;
      films(Y.lower, 'lower');
      yield;
      layer('contacts', () => {
        const at: Vec3[] = [];
        const keep = Math.max(pitch, S / 60);
        for (let x = -w / 2 + keep; x < w / 2 - keep * 0.5; x += keep) for (let z = -d / 2 + keep; z < d / 2 - keep * 0.5; z += keep) at.push([x, Y.contacts - tall / 2, z]);
        if (mount === 'balls') dots(kit, at, keep * 0.32, 0, '#d8dde6');
        else kit.boxes(at.map((p) => ({ p, s: [keep * 0.62, tall, keep * 0.8] as Vec3 })), { color: '#f0c860', metal: 0.95, rough: 0.25, edge: 0 });
      });
      yield;
      layer('board', () => {
        kit.boxes([{ p: [0, Y.board - 0.8, 0], s: [w * 1.24, 1.6, d * 1.24] }], { color: '#173a52', rough: 0.55, metal: 0.2, shade: traces(small ? 2.4 : 1, '#4f93ad'), edge: 0.4 });
        const bits: BoxItem[] = [];
        for (let i = 0; i < 46; i++) {
          const side = i % 4;
          const u = (kit.rand() - 0.5) * 1.16;
          const v = 0.56 + kit.rand() * 0.04;
          const [x, z] = side < 2 ? [u * w, (side ? v : -v) * d] : [(side === 2 ? v : -v) * w, u * d];
          const k = S * (0.008 + kit.rand() * 0.01);
          bits.push({ p: [x, Y.board + k * 0.4, z], s: side < 2 ? [k * 1.8, k * 0.8, k] : [k, k * 0.8, k * 1.8], c: kit.rand() > 0.4 ? '#c9a27a' : '#22262e' });
        }
        kit.boxes(bits, { rough: 0.5, edge: 0.3 });
      });

      yield;
      // Power and signals climbing from the board to the die, whatever the spacing.
      const reach = t.uniform(0);
      const columns = Array.from({ length: 60 }, () => {
        const x = main.x + (kit.rand() - 0.5) * main.w * 0.9;
        const z = main.z + (kit.rand() - 0.5) * main.d * 0.9;
        const lo: Vec3 = [x + (x - main.x) * 0.9, 1, z + (z - main.z) * 0.9];
        const hi: Vec3 = [x, 0, z];
        return kit.rand() > 0.35 ? { a: lo, b: hi, n: 3 } : { a: hi, b: lo, n: 3 };
      });
      kit.packets(columns, {
        size: S * 0.0065, speed: 0.22, color: '#ffce6b', gain: 2.4,
        // `y` runs from 0 at the die to 1 at the board. Paths fan out in the build-up layers.
        place: (p) => t.vec3(p.x, t.float(-DIE).sub(p.y.mul(reach)), p.z),
      });

      let live = 0;
      let seen = -1;
      const apart: RangeControl = {
        id: 'apart', kind: 'range', label: 'Pull it apart', min: 0, max: 100, step: 1, value: 78,
        format: (v) => (v < 1 ? 'Assembled' : `${Math.round(v)}%`),
        set: (v) => (apart.value = v),
      };
      const place = () => {
        const e = live * live * (3 - 2 * live);
        for (const k of Object.keys(groups) as Layer[]) groups[k].position.set(...move(k, e));
        fans.forEach((f) => f(e));
        reach.value = -Y.board - DIE + S * -away.board[1] * e;
        return e;
      };
      let e = place();
      return {
        controls: [apart],
        moves: (p) => move((p as Part & { layer: Layer }).layer, e),
        update(dt, time) {
          if (time - seen > 1) live = 0; // comes apart again each time you arrive
          seen = time;
          live += (apart.value / 100 - live) * Math.min(1, dt * 2.2);
          e = place();
        },
      };
    },
  };
}

/** Small round solder joints. */
function dots(kit: Kit, at: Vec3[], r: number, wobble: number, color: string) {
  const pos = new Float32Array(at.length * 4);
  const col = new Uint8Array(at.length * 4);
  const c = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  at.forEach((p, i) => {
    pos.set([p[0], p[1] + wobble, p[2], r], i * 4);
    col.set([...c, kit.rand() * 255], i * 4);
  });
  kit.atoms(pos, col);
}
function rim(w: number, d: number, step: number, rows: number): Vec3[] {
  const out: Vec3[] = [];
  for (let x = -w / 2; x <= w / 2; x += step) for (let z = -d / 2; z <= d / 2; z += step) if (Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)) < rows * step) out.push([x, 0.02, z]);
  return out;
}
