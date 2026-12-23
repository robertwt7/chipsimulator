import * as THREE from 'three/webgpu';
import { tsl as t } from '../../engine/kit';
import type { Box, ChoiceControl, RangeControl, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import type { Slot } from '../nodes';
import { picturePart, Screen } from '../picture/screen';
import { WIDE } from '../picture/raster';
import { BEATS, best, CLEAN, DIGITS, DOTS, SCRAMBLED, spoil, Systolic, WEIGHTS } from './systolic';

/** Beats a second: one digit at a time, and a new one on every beat. */
const PACE = [16, 5];
/** Seconds an answer stays up. */
const REST = 2.2;
const PLUS: Vec3 = [1, 0.55, 0.12];
const MINUS: Vec3 = [0.2, 0.5, 1];
const [BACK, INK, RIGHT, WRONG]: Vec3[] = [[34, 24, 40], [255, 236, 200], [130, 235, 150], [255, 110, 100]];

/** A matrix unit reading digits. `w` and `d` are its size on the die, µm. */
export function makeMatrix(slot: Slot, w: number, d: number, inside: string): { stage: StageDef; door: Vec3 } {
  const S = Math.max(w, d);
  const h = S * 0.02;
  const at = (u0: number, v0: number, u1: number, v1: number): Box => [((u0 + u1) / 2 - 0.5) * w, h / 2, ((v0 + v1) / 2 - 0.5) * d, (u1 - u0) * w, h, (v1 - v0) * d];
  const B = { entry: at(0.03, 0.05, 0.85, 0.13), grid: at(0.03, 0.17, 0.85, 0.8), score: at(0.875, 0.17, 0.94, 0.8), load: at(0.03, 0.86, 0.62, 0.96), ctl: at(0.65, 0.86, 0.97, 0.96) };
  const door: Vec3 = [B.grid[0], h, B.grid[2]];
  const stage: StageDef = {
    id: `${slot.chip}/core`, parent: slot.parent, anchor: slot.anchor,
    title: 'Reading a digit', short: 'Matrix unit',
    unit: 1e-6, size: Math.max(w * 1.45, d * 1.68), model: `matrix:${w}x${d}`, focus: [0, 0, -d * 0.2], yaw: 0.2, pitch: 0.82, backdrop: ['#6a1f42', '#19060f'],
    mainChild: inside, linger: 1.2,
    story:
      'Each small block holds one number, called a weight. The dots of a picture come in at the back and move forward a row on every beat. Each block multiplies its dot by its weight, adds the sum from its left and hands the result to its right. A score for each digit comes out, and the highest wins. This is really worked out here, with weights we trained. The layout is ours, and other makers feed the numbers in differently.',
    facts: [['Multipliers drawn', String(DOTS * DIGITS)], ['In Google’s first TPU', (256 * 256).toLocaleString('en-US')], ['Size as drawn', `${(w / 1000).toFixed(1)} × ${(d / 1000).toFixed(1)} mm`]],
    parts: [
      { id: 'grid', name: 'Multipliers', enter: inside, boxes: [B.grid], note: 'One row for each digit, 0 at the back. An orange weight says that a dot here speaks for the digit, a blue one speaks against it. A block lights up while a dot passes over it.' },
      { id: 'entry', name: 'Dots, waiting their turn', boxes: [B.entry], note: 'The first dot goes in at once and the last has to wait 63 beats, so that each meets the sum it belongs to. That is why the work crosses the grid as a slanting wave.' },
      { id: 'score', name: 'Scores', boxes: [B.score], note: 'The finished sums, 0 at the back and 9 at the front. Brighter is higher.' },
      { id: 'load', name: 'Weight loader', boxes: [B.load], note: 'Brings in the weights before the work starts. They then stay put for many pictures, because fetching a number from memory costs far more energy than multiplying it.' },
      { id: 'ctl', name: 'Controller', boxes: [B.ctl], note: 'Has very little to do. It never has to decide anything, which leaves the room for arithmetic.' },
      picturePart(w, d, 'Not part of the chip. The dots that go in are on the left. The digit with the highest score is on the right, green if it is correct.'),
    ],
    captions: CLEAN.map((_, k) => ({ text: String(k), at: [B.score[0] + B.score[3] * 0.85, h, B.score[2] + ((k + 0.5) / DIGITS - 0.5) * B.score[5]] as Vec3 })),
    build(kit) {
      kit.boxes([{ p: [0, h * 0.05, 0], s: [w, h * 0.1, d] }], { color: '#2c1626', rough: 0.6, edge: 0 });
      const cells: { p: Vec3; s: Vec3; c: string }[] = [];
      const lay = ([x, , z, sx, , sz]: Box, cols: number, rows: number, c: string) => {
        const from = cells.length;
        for (let i = 0; i < cols * rows; i++) cells.push({ p: [x + (((i % cols) + 0.5) / cols - 0.5) * sx, h / 2, z + ((Math.floor(i / cols) + 0.5) / rows - 0.5) * sz], s: [(sx / cols) * 0.8, h, (sz / rows) * 0.86], c });
        return from;
      };
      const I = { grid: lay(B.grid, DOTS, DIGITS, '#2b2630'), entry: lay(B.entry, DOTS, 1, '#4a4048'), score: lay(B.score, 1, DIGITS, '#3f3a34') };
      const live = cells.map(() => new THREE.Vector4());
      const uniform = t.uniformArray(live, 'vec4');
      const c = t.vertexStage(uniform.element(t.int(t.instanceIndex)));
      kit.boxes(cells, { metal: 0.4, rough: 0.45, edge: 0.2, glow: c.xyz.mul(c.w) });
      const block = (b: Box, cols: number, color: string) => kit.boxes(Array.from({ length: cols }, (_, i) => ({ p: [b[0] + ((i + 0.5) / cols - 0.5) * b[3], h / 2, b[2]] as Vec3, s: [(b[3] / cols) * 0.94, h, b[5]] as Vec3 })), { color, metal: 0.6, rough: 0.4 });
      block(B.load, 16, '#5b6bd0');
      block(B.ctl, 3, '#d9a441');
      kit.packets(Array.from({ length: 16 }, (_, i) => { const x = B.load[0] + ((i + 0.5) / 16 - 0.5) * B.load[3]; return { a: [x, h * 1.6, B.load[2]] as Vec3, b: [x, h * 1.6, B.grid[2] + B.grid[5] / 2] as Vec3, n: 1 }; }), { size: S * 0.006, speed: S * 0.03, color: '#c9d2ff' });

      const screen = new Screen(kit, w, d);
      const stamp = (dots: number[] | null, x0: number, y0: number, big: number, ink: Vec3) => {
        for (let y = 0; y < 8 * big; y++) for (let x = 0; x < 8 * big; x++) screen.dot((y0 + y) * WIDE + x0 + x, dots?.[Math.floor(y / big) * 8 + Math.floor(x / big)] ? ink : BACK);
      };
      for (let i = 0; i < WIDE * 40; i++) screen.dot(i, BACK);

      interface Job { digit: number; dots: number[]; got: number[] }
      const jobs = new Map<number, Job>();
      let [unit, clock, rest, seed, read, right] = [null as unknown as Systolic, 0, 0, 1, 0, 0];
      let last: Job | null = null;
      let shown = 0;
      const job = (n: number) => {
        if (n && !stream.value) return null;
        let j = jobs.get(n);
        if (!j) jobs.set(n, (j = { digit: (digit.value + n) % 10, dots: spoil(CLEAN[(digit.value + n) % 10], noise.value / 100, seed++), got: [] }));
        return j;
      };
      const start = () => {
        jobs.clear();
        last = null;
        [clock, rest, read, right, shown] = [0, 0, 0, 0, 0];
        unit = new Systolic((n) => job(n)?.dots ?? null, weights.value ? SCRAMBLED : WEIGHTS);
        stamp(job(0)!.dots, 2, 4, 4, INK);
        stamp(null, 38, 8, 3, INK);
      };
      const digit: RangeControl = {
        id: 'digit', kind: 'range', label: 'Digit to read', min: 0, max: 9, step: 1, value: 0, format: (v) => String(Math.round(v)), set: (v) => { digit.value = Math.round(v); start(); },
        readout: () => {
          if (stream.value) return read ? `${unit.beat + 1} beats, ${read} ${read === 1 ? 'digit' : 'digits'} read, ${right} of them correctly. ${BEATS} are on their way through at once.` : `Beat ${unit.beat + 1}. The first answer needs ${BEATS} beats. After that, one comes out on every beat.`;
          if (!last) return `Beat ${Math.max(0, unit.beat) + 1} of ${BEATS}.`;
          const second = last.got.indexOf([...last.got].sort((a, b) => b - a)[1]);
          return `It read a ${best(last.got)}${best(last.got) === last.digit ? '' : `, but it was a ${last.digit}`}. The next highest score went to ${second}.`;
        },
      };
      const noise: RangeControl = { id: 'noise', kind: 'range', label: 'Dots flipped by chance', min: 0, max: 30, step: 1, value: 4, format: (v) => `${Math.round(v)}%`, set: (v) => { noise.value = v; start(); } };
      const weights: ChoiceControl = {
        id: 'weights', kind: 'choice', label: 'Weights', options: [{ label: 'Trained' }, { label: 'Scrambled' }], value: 0, set: (v) => { weights.value = v; start(); },
        readout: () => (weights.value ? 'The same numbers in the wrong places. The circuit works as before, but it can no longer read.' : 'Everything it knows about digits is in these numbers.'),
      };
      const stream: ToggleControl = { id: 'stream', kind: 'toggle', label: 'Start a new digit on every beat', value: false, set: (v) => { stream.value = v; start(); } };

      const collect = () => {
        for (let k = 0; k < DIGITS; k++) {
          const { picture, score } = unit.leaving(k);
          const j = jobs.get(picture);
          if (!j) continue;
          j.got[k] = score;
          if (k < DIGITS - 1) continue;
          jobs.delete(picture - 1);
          last = j;
          read++;
          const answer = best(j.got);
          right += +(answer === j.digit);
          if (stream.value && read !== 1 && clockTime - shown < 1.4) continue;
          shown = clockTime;
          stamp(j.dots, 2, 4, 4, INK);
          stamp(CLEAN[answer], 38, 8, 3, answer === j.digit ? RIGHT : WRONG);
        }
      };
      let clockTime = 0;
      const blend = (i: number, tone: Vec3, on: number, quick: number, slow = quick) => { const v = live[i]; v.set(...tone, v.w + (on - v.w) * (on > v.w ? quick : slow)); };
      start();
      return {
        controls: [digit, noise, weights, stream],
        update(dt) {
          clockTime += dt;
          if (last && !stream.value) {
            if ((rest += dt) > REST) { digit.value = (digit.value + 1) % 10; start(); }
          } else {
            clock += dt * PACE[+stream.value];
            for (let n = 0; clock > 1 && n < 40 && (stream.value || !last); clock--, n++) { unit.step(); collect(); }
          }
          // Lights go out slowly, so that the wave leaves a tail.
          const [quick, tail] = [1 - Math.exp(-dt * 20), 1 - Math.exp(-dt * (stream.value ? 14 : 3))];
          for (let k = 0; k < DIGITS; k++) for (let i = 0; i < DOTS; i++) {
            const v = unit.weights[k][i] / 127;
            blend(I.grid + k * DOTS + i, v > 0 ? PLUS : MINUS, Math.abs(v) * 0.3 + (unit.dots[k][i] ? 0.4 + Math.abs(v) * 2 : 0), quick, tail);
          }
          for (let i = 0; i < DOTS; i++) blend(I.entry + i, [1, 0.9, 0.7], unit.entering(i, unit.beat + 1) ? 1 : 0, quick);
          const list = last?.got;
          const [low, high] = list ? [Math.min(...list), Math.max(...list)] : [0, 1];
          for (let k = 0; k < DIGITS; k++) blend(I.score + k, [1, 0.85, 0.4], list ? (list[k] === high ? 1.5 : 0.35 * ((list[k] - low) / (high - low || 1)) ** 2) : 0, 1 - Math.exp(-dt * 4));
        },
      };
    },
  };
  return { stage, door };
}
