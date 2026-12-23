import type { RangeControl, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import { Lamps, plot } from '../lamps';
import type { Slot } from '../nodes';
import { HIGH, WIDE } from '../picture/raster';
import { picturePart, Screen } from '../picture/screen';
import { Speaker } from '../sound/speaker';
import { hertz, noteName, TUNE } from '../sound/voice';
import { CLOCK, Counter, startFor } from './work';

const BITS = 16;
const BEAT = 0.42;
/** The picture runs this much slower than the chip. */
const SLOWER = 400;
const AMBER: Vec3 = [1, 0.62, 0.2];
const BLUE: Vec3 = [0.35, 0.6, 1];

/** One counter of the 8253, beeping. `w` and `d` are its size on the die, µm. */
export function makeTimer(slot: Slot, w: number, d: number, inside: string): { stage: StageDef; door: Vec3 } {
  const S = Math.max(w, d);
  const h = S * 0.022;
  const at = plot(w, d, h);
  const B = { start: at(0.03, 0.06, 0.97, 0.18), load: at(0.03, 0.23, 0.97, 0.28), count: at(0.03, 0.33, 0.97, 0.47), half: at(0.03, 0.56, 0.44, 0.7), flip: at(0.55, 0.56, 0.97, 0.7), others: at(0.03, 0.8, 0.97, 0.95) };
  const door: Vec3 = [B.half[0], h, B.half[2]];
  const stage: StageDef = {
    id: `${slot.chip}/core`, parent: slot.parent, anchor: slot.anchor,
    title: 'Counting down to a beep', short: 'One counter',
    unit: 1e-6, size: Math.max(w * 1.45, d * 1.68), model: `timer:${w}x${d}`, focus: [0, 0, -d * 0.2], yaw: 0.2, pitch: 0.82, backdrop: ['#5d4a1c', '#1a1204'],
    mainChild: inside, linger: 1.2,
    story:
      'This chip counts, so that the processor does not have to. A program writes a number. The counter runs from it down to 1, over and over, and halfway through each run it flips a switch. Joined to a loudspeaker, that switch beeps: a smaller number means a higher note. This is the chip that made the IBM PC beep. The layout is ours, and the picture runs 400 times slower than the sound.',
    facts: [['Counters on the chip', '3'], ['Ticks a second in a PC', '1,193,182'], ['Size as drawn', `${(w / 1000).toFixed(1)} × ${(d / 1000).toFixed(1)} mm`]],
    parts: [
      { id: 'half', name: 'Halfway detector', enter: inside, boxes: [B.half], note: 'Notices when half of the count has gone, and again when it reaches the end.' },
      { id: 'start', name: 'Starting number', boxes: [B.start], note: `${BITS} bits, written by the program, with the largest on the left. The clock, divided by this number, is the note.` },
      { id: 'load', name: 'Reload', boxes: [B.load], note: 'Lights up when the count is over and the starting number is copied down again.' },
      { id: 'count', name: 'Counter', boxes: [B.count], note: 'Goes down by one on every tick. The bits on the right change too fast to draw, so they stay half lit.' },
      { id: 'flip', name: 'Output', boxes: [B.flip], note: 'One bit that remembers which half we are in. It drives the pin of the chip.' },
      { id: 'others', name: 'The other two counters', boxes: [B.others], note: 'They work in the same way. In the IBM PC one of them kept the time of day and the other told the memory when to refresh itself.' },
      picturePart(w, d, 'Not part of the chip. The upper trace is the count, falling and starting again. The lower one is the output pin, which is all the loudspeaker gets.'),
    ],
    build(kit) {
      kit.boxes([{ p: [0, h * 0.05, 0], s: [w, h * 0.1, d] }], { color: '#2b2410', rough: 0.6, edge: 0 });
      const lamps = new Lamps();
      const I = { start: lamps.lay(B.start, BITS, 1, '#40589e'), load: lamps.lay(B.load, BITS, 1, '#4a4438'), count: lamps.lay(B.count, BITS, 1, '#7d5a2c'), half: lamps.lay(B.half, 1, 1, '#5f6a3a'), flip: lamps.lay(B.flip, 1, 1, '#6b3a48'), others: lamps.lay(B.others, BITS, 2, '#4d4536') };
      lamps.draw(kit);
      const y = h * 1.7;
      const mid = (b: typeof B.half, u = 0, v = 0): Vec3 => [b[0] + u * b[3], y, b[2] + v * b[5]];
      kit.packets([[mid(B.start, -0.3, 0.5), mid(B.count, -0.3, -0.5)], [mid(B.start, 0.3, 0.5), mid(B.count, 0.3, -0.5)], [mid(B.count, -0.28, 0.5), mid(B.half, 0, -0.5)], [mid(B.half, 0.5), mid(B.flip, -0.5)]].map(([a, b]) => ({ a, b, n: 3 })), { size: S * 0.009, speed: S * 0.12, color: '#fff0b8' });

      const screen = new Screen(kit, w, d);
      const trail: [number, number][] = Array.from({ length: WIDE }, () => [0, 0]);
      const counter = new Counter(startFor(440));
      const spare = [new Counter(65536), new Counter(65536)];
      spare[1].left = 21000;
      let speaker: Speaker | null = null;
      let [clock, step, sample, flash, turned] = [0, 0, 0, 0, 0];

      const note: RangeControl = {
        id: 'note', kind: 'range', label: 'Note', min: -24, max: 24, step: 1, value: TUNE[0][0], format: (v) => `${noteName(Math.round(v))}, ${Math.round(hertz(Math.round(v)))} Hz`,
        set: (v) => { note.value = Math.round(v); tune.value = false; clock = 0; },
        readout: () => `The program writes ${counter.start.toLocaleString('en-US')}. The clock ticks that often ${Math.round(CLOCK / counter.start).toLocaleString('en-US')} times a second.`,
      };
      const tune: ToggleControl = { id: 'tune', kind: 'toggle', label: 'Play a tune', value: true, set: (v) => { tune.value = v; clock = 0; } };
      const sound: ToggleControl = {
        id: 'sound', kind: 'toggle', label: 'Sound on', value: false, set: (v) => { sound.value = v; speaker?.close(); speaker = v ? new Speaker() : null; },
        readout: () => (sound.value ? 'On or off is all it knows, so every note is equally loud.' : 'Silent until you switch it on.'),
      };
      return {
        controls: [sound, note, tune],
        update(dt) {
          clock += dt;
          const long = tune.value ? TUNE[step][1] * BEAT : 1e9;
          if (clock > long) { clock = 0; step = (step + 1) % TUNE.length; note.value = TUNE[step][0]; }
          const start = startFor(hertz(note.value));
          if (start !== counter.start) { counter.start = start; counter.left = Math.min(counter.left, start); }
          // A short gap, or two equal notes would run together.
          const quiet = tune.value && clock > long - 0.05;
          speaker?.set('Pulse', CLOCK / start, quiet ? 0 : 0.7);
          sample += dt * 30;
          for (; sample > 1; sample--) {
            const before = counter.left;
            counter.tick(Math.round(CLOCK / SLOWER / 30));
            if (counter.left > before) flash = 1;
            trail.push([counter.left / counter.start, +counter.high]);
            trail.shift();
            spare.forEach((c, k) => c.tick(Math.round(CLOCK / SLOWER / 30) * (k ? 3 : 1)));
            turned = 1;
          }
          flash *= Math.exp(-dt * 7);
          const fast = (i: number, a: Counter) => CLOCK / SLOWER / 2 ** (BITS - i) > 4 && 2 ** (BITS - 1 - i) < a.start;
          const spin = (from: number, a: Counter, tone: Vec3, on: number) => { for (let i = 0; i < BITS; i++) lamps.set(from + i, fast(i, a) ? on * 0.35 : Math.floor(a.left / 2 ** (BITS - 1 - i)) & 1 ? on : 0, tone); };
          lamps.bits(I.start, BITS, counter.start, BLUE);
          for (let i = 0; i < BITS; i++) lamps.set(I.load + i, flash * 0.9, [1, 0.95, 0.8]);
          spin(I.count, counter, AMBER, 0.9);
          spin(I.others, spare[0], AMBER, 0.4);
          spin(I.others + BITS, spare[1], AMBER, 0.4);
          lamps.ease(I.half, Math.abs(counter.left / counter.start - 0.5) < 0.06 || flash > 0.5 ? 1.2 : 0, [0.8, 1, 0.3], 1, Math.min(1, dt * 8));
          lamps.set(I.flip, counter.high ? 1 : 0, [1, 0.4, 0.55]);
          if (!turned) return;
          turned = 0;
          for (let x = 0; x < WIDE; x++) for (let v = 0; v < HIGH; v++) {
            const [a, b] = trail[x];
            const last = x ? trail[x - 1][1] : b;
            const row = b ? 25 : 35;
            const on = v === row || (last !== b && v >= 25 && v <= 35);
            screen.dot(v * WIDE + x, v < 20 ? (19 - v < 1 + a * 16 && v > 1 ? [255, 176, 70] : [24, 20, 12]) : on ? [255, 120, 150] : [24, 20, 12]);
          }
        },
      };
    },
  };
  return { stage, door };
}
