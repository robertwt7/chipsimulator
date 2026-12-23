import * as THREE from 'three/webgpu';
import { tsl as t } from '../../engine/kit';
import type { Kit } from '../../engine/kit';
import type { Box, ChoiceControl, RangeControl, StageDef, Vec3 } from '../../engine/types';
import { Lamps, plot } from '../lamps';
import type { Slot } from '../nodes';
import { HIGH, WIDE } from '../picture/raster';
import { picturePart, Screen } from '../picture/screen';
import { Loop } from '../sound/loop';
import { Filter, filtered, KINDS, noisy, passes, RATE, TAPS, weightsFor, WHISTLE } from './fir';

const [PLUS, MINUS]: Vec3[] = [[1, 0.55, 0.15], [0.25, 0.55, 1]];
/** Multiplications a second. */
const PACE = [3, 60, 960];

/** A row of blocks whose heights follow numbers from -1 to 1: orange above zero, blue below. */
class Bars {
  private live: THREE.Vector4[];
  private mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  constructor(kit: Kit, private box: Box, private n: number, private tall: number) {
    const [x, , z, sx, h, sz] = box;
    this.live = Array.from({ length: n }, () => new THREE.Vector4());
    const c = t.vertexStage(t.uniformArray(this.live, 'vec4').element(t.int(t.instanceIndex)));
    this.mesh = kit.boxes(Array.from({ length: n }, (_, i) => ({ p: [x + ((i + 0.5) / n - 0.5) * sx, h / 2, z], s: [(sx / n) * 0.8, h, sz * 0.9] })), { color: '#3a4152', metal: 0.4, rough: 0.4, edge: 0.2, glow: c.xyz.mul(c.w) }) as unknown as THREE.InstancedMesh;
    this.mesh.frustumCulled = false;
  }
  set(i: number, v: number, bright: number) {
    const [x, , z, sx, h, sz] = this.box;
    const y = h * 0.25 + Math.min(1, Math.abs(v)) * this.tall;
    this.m.makeScale((sx / this.n) * 0.8, y, sz * 0.9).setPosition(x + ((i + 0.5) / this.n - 0.5) * sx, y / 2, z);
    this.mesh.setMatrixAt(i, this.m);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.live[i].set(...(v < 0 ? MINUS : PLUS), bright);
  }
}

/** A signal processor takes a whistle out of a tune. `w` and `d` are the size of the block on the die, µm. */
export function makeFilter(slot: Slot, w: number, d: number, inside: string): { stage: StageDef; door: Vec3 } {
  const S = Math.max(w, d);
  const h = S * 0.022;
  const at = plot(w, d, h);
  const tall = S * 0.13;
  const B = { line: at(0.03, 0.05, 0.97, 0.24), weights: at(0.03, 0.31, 0.97, 0.5), mul: at(0.03, 0.57, 0.34, 0.76), sum: at(0.4, 0.57, 0.97, 0.76), loop: at(0.03, 0.84, 0.6, 0.95), out: at(0.66, 0.84, 0.97, 0.95) };
  const high = (b: Box): Box => [b[0], tall / 2, b[2], b[3], tall, b[5]];
  const door: Vec3 = [B.mul[0], h, B.mul[2]];
  const stage: StageDef = {
    id: `${slot.chip}/core`, parent: slot.parent, anchor: slot.anchor,
    title: 'Cleaning up a sound', short: 'Filter',
    unit: 1e-6, size: Math.max(w * 1.45, d * 1.68), model: `filter:${w}x${d}`, focus: [0, 0, -d * 0.2], yaw: 0.2, pitch: 0.82, backdrop: ['#2d5a3a', '#07140c'],
    mainChild: inside, linger: 1.2,
    story:
      'Sound reaches this chip as numbers, thousands every second. It keeps the latest sixteen, multiplies each by a weight and adds up the results. That is the whole trick: with the right weights, a whistle cancels itself out and the tune stays. Phones and hearing aids do this all day. The arithmetic is real, the tune and the layout are ours, and later chips do several steps at once.',
    facts: [['Samples a second', '8,000'], ['Multiplications for each', String(TAPS)], ['Size as drawn', `${(w / 1000).toFixed(1)} × ${(d / 1000).toFixed(1)} mm`]],
    parts: [
      { id: 'mul', name: 'Multiplier', enter: inside, boxes: [B.mul], note: 'The largest block in a chip like this. Ordinary processors of the time took dozens of steps to multiply. This one does it in a single step.' },
      { id: 'line', name: 'Latest samples', boxes: [high(B.line)], note: 'The newest is on the left. When the next one arrives they all move along, and the oldest is forgotten. Orange is above zero, blue below.' },
      { id: 'weights', name: 'Weights', boxes: [high(B.weights)], note: 'One for each sample. They alone decide what the filter does. Change them and the same chip does another job.' },
      { id: 'sum', name: 'Running sum', boxes: [B.sum], note: 'Room for 32 bits, twice as many as in a sample, so that nothing is lost until the end.' },
      { id: 'loop', name: 'The loop', boxes: [B.loop], note: 'Four things to do for every weight: fetch, multiply, add, move on. These chips are built so that all four overlap.' },
      { id: 'out', name: 'Result', boxes: [B.out], note: 'The top 16 bits of the sum are the new sample.' },
      picturePart(w, d, 'Not part of the chip. The upper trace is the sound that comes in, and the lower one what goes out.'),
    ],
    build(kit) {
      kit.boxes([{ p: [0, h * 0.05, 0], s: [w, h * 0.1, d] }], { color: '#14261a', rough: 0.6, edge: 0 });
      const lamps = new Lamps();
      const I = { mul: lamps.lay(B.mul, 4, 4, '#8a6a2c'), sum: lamps.lay(B.sum, 16, 2, '#2f5f8a'), loop: lamps.lay(B.loop, 4, 1, '#5f6a3a'), out: lamps.lay(B.out, 16, 1, '#356b4a') };
      lamps.draw(kit);
      const [line, bars] = [new Bars(kit, B.line, TAPS, tall), new Bars(kit, B.weights, TAPS, tall)];
      const y = h * 1.7;
      const mid = (b: Box, u = 0, v = 0): Vec3 => [b[0] + u * b[3], y, b[2] + v * b[5]];
      kit.packets([[mid(B.weights, -0.4, 0.5), mid(B.mul, -0.1, -0.5)], [mid(B.weights, -0.2, 0.5), mid(B.mul, 0.3, -0.5)], [mid(B.mul, 0.5), mid(B.sum, -0.5)], [mid(B.sum, 0.25, 0.5), mid(B.out, 0, -0.5)]].map(([a, b]) => ({ a, b, n: 3 })), { size: S * 0.009, speed: S * 0.12, color: '#e8ffc8' });

      const screen = new Screen(kit, w, d);
      const input = noisy();
      let weights = weightsFor(0, 1500);
      let filter = new Filter(weights);
      const trail: [number, number][] = Array.from({ length: WIDE }, () => [0, 0]);
      let [k, now, clock, glow] = [TAPS + 1, 0, 0, 0];
      let loop: Loop | null = null;

      const refit = () => {
        const kept = filter.line;
        weights = weightsFor(kind.value, cut.value);
        filter = new Filter(weights);
        filter.line.set(kept);
        k = TAPS;
        listen();
      };
      const listen = () => { if (loop) loop.play(hear.value === 1 ? input : filtered(input, weights)); };
      const share = (hz: number) => { const v = Math.round(passes(weights, hz) * 100); return v > 98 ? 'all' : v < 2 ? 'nothing' : `${v}%`; };
      const kind: ChoiceControl = { id: 'kind', kind: 'choice', label: 'Let through', options: KINDS.map((label) => ({ label })), value: 0, set: (v) => { kind.value = v; refit(); }, readout: () => `Of a note at 400 Hz ${share(400)} comes through, and of the whistle at ${WHISTLE.toLocaleString('en-US')} Hz ${share(WHISTLE)}.` };
      const cut: RangeControl = { id: 'cut', kind: 'range', label: 'Divide the sound at', min: 500, max: 3500, step: 100, value: 1500, format: (v) => `${v.toLocaleString('en-US')} Hz`, set: (v) => { cut.value = v; refit(); } };
      const hear: ChoiceControl = {
        id: 'sound', kind: 'choice', label: 'Listen', options: [{ label: 'Off' }, { label: 'Before' }, { label: 'After' }], value: 0,
        set: (v) => { hear.value = v; if (v && !loop && 'AudioContext' in globalThis) loop = new Loop(RATE); if (!v) { loop?.close(); loop = null; } listen(); },
      };
      const pace: ChoiceControl = { id: 'pace', kind: 'choice', label: 'Speed', options: [{ label: 'Step by step' }, { label: 'Sample by sample' }, { label: 'Fast' }], value: 1, set: (v) => (pace.value = v) };
      const step = () => {
        if (k < TAPS) { filter.step(k++); glow = 1; return; }
        if (k === TAPS) { trail.push([filter.line[0] / 32768, filter.out / 32768]); trail.shift(); drawn = false; }
        filter.take(input[now++ % input.length]);
        k = 0;
      };
      let drawn = false;
      // Begin in the middle of the first note, with a full trace.
      now = 700;
      for (let n = 0; n < WIDE * (TAPS + 1); n++) step();
      return {
        controls: [hear, kind, cut, pace],
        update(dt) {
          loop?.keep();
          clock += dt * PACE[pace.value];
          for (let n = 0; clock >= 1 && n < 200; clock--, n++) step();
          clock = Math.min(clock, 1);
          glow *= Math.exp(-dt * 5);
          const i = Math.min(TAPS - 1, Math.max(0, k - 1));
          for (let j = 0; j < TAPS; j++) {
            const lit = j === i ? 0.9 : 0.16;
            line.set(j, filter.line[j] / 32768, lit);
            // Drawn larger than life, or the small ones could not be seen.
            bars.set(j, (weights[j] / 32768) * (kind.value === 2 ? 1 : 2.2), lit);
          }
          const product = Math.abs(filter.line[i] * weights[i]);
          for (let j = 0; j < 16; j++) lamps.set(I.mul + j, (0.15 + ((Math.floor(product / 2 ** (j + 10)) & 1) ? 0.8 : 0)) * (0.35 + glow * 0.65), [1, 0.75, 0.3]);
          // Negative sums are shown the way the chip stores them.
          lamps.bits(I.sum, 32, filter.sum < 0 ? filter.sum + 2 ** 32 : filter.sum, [0.35, 0.7, 1], 0.8);
          const stage4 = Math.floor((clock % 1) * 4);
          for (let j = 0; j < 4; j++) lamps.set(I.loop + j, pace.value ? 0.4 : j === stage4 ? 1 : 0, [0.8, 1, 0.3]);
          const last = trail[WIDE - 1][1] * 32768;
          lamps.bits(I.out, 16, last < 0 ? last + 65536 : last, [0.4, 1, 0.6], 0.9);
          if (drawn) return;
          drawn = true;
          for (let x = 0; x < WIDE; x++) for (let half = 0; half < 2; half++) {
            const row = (q: number) => Math.round(Math.max(-1, Math.min(1, trail[q][half] * 1.25)) * -9 + 9.5);
            const [v, was] = [row(x), row(Math.max(0, x - 1))];
            for (let r = 0; r < HIGH / 2; r++) {
              const on = r >= Math.min(v, was) && r <= Math.max(v, was);
              screen.dot((r + (half * HIGH) / 2) * WIDE + x, on ? (half ? [130, 255, 170] : [255, 150, 90]) : [14, 24, 20]);
            }
          }
        },
      };
    },
  };
  return { stage, door };
}
