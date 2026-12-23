import * as THREE from 'three/webgpu';
import type { BoxItem } from '../../engine/kit';
import { tsl as t } from '../../engine/kit';
import type { Box, ChoiceControl, Part, RangeControl, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import { hit, span } from '../flat/dims';
import { familiar } from '../familiar';
import { caught, COLOURS, DEPTH, filterOf, stopsAt } from './light';
import { FILTER, type Sensor } from './pixels';

/** Thickness of the silicon that catches light, µm. */
const SILICON = 3;
const GLOW: Vec3[] = [[1, 0.2, 0.12], [0.25, 1, 0.3], [0.25, 0.5, 1]];
const PACKETS = 110;
const [ROWS, PERIOD] = [2, 7];

/** A few pixels, cut open at the front. Heights and widths are to scale, in µm. */
export function makePixel(slot: { chip: string; parent: string; anchor: Vec3 }, s: Sensor, inside: string): { stage: StageDef; door: Vec3 } {
  const p = s.um;
  const cols = Math.min(8, Math.max(3, Math.round(6.5 / p)));
  const [W, D] = [cols * p, ROWS * p];
  const front = s.lit === 'front';
  const gate = Math.min(0.35, p * 0.22);
  // From the bottom up. Lit from behind, the wires lie under the silicon; otherwise on top of it.
  const base = front ? 1 : 0.8;
  const wires = 1.5;
  const y0 = front ? base : base + 0.35 + wires;
  const y1 = y0 + SILICON;
  const f0 = front ? y1 + wires + 0.3 : y1 + 0.08;
  const f1 = f0 + 0.5;
  const dome = Math.min(1.1, p * 0.36);
  const top = f1 + dome;
  const size = Math.max(W * 1.75, top * 2.05);
  const [cx, cz] = [(i: number) => (i + 0.5) * p - W / 2, (j: number) => (j + 0.5) * p - D / 2];
  const wall = Math.min(0.14, p * 0.12);
  /** The side of the silicon that carries the transistors. */
  const face = front ? y1 : y0;
  const out = front ? 1 : -1;
  const colour = (i: number, j: number) => filterOf(Math.floor(i / s.bin), Math.floor(j / s.bin));
  const each = <T>(fn: (i: number, j: number) => T): T[] => Array.from({ length: cols * ROWS }, (_, k) => fn(k % cols, Math.floor(k / cols)));
  const well = (i: number, j: number): BoxItem => span(cx(i) - p * 0.36, cx(i) + p * 0.3, front ? y1 - 2.4 : y0 + 0.12, front ? y1 - 0.12 : y1 - 0.25, cz(j) - p * 0.36, cz(j) + p * 0.36);
  const tall = 0.13;
  const step = (z0: number, z1: number, x0: number, x1: number, i: number, j: number): BoxItem => span(cx(i) + x0 * p, cx(i) + x1 * p, Math.min(face, face + out * tall), Math.max(face, face + out * tall), cz(j) + z0 * p, cz(j) + z1 * p);
  const transfer = (i: number, j: number) => step(-0.2, 0.42, 0.3 - gate / p / 2, 0.3 + gate / p / 2, i, j);
  const helpers = (i: number, j: number) => [-0.36, -0.12, 0.12].map((x) => step(-0.46, -0.3, x - 0.06, x + 0.06, i, j));
  const drain = (i: number, j: number): BoxItem => span(cx(i) + 0.38 * p, cx(i) + 0.49 * p, Math.min(face, face - out * 0.25), Math.max(face, face - out * 0.25), cz(j) - 0.1 * p, cz(j) + 0.42 * p);
  const wireAt = front ? y1 + 0.35 : base + 0.4;
  /** On top of the silicon the wires have to keep to the edges of the pixels. */
  const metal: BoxItem[] = [0, 1, 2].flatMap((k) => {
    const [a, b] = [wireAt + k * 0.45, wireAt + k * 0.45 + 0.2];
    const t2 = front ? p * 0.16 : p * 0.14;
    if (k % 2) return Array.from({ length: ROWS + (front ? 1 : 3) }, (_, j) => span(-W / 2, W / 2, a, b, front ? -D / 2 + j * p - t2 / 2 : -D / 2 + ((j + 0.5) / (ROWS + 3)) * D - t2 / 2, front ? -D / 2 + j * p + t2 / 2 : -D / 2 + ((j + 0.5) / (ROWS + 3)) * D + t2 / 2));
    const n = front ? cols + 1 : cols * 3;
    return Array.from({ length: n }, (_, i) => { const x = front ? -W / 2 + i * p : -W / 2 + ((i + 0.5) / n) * W; return span(x - t2 / 2, x + t2 / 2, a, b, -D / 2, D / 2); });
  });
  const middle = Math.floor(cols / 2);
  const door = helpers(middle, ROWS - 1)[1];
  const lenses: Box = [0, f1 + dome / 2, 0, W, dome, D];
  const thing = familiar(size * 1e-6, 1e-6, [W * 0.5 + size * 0.05, 0, D * 0.9]);
  const parts: Part[] = [
    { id: 'lens', name: 'Tiny lenses', boxes: [lenses], note: 'One for each pixel, made by melting a square of clear plastic until it rounds itself. They bend light away from the edges, where it would be lost.' },
    { id: 'filter', name: 'Colour filters', boxes: [[0, (f0 + f1) / 2, 0, W, f1 - f0, D]], note: 'Coloured layers about half a micrometre thick. Two thirds of the light ends here, because each lets only its own colour through.' },
    { id: 'well', name: 'Photodiode', boxes: each((i, j) => hit(well(i, j))).reverse(), note: 'Silicon with a little phosphorus added. Light knocks electrons loose, and they gather here. The rest of the silicon is left clear so that you can see in.' },
    { id: 'wall', name: 'Walls', boxes: [[-W / 2, (y0 + y1) / 2, 0, wall * 2, SILICON, D]], note: front ? 'The silicon between one pixel and the next. Light that slants across here ends up in the wrong pixel.' : 'Trenches cut between the pixels and filled with glass. Light bounces off them instead of slipping into the pixel next door.' },
    { id: 'gate', name: 'Transfer gate', boxes: [hit(transfer(middle - 1, ROWS - 1)), hit(transfer(middle, ROWS - 1))], note: 'A transistor that acts as a door. When it opens, all the electrons run to the small spot beside it, to be counted.' },
    { id: 'help', name: 'Transistors', enter: inside, boxes: each((i, j) => helpers(i, j).map(hit)).flat().sort((a) => (a[0] === door.p[0] && a[2] === door.p[2] ? -1 : 0)), note: `One empties the spot, one turns the charge into a voltage strong enough to travel, and one connects it to the wire for its column.${front ? '' : ' They hang upside down, because the chip was turned over so that its wires would not be in the way of the light.'}` },
    { id: 'metal', name: 'Wires', boxes: [[0, wireAt + 0.55, 0, W, 1.1, D]], note: front ? 'They have to keep clear of the light, which is why the chip was later turned over.' : 'Below the silicon, out of the way of the light.' },
    { id: 'base', name: front ? 'Silicon' : s.lit === 'stacked' ? 'Second chip' : 'Support', boxes: [[0, base / 2, 0, W, base, D]], note: front ? 'The rest of the wafer, hundreds of micrometres thick. Only its top is drawn.' : s.lit === 'stacked' ? 'A separate chip with the circuits that read, count and tidy up the picture. The two were made on different wafers and pressed together. Only its top is drawn.' : 'The light-catching silicon is too thin to hold itself up, so it is glued to a plain wafer. Only its top is drawn.' },
    thing.part,
  ];
  const stage: StageDef = {
    id: `${slot.chip}/pixel`, parent: slot.parent, anchor: slot.anchor,
    title: 'Inside the pixels', short: 'Pixel',
    unit: 1e-6, size, focus: [0, top * 0.5, 0], yaw: 0.42, pitch: 0.3, backdrop: ['#27507a', '#071420'], alone: true,
    mainChild: inside, model: `pixel:${p}:${s.bin}:${s.lit}`,
    story: `Light comes in from above in packets. Each falls through a lens and a filter, and ends somewhere in the silicon, where it knocks one electron loose. The electrons wait until a transistor opens the way, and then they are counted. ${front ? 'This older kind is lit from the front, so the light has to find its way between the wires.' : 'This kind is lit from behind: the chip is turned over and ground thin, so that no wires are in the way.'} The layers are drawn at typical sizes, not measured from this chip.`,
    facts: [['Pixel', `${p} µm wide`], ['Silicon that catches light', `about ${SILICON} µm`], ['A 0.8 µm pixel holds', 'about 6,000 electrons']],
    parts,
    build(kit) {
      thing.draw(kit);
      kit.boxes([span(-W / 2, W / 2, 0, base, -D / 2, D / 2)], { color: front ? '#53606e' : s.lit === 'stacked' ? '#4a5a86' : '#53606e', metal: 0.4, rough: 0.5 });
      if (!front) kit.boxes([span(-W / 2, W / 2, base, base + 0.1, -D / 2, D / 2)], { color: '#d99a5b', metal: 0.7, rough: 0.35 });
      kit.boxes(metal, { color: '#e0935a', metal: 0.9, rough: 0.3 });
      const sides: BoxItem[] = [...Array.from({ length: cols + 1 }, (_, i) => span(-W / 2 + i * p - wall / 2, -W / 2 + i * p + wall / 2, y0, y1, -D / 2, D / 2)), ...Array.from({ length: ROWS }, (_, j) => span(-W / 2, W / 2, y0, y1, -D / 2 + j * p - wall / 2, -D / 2 + j * p + wall / 2))];
      kit.boxes(sides, { color: front ? '#6f7f95' : '#a9d4e6', metal: 0.1, rough: 0.2, opacity: 0.28, shadow: false });
      // Only the two back faces and the floor of each photodiode, so that its inside can be seen.
      const pad = Math.min(0.05, p * 0.05);
      kit.boxes(each((i, j) => { const { p: [x, y, z], s: [sx, sy, sz] } = well(i, j); return [
        { p: [x, y, z - sz / 2] as Vec3, s: [sx, sy, pad] as Vec3 }, { p: [x - sx / 2, y, z] as Vec3, s: [pad, sy, sz] as Vec3 }, { p: [x, y - sy / 2, z] as Vec3, s: [sx, pad, sz] as Vec3 },
      ]; }).flat(), { color: '#7f78c9', metal: 0.2, rough: 0.5, opacity: 0.55, shadow: false });
      const pulse = t.uniform(0);
      kit.boxes(each(transfer), { color: '#d84f5f', metal: 0.4, rough: 0.4, glow: t.color('#ff8a6a').mul(pulse).mul(1.6) });
      kit.boxes(each(helpers).flat(), { color: '#d8a13f', metal: 0.4, rough: 0.4, glow: t.color('#ffd27a').mul(pulse).mul(0.7) });
      kit.boxes(each(drain), { color: '#5ec6b0', metal: 0.3, rough: 0.4, glow: t.color('#7affe0').mul(pulse).mul(0.8) });
      kit.boxes(each((i, j) => ({ ...span(cx(i) - p * 0.47, cx(i) + p * 0.47, f0, f1, cz(j) - p * 0.47, cz(j) + p * 0.47), c: FILTER[colour(i, j)] })), { metal: 0, rough: 0.25, opacity: 0.8 });
      const shown = t.uniform(1);
      const lens = kit.balls(each((i, j) => ({ p: [cx(i), f1, cz(j)] as Vec3, r: p * 0.49, c: '#dff1ff' })), { rough: 0.06, metal: 0, opacity: 0.4, shadow: false, detail: 4 });
      const pl = t.positionLocal;
      (lens.material as { positionNode?: unknown }).positionNode = t.vec3(pl.x, t.max(pl.y.sub(f1), 0).mul(dome / (p * 0.49)).mul(shown).add(f1), pl.z);

      // Packets of light, and the electrons they turn into.
      const place = Array.from({ length: PACKETS }, () => new THREE.Vector4(0, 0, 0, 0));
      const tone = place.map(() => new THREE.Vector4(1, 1, 1, 1));
      const [where, look] = [t.uniformArray(place, 'vec4'), t.uniformArray(tone, 'vec4')];
      const me = t.int(t.instanceIndex);
      const tint = t.vertexStage(look.element(me));
      const dots = kit.balls(place.map(() => ({ p: [0, 0, 0] as Vec3, r: 1, c: '#101010' })), { detail: 2, shadow: false, rough: 0.4, glow: tint.xyz.mul(1.5) });
      dots.frustumCulled = false;
      const w = where.element(me);
      (dots.material as { positionNode?: unknown }).positionNode = t.positionGeometry.mul(t.vec3(w.w, w.w.mul(look.element(me).w), w.w)).add(w.xyz);

      type Way = 'fall' | 'gather' | 'wait' | 'leave';
      interface Bit { way: Way | null; i: number; j: number; k: number; end: number; x: number; z: number; goal: Vec3 }
      const bits: Bit[] = place.map(() => ({ way: null, i: 0, j: 0, k: 0, end: 0, x: 0, z: 0, goal: [0, 0, 0] }));
      const counts = new Uint16Array(cols * ROWS);
      const last = [0, 0, 0];
      const tally = { came: 0, filter: 0, edge: 0, deep: 0, got: 0 };
      let [clock, owed] = [0, 0];
      const R = Math.max(0.035, p * 0.045);
      const start = top + size * 0.16;

      const mix: ChoiceControl = {
        id: 'mix', kind: 'choice', label: 'Colour of the light', options: [{ label: 'White' }, { label: 'Red', color: FILTER[0] }, { label: 'Green', color: FILTER[1] }, { label: 'Blue', color: FILTER[2] }], value: 0,
        set: (v) => { mix.value = v; clear(); },
        readout: () => (mix.value ? `${COLOURS[mix.value - 1][0].toUpperCase()}${COLOURS[mix.value - 1].slice(1)} light goes ${DEPTH[mix.value - 1] < 1 ? 'less than a micrometre' : `a few micrometres`} deep. ${SILICON} µm of silicon catches ${caught(mix.value - 1, SILICON) > 0.99 ? 'nearly all' : `about ${Math.round(caught(mix.value - 1, SILICON) * 100)}%`} of it.` : 'A mixture of all colours. Each pixel keeps only its own.'),
      };
      const rate: RangeControl = { id: 'rate', kind: 'range', label: 'Brightness', min: 2, max: 40, step: 1, value: 18, format: (v) => (v < 10 ? 'dim' : v < 26 ? 'medium' : 'bright'), set: (v) => (rate.value = v), readout: () => (tally.came > 20 ? `Of ${tally.came} packets, ${tally.filter} stopped in a filter, ${tally.edge} hit an edge, ${tally.deep} went right through and ${tally.got} became electrons.` : 'Slowed down enormously. In daylight thousands arrive in a hundredth of a second.') };
      const lensed: ToggleControl = { id: 'lensed', kind: 'toggle', label: 'Tiny lenses', value: true, set: (v) => { lensed.value = v; clear(); }, readout: () => (lensed.value ? 'They steer light into the middle of the pixel.' : `Without them, light that comes down on ${front ? 'the wires' : 'a wall'} is lost.`) };
      const clear = () => { Object.assign(tally, { came: 0, filter: 0, edge: 0, deep: 0, got: 0 }); };

      const hide = (n: number) => { bits[n].way = null; place[n].w = 0; };
      const spawn = () => {
        const n = bits.findIndex((b) => !b.way);
        if (n < 0) return;
        const b = bits[n];
        Object.assign(b, { way: 'fall', i: Math.floor(kit.rand() * cols), j: kit.rand() < 0.7 ? ROWS - 1 : 0, k: mix.value ? mix.value - 1 : Math.floor(kit.rand() * 3) });
        b.x = (kit.rand() - 0.5) * p * 0.98;
        b.z = (kit.rand() - 0.5) * p * 0.98;
        b.end = y1 - stopsAt(b.k, kit.rand());
        place[n].set(cx(b.i) + b.x, start, cz(b.j) + b.z, R);
        tone[n].set(...GLOW[b.k], 3.2);
        tally.came++;
      };
      const rim = front ? 0.34 : 0.47;
      const fall = (n: number, dt: number) => {
        const b = bits[n];
        const q = place[n];
        const before = q.y;
        q.y -= dt * size * 0.3;
        // The lens squeezes the beam towards the middle of the pixel on the way down.
        if (q.y < top && lensed.value) {
          const k = Math.max(0.3, 1 - ((top - q.y) / (top - y1 + SILICON * 0.6)) * 0.7);
          q.x = cx(b.i) + b.x * k;
          q.z = cz(b.j) + b.z * k;
        }
        if (before >= f0 && q.y < f0 && b.k !== colour(b.i, b.j)) { tally.filter++; return hide(n); }
        const level = front ? wireAt + 1.1 : y1;
        if (before >= level && q.y < level && Math.max(Math.abs(q.x - cx(b.i)), Math.abs(q.z - cz(b.j))) > rim * p) { tally.edge++; return hide(n); }
        if (b.end < y0 && q.y < y0) { tally.deep++; return hide(n); }
        if (q.y > b.end) return;
        const { p: [wx, wy, wz], s: [sx, sy, sz] } = well(b.i, b.j);
        tally.got++;
        b.way = 'gather';
        const c = counts[b.j * cols + b.i]++;
        // Electrons settle in layers against the side with the transistors.
        const [nx, nz] = [4, 3];
        const layer = Math.floor(c / (nx * nz));
        b.goal = [wx + (((c % nx) + 0.5) / nx - 0.5) * sx * 0.8, wy + out * (sy / 2 - R * 1.6 - layer * R * 2.3), wz + ((Math.floor(c / nx) % nz + 0.5) / nz - 0.5) * sz * 0.8];
        tone[n].set(0.45, 0.85, 1, 1);
      };
      return {
        controls: [mix, rate, lensed],
        update(dt) {
          clock += dt;
          shown.value += ((lensed.value ? 1 : 0.02) - (shown.value as number)) * Math.min(1, dt * 6);
          const empty = clock % PERIOD > PERIOD - 1.3;
          pulse.value += ((empty ? 1 : 0) - (pulse.value as number)) * Math.min(1, dt * 10);
          owed += empty ? 0 : dt * rate.value;
          for (; owed > 1; owed--) spawn();
          if (empty) { last.fill(0); counts.fill(0); }
          bits.forEach((b, n) => {
            const q = place[n];
            if (b.way === 'fall') fall(n, dt);
            else if (b.way === 'gather' || b.way === 'wait') {
              const k = 1 - Math.exp(-dt * 5);
              q.x += (b.goal[0] - q.x) * k; q.y += (b.goal[1] - q.y) * k; q.z += (b.goal[2] - q.z) * k;
              if (empty) { b.way = 'leave'; b.end = 0; }
            } else if (b.way === 'leave') {
              const { p: [gx, gy, gz] } = drain(b.i, b.j);
              const k = 1 - Math.exp(-dt * 7);
              q.x += (gx - q.x) * k; q.y += (gy - q.y) * k; q.z += (gz - q.z) * k;
              if ((b.end += dt) > 0.9) hide(n);
            }
          });
        },
      };
    },
  };
  return { stage, door: door.p };
}
