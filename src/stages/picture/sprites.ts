import * as THREE from 'three/webgpu';
import { tsl as t } from '../../engine/kit';
import type { Box, ChoiceControl, RangeControl, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import type { Slot } from '../nodes';
import { type Beam, dot, FIGURE, MAP, next } from './beam';
import { HIGH, WIDE } from './raster';
import { picturePart, Screen } from './screen';

/** Dots a second. The real thing makes several million. */
const PACE = [10, 170, 2400];
const X_MAX = WIDE - 8;

/** The part of an early video chip that lays a figure over a background. `w` and `d` are its size on the die, µm. */
export function makeSprites(slot: Slot, w: number, d: number, inside: string): { stage: StageDef; door: Vec3 } {
  const S = Math.max(w, d);
  const h = S * 0.022;
  const at = (u0: number, v0: number, u1: number, v1: number): Box => [((u0 + u1) / 2 - 0.5) * w, h / 2, ((v0 + v1) / 2 - 0.5) * d, (u1 - u0) * w, h, (v1 - v0) * d];
  const B = {
    column: at(0.03, 0.04, 0.46, 0.13), line: at(0.03, 0.17, 0.46, 0.26), place: at(0.54, 0.04, 0.97, 0.13), match: at(0.54, 0.17, 0.97, 0.26),
    shape: at(0.03, 0.34, 0.46, 0.76), map: at(0.03, 0.84, 0.46, 0.96), figure: at(0.54, 0.34, 0.97, 0.45), back: at(0.54, 0.51, 0.97, 0.62), out: at(0.54, 0.72, 0.97, 0.96),
  };
  const door: Vec3 = [B.match[0], h, B.match[2]];
  const stage: StageDef = {
    id: `${slot.chip}/core`, parent: slot.parent, anchor: slot.anchor,
    title: 'Racing the beam', short: 'Drawing engine',
    unit: 1e-6, size: Math.max(w * 1.45, d * 1.68), model: `sprites:${w}x${d}`, focus: [0, 0, -d * 0.2], yaw: 0.2, pitch: 0.82, backdrop: ['#1c4f6b', '#06141c'],
    mainChild: inside, linger: 1.2,
    story:
      'A chip like this never holds a finished picture, because the memory for one cost too much. A television paints its picture with one bright spot that sweeps along line after line, and the chip works out each dot at the moment the spot arrives. It counts along with the spot. When the count matches the position of the figure, the figure’s dots go out in place of the background’s. To move the figure, a program changes one number. This is the idea these chips share, much simplified, and the layout is ours.',
    facts: [['One line on an American TV', 'about 64 millionths of a second'], ['Size as drawn', `${(w / 1000).toFixed(1)} × ${(d / 1000).toFixed(1)} mm`]],
    parts: [
      { id: 'match', name: 'Comparator', enter: inside, boxes: [B.match], note: 'Lights up when the count and the position are equal. That is the signal to start sending out the figure.' },
      { id: 'column', name: 'Dot counter', boxes: [B.column], note: 'Counts the dots along a line, 0 to 63 here.' },
      { id: 'line', name: 'Line counter', boxes: [B.line], note: 'Goes up by one each time the spot starts a new line.' },
      { id: 'place', name: 'Position', boxes: [B.place], note: 'Written by the program. Change it, and the figure appears somewhere else on the next pass, without redrawing anything.' },
      { id: 'shape', name: 'Shape', boxes: [B.shape], note: 'Eight bytes, one for each line of the figure. A 1 is a dot. The row in use is the bright one. Many chips fetch these from memory instead.' },
      { id: 'figure', name: 'Figure, on its way out', boxes: [B.figure], note: 'A shift register. It takes in one row of the shape, then passes it out on the left, a bit for every dot.' },
      { id: 'back', name: 'Background, on its way out', boxes: [B.back], note: 'The same trick for the background, which is put together from small repeated patterns.' },
      { id: 'map', name: 'Background map', boxes: [B.map], note: 'Which pattern goes where. Repeating a few patterns saves memory, which was very expensive.' },
      { id: 'out', name: 'Colour choice', boxes: [B.out], note: 'If the figure has a dot here, it wins. If not, the background shows. The result goes straight to the television.' },
      picturePart(w, d, 'Not part of the chip: this is the television. The bright spot is where the beam is now. The rest is still glowing from the last time it came past, a little drawn out here.'),
    ],
    build(kit) {
      kit.boxes([{ p: [0, h * 0.05, 0], s: [w, h * 0.1, d] }], { color: '#142c3a', rough: 0.6, edge: 0 });
      const cells: { p: Vec3; s: Vec3; c: string }[] = [];
      const grid = ([x, , z, sx, , sz]: Box, cols: number, rows: number, c: string) => {
        const from = cells.length;
        for (let i = 0; i < cols * rows; i++) cells.push({ p: [x + (((i % cols) + 0.5) / cols - 0.5) * sx, h / 2, z + ((Math.floor(i / cols) + 0.5) / rows - 0.5) * sz], s: [(sx / cols) * 0.86, h, (sz / rows) * 0.86], c });
        return from;
      };
      const I = {
        column: grid(B.column, 6, 1, '#7d5a2c'), line: grid(B.line, 6, 1, '#7d5a2c'), place: grid(B.place, 6, 1, '#40589e'), match: grid(B.match, 1, 1, '#5f6a3a'),
        shape: grid(B.shape, 8, 8, '#4c4466'), map: grid(B.map, 8, 1, '#3d5a4c'), figure: grid(B.figure, 8, 1, '#5e5236'), back: grid(B.back, 8, 1, '#3d5a4c'), out: grid(B.out, 1, 1, '#2a2f38'),
      };
      const light = cells.map(() => new THREE.Vector4());
      const live = t.uniformArray(light, 'vec4');
      const c = t.vertexStage(live.element(t.int(t.instanceIndex)));
      kit.boxes(cells, { metal: 0.45, rough: 0.4, edge: 0.3, glow: c.xyz.mul(c.w) });
      const lit = (i: number, on: number, [r, g, b]: Vec3) => light[i].set(r, g, b, on);
      const bits = (from: number, n: number, value: number, tone: Vec3, on = 0.9) => { for (let k = 0; k < n; k++) lit(from + k, (value >> (n - 1 - k)) & 1 ? on : 0, tone); };

      const y = h * 1.7;
      const mid = (b: Box, u = 0, v = 0): Vec3 => [b[0] + u * b[3], y, b[2] + v * b[5]];
      const hops: [Vec3, Vec3][] = [[mid(B.place, 0, 0.5), mid(B.match, 0, -0.5)], [mid(B.column, 0.5), mid(B.match, -0.5, -0.2)], [mid(B.shape, 0.5, -0.25), mid(B.figure, -0.5)], [mid(B.map, 0.5, -0.2), mid(B.back, -0.5, 0.2)], [mid(B.back, 0.2, 0.5), mid(B.out, 0.2, -0.4)], [mid(B.figure, -0.4, 0.5), mid(B.out, -0.4, -0.4)]];
      kit.packets(hops.map(([a, b]) => ({ a, b, n: 3 })), { size: S * 0.009, speed: S * 0.12, color: '#fff0b8' });

      const screen = new Screen(kit, w, d);
      let beam: Beam = { x: 0, y: 12 };
      const figure: Beam = { x: 14, y: 12 };
      let [way, owed] = [1, 0];
      const paint = (x: number, yy: number, white = 0) => {
        const tone = dot({ x, y: yy }, figure).colour;
        screen.dot(yy * WIDE + x, tone.map((q) => q + (255 - q) * white) as Vec3);
      };
      for (let i = 0; i < WIDE * HIGH; i++) paint(i % WIDE, Math.floor(i / WIDE));

      const place: RangeControl = {
        id: 'place', kind: 'range', label: 'Position of the figure', min: 0, max: X_MAX, step: 1, value: figure.x, format: (v) => String(Math.round(v)),
        set: (v) => { place.value = figure.x = Math.round(v); walk.value = false; },
        readout: () => `Dot ${beam.x} of line ${beam.y}. ${{ figure: 'The figure has a dot here, so it wins.', background: 'The background has a dot here.', nothing: 'Neither has a dot here, so the sky shows.' }[dot(beam, figure).wins as 'figure']}`,
      };
      const walk: ToggleControl = { id: 'walk', kind: 'toggle', label: 'Let it walk', value: true, set: (v) => (walk.value = v) };
      const pace: ChoiceControl = { id: 'pace', kind: 'choice', label: 'Speed of the beam', options: [{ label: 'Dot by dot' }, { label: 'Line by line' }, { label: 'Whole pictures' }], value: 1, set: (v) => (pace.value = v) };
      return {
        controls: [pace, place, walk],
        update(dt) {
          owed += dt * PACE[pace.value];
          for (; owed > 1; owed--) {
            paint(beam.x, beam.y);
            beam = next(beam);
            // A program moves things while the beam travels back to the top, so nothing is torn.
            if (!beam.x && !beam.y && walk.value) {
              if (figure.x + way * 2 < 0 || figure.x + way * 2 > X_MAX) way = -way;
              place.value = figure.x += way * 2;
            }
          }
          paint(beam.x, beam.y, 1);
          const q = dot(beam, figure);
          const amber: Vec3 = [1, 0.62, 0.2];
          bits(I.column, 6, beam.x, amber);
          bits(I.line, 6, beam.y, amber);
          bits(I.place, 6, figure.x, [0.35, 0.6, 1]);
          lit(I.match, q.match ? 1.6 : 0, [0.8, 1, 0.3]);
          FIGURE.forEach((b, r) => bits(I.shape + r * 8, 8, b, [1, 0.8, 0.25], r === q.row ? 1.1 : 0.22));
          for (let k = 0; k < 8; k++) lit(I.map + k, k === beam.x >> 3 ? 0.9 : MAP[beam.y >> 3][k] === ' ' ? 0 : 0.2, [0.4, 1, 0.65]);
          bits(I.figure, 8, q.figure, [1, 0.8, 0.25]);
          bits(I.back, 8, q.back, [0.4, 1, 0.65]);
          lit(I.out, 1, q.colour.map((v) => (v / 255) ** 2.2) as Vec3);
        },
      };
    },
  };
  return { stage, door };
}
