import * as THREE from 'three/webgpu';
import { lines, resolvable, tsl as t } from '../../engine/kit';
import type { ChoiceControl, Part, RangeControl, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import { HIGH, WIDE } from '../picture/raster';
import { picturePart, Screen } from '../picture/screen';
import { develop, filterOf, READ_NOISE, readRow, type RGB, scene, screenOf } from './light';

export interface Sensor {
  /** Pixels across and down. */
  px: [number, number];
  /** Width of one pixel, µm, and its other side if it is not square. */
  um: number;
  uy?: number;
  /** Pixels in a row that share one colour. */
  bin: number;
  /** Which side of the silicon the light comes in from, and whether a second chip lies beneath. */
  lit: 'front' | 'back' | 'stacked';
  /** Set for a CCD: its charge travels through the pixels themselves, or through covered lanes between them. */
  path?: 'pixels' | 'interline';
  /** Sets of gates that push the charge along a CCD. */
  phases?: 2 | 3;
  /** No colour filters. */
  mono?: boolean;
  /** Published width of the strips beside and in front of the pixels, mm. */
  edge?: [number, number];
}
export const FILTER = ['#c8372f', '#3f9a45', '#2f5fc4'];
/** Seconds to read all the rows, and turns of the propeller meanwhile. */
const [SWEEP, TURNS] = [3.4, 0.42];

/** 64 by 40 dots in the middle of the sensor, taking pictures. `view` is the width of the die's page, µm. */
export function makePixels(slot: { chip: string; parent: string; anchor: Vec3 }, s: Sensor, view: number, inside: string): { stage: StageDef; door: Vec3; size: number } {
  const c = s.um * s.bin;
  const [w, d] = [WIDE * c, HIGH * c];
  const h = c * 0.5;
  const size = Math.max(w * 1.45, d * 1.68, view / 140);
  const at = (x: number, y: number): Vec3 => [(x + 0.5) * c - w / 2, h / 2, (y + 0.5) * c - d / 2];
  const door = at(33, 21);
  const four = at(12, 34);
  const parts: Part[] = [
    { id: 'dots', name: 'Pixels', enter: inside, boxes: [[door[0], h / 2, door[2], c * 4, h, c * 2], [0, h / 2, 0, w, h, d]], note: `Each turns the light that falls on it into electrons. The brighter it glows here, the more it has collected since it was last emptied.${s.bin > 1 ? ` Each square drawn is really ${s.bin} × ${s.bin} pixels under one colour. In dim light they are added together.` : ''}` },
    { id: 'four', name: 'One group of four', boxes: [[four[0] + c / 2, h / 2, four[2] + c / 2, c * 2, h, c * 2]], note: 'One red filter, two green and one blue, repeated over the whole chip. A pixel cannot tell colours apart. It only counts, so each gets a filter that lets one colour through. Green gets two because our eyes see detail mostly in green.' },
    picturePart(w, d, 'Not part of the chip. A camera’s processor makes the picture from the counts: each pixel measured one colour, and the other two are guessed from its neighbours.'),
  ];
  const stage: StageDef = {
    id: `${slot.chip}/pixels`, parent: slot.parent, anchor: slot.anchor,
    title: 'Taking a picture', short: 'Pixels',
    unit: 1e-6, size, model: `pixels:${c}:${size}`, focus: [0, 0, -d * 0.2], yaw: 0.2, pitch: 0.82, backdrop: ['#27507a', '#071420'],
    mainChild: inside, linger: 1.2,
    story: 'A lens throws an image onto this surface. Every pixel collects light for a moment, then its row is read, emptied and starts again. The bright line shows the row being read. By the time it reaches the front the propeller has moved on, so the blades come out bent. Phone cameras really do this. The scene is made up, and slowed down a great deal.',
    facts: [['From pixel to pixel', `${s.um} µm`], ['On the whole chip', `${s.px[0].toLocaleString('en-US')} × ${s.px[1].toLocaleString('en-US')}`], ['Drawn here', `${WIDE} × ${HIGH}`], ...(s.bin > 1 ? [['Pixels under one colour', `${s.bin} × ${s.bin}`] as [string, string]] : [])],
    parts,
    build(kit) {
      const data = new Uint8Array(WIDE * HIGH * 4);
      const charge = new THREE.DataTexture(data, WIDE, HIGH);
      const cells = Array.from({ length: WIDE * HIGH }, (_, i) => ({ p: at(i % WIDE, Math.floor(i / WIDE)), s: [c * 0.94, h, c * 0.94] as Vec3, c: FILTER[filterOf(i % WIDE, Math.floor(i / WIDE))] }));
      const p = t.positionLocal;
      const g = t.positionGeometry;
      const uv = t.vertexStage(t.vec2(p.x.sub(g.x.mul(c * 0.94)).div(w).add(0.5), p.z.sub(g.z.mul(c * 0.94)).div(d).add(0.5)));
      const live = t.texture(charge, uv);
      const tint = t.vertexStage(t.vec3(...([0, 1, 2].map((k) => t.select(t.mod(t.floor(uv.x.mul(WIDE)), 2).add(t.mod(t.floor(uv.y.mul(HIGH)), 2)).equal(k), 1, 0)) as [unknown, unknown, unknown])));
      // A lens on every pixel: a round highlight, off centre towards the lamp.
      const lens = t.smoothstep(0.5, 0.36, t.length(g.xz)).mul(t.smoothstep(0.34, 0.05, t.length(g.xz.add(0.13)))).mul(t.step(0.49, g.y));
      const paint = tint.x.mul(t.vec3(1, 0.16, 0.1)).add(tint.y.mul(t.vec3(0.16, 0.9, 0.22))).add(tint.z.mul(t.vec3(0.12, 0.32, 1)));
      // More of the same all round, too many to take part.
      const far = t.floor(p.xz.div(c).add(t.vec2(WIDE / 2, HIGH / 2)));
      const kind = t.mod(far.x, 2).add(t.mod(far.y, 2));
      const plain = t.vec3(0.1, 0.13, 0.1);
      const mosaic = t.select(kind.lessThan(0.5), t.color(FILTER[0]), t.select(kind.lessThan(1.5), t.color(FILTER[1]), t.color(FILTER[2]))).mul(0.3);
      kit.boxes([{ p: [0, h * 0.35, 0], s: [size * 2.6, h * 0.7, size * 2] }], { metal: 0.1, rough: 0.5, edge: 0, shade: () => t.mix(plain, mosaic.mul(t.oneMinus(t.max(lines(p.x.div(c), 0.05), lines(p.z.div(c), 0.05)).mul(0.6))), resolvable(p.xz.div(c))) });
      kit.boxes(cells, { metal: 0.1, rough: 0.35, edge: 0.15, shade: (b) => b.mul(0.3).add(lens.mul(0.1)), glow: paint.mul(live.x).mul(1.7).add(t.vec3(1, 0.95, 0.75).mul(live.y).mul(1.3)) });

      const screen = new Screen(kit, w, d);
      const store = new Float32Array(WIDE * HIGH);
      let [clock, row, angle, held] = [0, 0, 0, 0];
      let old = 200;
      const electrons = () => Math.round(10 ** light.value);
      const show = (y: number) => {
        if (y < 0 || y >= HIGH) return;
        for (let x = 0; x < WIDE; x++) {
          const i = y * WIDE + x;
          const rgb: RGB = board.value ? ([0, 1, 2].map((k) => (k === filterOf(x, y) ? store[i] / old : 0)) as RGB) : develop(store, old, x, y);
          screen.dot(i, rgb.map(screenOf) as RGB);
        }
      };
      const read = (y: number, a: number) => store.set(readRow(y, a, old, kit.rand), y * WIDE);
      const fresh = () => {
        old = electrons();
        for (let y = 0; y < HIGH; y++) read(y, angle);
        for (let y = 0; y < HIGH; y++) show(y);
      };
      const light: RangeControl = {
        id: 'light', kind: 'range', label: 'Electrons in a white pixel', min: 0.7, max: 3.7, step: 0.05, value: 2.6, format: (v) => Math.round(10 ** v).toLocaleString('en-US'),
        set: (v) => { light.value = v; fresh(); },
        readout: () => {
          const n = electrons();
          return `Light arrives at random. Where ${n.toLocaleString('en-US')} are expected, the count is usually off by about ${Math.max(1, Math.round(Math.sqrt(n + READ_NOISE ** 2)))}, or ${+((Math.sqrt(n + READ_NOISE ** 2) / n) * 100).toPrecision(2)}%. That is the grain in dark pictures.`;
        },
      };
      const rolling: ToggleControl = {
        id: 'rolling', kind: 'toggle', label: 'Read one row at a time', value: true, set: (v) => { rolling.value = v; held = angle; },
        readout: () => (rolling.value ? 'The propeller turns while the rows are read.' : 'Every pixel now stops at the same moment and holds its count. That takes extra parts in each pixel, so most cameras go without.'),
      };
      const board: ChoiceControl = { id: 'board', kind: 'choice', label: 'Show', options: [{ label: 'The picture' }, { label: 'What was counted' }], value: 0, set: (v) => { board.value = v; for (let y = 0; y < HIGH; y++) show(y); } };
      fresh();
      return {
        controls: [light, board, rolling],
        update(dt) {
          angle += (dt / SWEEP) * TURNS * Math.PI * 2;
          clock += (dt / SWEEP) * HIGH;
          for (let n = 0; clock >= 1 && n < HIGH; clock--, n++) {
            if (!row) { held = angle; old = electrons(); }
            read(row, rolling.value ? angle : held);
            show(row - 1);
            if (row === HIGH - 1) show(row);
            row = (row + 1) % HIGH;
          }
          clock = Math.min(clock, 1);
          for (let y = 0; y < HIGH; y++) {
            const since = (((row - 1 - y + HIGH) % HIGH) + clock) / HIGH;
            const line = y === (row + HIGH - 1) % HIGH ? 255 : 0;
            for (let x = 0; x < WIDE; x++) {
              const i = (y * WIDE + x) * 4;
              const full = scene(x + 0.5, y + 0.5, angle)[filterOf(x, y)];
              data[i] = 255 * full * (rolling.value ? since : (row + clock) / HIGH);
              data[i + 1] = line;
              data[i + 3] = 255;
            }
          }
          charge.needsUpdate = true;
        },
      };
    },
  };
  return { stage, door: [door[0], h, door[2]], size };
}
