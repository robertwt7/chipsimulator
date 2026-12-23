import * as THREE from 'three/webgpu';
import { dieShade, tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { Box, RangeControl, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import type { Slot } from '../nodes';
import { Speaker } from './speaker';
import { COUNTER_BITS, hertz, loudness, noteName, numberFor, PITCH_BITS, pitchOf, shape, stir, TUNE, WAVES } from './voice';

const BARS = 96;
/** Bars drawn a second. */
const RATE = 30;
/** The picture runs this much slower than the sound. */
const SLOWER = 400;
const BEAT = 0.42;

/** One voice of the SID at work. `w` and `d` are its size on the die, µm. */
export function makeNote(slot: Slot, w: number, d: number, next: string): { stage: StageDef; door: Vec3 } {
  const S = Math.max(w, d);
  const h = S * 0.022;
  const at = (u0: number, v0: number, u1: number, v1: number, tall = h): Box => [((u0 + u1) / 2 - 0.5) * w, tall / 2, ((v0 + v1) / 2 - 0.5) * d, (u1 - u0) * w, tall, (v1 - v0) * d];
  const B = { pitch: at(0.03, 0.04, 0.62, 0.14), count: at(0.03, 0.2, 0.78, 0.33), add: at(0.82, 0.04, 0.97, 0.33), wave: at(0.03, 0.4, 0.78, 0.64), loud: at(0.82, 0.4, 0.97, 0.96), out: at(0.03, 0.72, 0.78, 0.96) };
  const door: Vec3 = [B.add[0], B.add[4], B.add[2]];
  const tall = S * 0.13;
  const stage: StageDef = {
    id: `${slot.chip}/core`, parent: slot.parent, anchor: slot.anchor,
    title: 'How a chip makes a note', short: 'One voice',
    unit: 1e-6, size: Math.max(w * 1.3, d * 1.6), model: `note:${w}x${d}`, focus: [0, 0, d * 0.02], yaw: 0.2, pitch: 0.82, backdrop: ['#5b3a7a', '#120a1c'],
    mainChild: next, linger: 1.2,
    story:
      'The music of the Commodore 64 starts with a counter. A million times a second the chip adds a number to it, and when it is full it starts again from zero. A larger number fills it sooner, which is a higher note. The value of the counter is bent into a wave, made louder and softer, and sent to the loudspeaker. The picture runs 400 times slower than the sound. The layout is ours.',
    facts: [['Voices on the chip', '3'], ['Highest note', 'just under 4,000 Hz'], ['Size as drawn', `${(w / 1000).toFixed(1)} × ${(d / 1000).toFixed(1)} mm`]],
    parts: [
      { id: 'add', name: 'Adder', enter: next, boxes: [B.add], note: 'Adds the pitch to the counter on every tick. It is made of the same few kinds of gates as any other adder.' },
      { id: 'pitch', name: 'Pitch', boxes: [B.pitch], note: `A number of ${PITCH_BITS} bits, written by the program. This is all the processor has to do to change the note.` },
      { id: 'count', name: 'Counter', boxes: [B.count], note: `${COUNTER_BITS} bits. The largest is on the left and changes slowest: it goes round once for each wave of the sound. The small ones change too fast to draw, so they stay half lit.` },
      { id: 'wave', name: 'Wave', boxes: [[B.wave[0], tall / 2, B.wave[2], B.wave[3], tall, B.wave[5]]], note: 'The top bits of the counter, seen over time. Left as they are, they make a sawtooth. Flipped halfway, they make a triangle. The top bit alone makes a pulse.' },
      { id: 'loud', name: 'Loudness', boxes: [[B.loud[0], tall / 2, B.loud[2], B.loud[3], tall, B.loud[5]]], note: 'A second counter that rises quickly when a note starts, settles, and falls when it ends. Without it every note would sound like a doorbell.' },
      { id: 'out', name: 'Sound', boxes: [[B.out[0], tall / 2, B.out[2], B.out[3], tall, B.out[5]]], note: 'The wave multiplied by the loudness, as a voltage. A filter and an amplifier follow.' },
    ],
    build(kit) {
      const k = 1950 / S;
      kit.boxes([{ p: [0, h * 0.05, 0], s: [w, h * 0.1, d] }], { color: '#2a1c40', rough: 0.6, edge: 0 });
      const bitsOf = ([x, , z, sx, , sz]: Box, n: number): BoxItem[] => Array.from({ length: n }, (_, i) => ({ p: [x - sx / 2 + ((i + 0.5) * sx) / n, h / 2, z], s: [(sx / n) * 0.8, h, sz] }));
      const bits = t.uniformArray(new Array(PITCH_BITS + COUNTER_BITS).fill(0), 'float');
      const on = t.vertexStage(bits.element(t.int(t.instanceIndex)));
      const cells = [...bitsOf(B.pitch, PITCH_BITS), ...bitsOf(B.count, COUNTER_BITS)];
      kit.boxes(cells.map((b, i) => ({ ...b, c: i < PITCH_BITS ? '#4b63b8' : '#8a5a2c' })), { metal: 0.6, rough: 0.35, edge: 0.3, glow: t.mix(t.color('#6fa8ff'), t.color('#ffc04a'), t.step(PITCH_BITS, t.vertexStage(t.float(t.instanceIndex)))).mul(on).mul(1.1) });
      kit.boxes([{ p: [B.add[0], B.add[1], B.add[2]], s: [B.add[3], B.add[4], B.add[5]] }], { color: '#ffb03a', metal: 0.65, rough: 0.38, edge: 0.3, shade: dieShade([0.045, 0.16, 0.6, 2.2].map((f) => f * k), 0.16), glow: t.color('#ffb03a').mul(t.sin(kit.time.mul(9)).mul(0.5).add(0.5).pow(4)).mul(0.3) });
      const floor = (b: Box, c: string): BoxItem => ({ p: [b[0], h * 0.18, b[2]], s: [b[3], h * 0.2, b[5]], c });
      kit.boxes([floor(B.wave, '#40305e'), floor(B.loud, '#5e3048'), floor(B.out, '#20503c')], { metal: 0.4, rough: 0.5, edge: 0.4 });
      const scope = (b: Box, color: string) => {
        const mesh = kit.boxes(Array.from({ length: BARS }, (_, i) => ({ p: [b[0] - b[3] / 2 + ((i + 0.5) * b[3]) / BARS, h, b[2]] as Vec3, s: [(b[3] / BARS) * 0.78, h, b[5] * 0.8] as Vec3 })), { color, metal: 0.3, rough: 0.4, edge: 0, glow: t.color(color).mul(t.positionLocal.y.div(tall)).mul(0.7) });
        return (i: number, v: number) => {
          const y = h * 0.3 + Math.max(0.004, v) * tall;
          m.makeScale((b[3] / BARS) * 0.78, y, b[5] * 0.8).setPosition(b[0] - b[3] / 2 + ((i + 0.5) * b[3]) / BARS, y / 2, b[2]);
          mesh.setMatrixAt(i, m);
          mesh.instanceMatrix.needsUpdate = true;
        };
      };
      const m = new THREE.Matrix4();
      const [wave, out] = [scope(B.wave, '#c79bff'), scope(B.out, '#7dffb0')];
      const loud = kit.boxes([{ p: [0, 0, 0], s: [B.loud[3] * 0.6, 1, B.loud[5] * 0.86] }], { color: '#ff7a9c', metal: 0.3, rough: 0.4, edge: 0, glow: t.color('#ff7a9c').mul(0.35) });
      loud.position.set(B.loud[0], 0, B.loud[2]);

      const y = h * 1.6;
      const mid = (b: Box, u = 0, v = 0): Vec3 => [b[0] + u * b[3], y, b[2] + v * b[5]];
      const hops: [Vec3, Vec3][] = [[mid(B.pitch, 0.5), mid(B.add, -0.4, -0.28)], [mid(B.add, -0.4, 0.28), mid(B.count, 0.5)], [mid(B.count, -0.46, 0.5), mid(B.wave, -0.46, -0.45)], [mid(B.loud, -0.5, 0.25), mid(B.out, 0.5)]];
      kit.packets(hops.map(([a, b]) => ({ a, b, n: 3 })), { size: S * 0.009, speed: S * 0.12, color: '#fff0b8' });

      let [counter, random, clock, hiss, step, sample] = [0, 0x7ffff8, 0, 0, 0, 0];
      const past = Array.from({ length: BARS }, () => [0, 0]);
      const envelope = { attack: 0.03, decay: 0.35, sustain: 0.55, release: 0.22 };
      let speaker: Speaker | null = null;
      const note: RangeControl = {
        id: 'note', kind: 'range', label: 'Note', min: -24, max: 24, step: 1, value: TUNE[0][0], format: (v) => `${noteName(Math.round(v))}, ${Math.round(hertz(Math.round(v)))} Hz`,
        set: (v) => { note.value = Math.round(v); tune.value = false; clock = 0; },
        readout: () => { const n = numberFor(hertz(note.value)); return `The program writes ${n.toLocaleString('en-US')}. Added a million times a second, that fills the counter ${pitchOf(n).toFixed(1)} times a second.`; },
      };
      const kind: RangeControl = { id: 'wave', kind: 'range', label: 'Wave', min: 0, max: 3, step: 1, value: 2, format: (v) => WAVES[Math.round(v)], set: (v) => (kind.value = Math.round(v)) };
      const tune: ToggleControl = { id: 'tune', kind: 'toggle', label: 'Play a tune', value: true, set: (v) => { tune.value = v; clock = 0; } };
      const sound: ToggleControl = {
        id: 'sound', kind: 'toggle', label: 'Sound on', value: false,
        set: (v) => {
          sound.value = v;
          speaker?.close();
          speaker = v ? new Speaker() : null;
        },
        readout: () => (sound.value ? 'Your browser is playing the same waves at the same pitch. It leaves out the filter.' : 'Silent until you switch it on.'),
      };
      return {
        controls: [sound, note, kind, tune],
        update(dt) {
          clock += dt;
          const long = tune.value ? TUNE[step][1] * BEAT : 1.5;
          if (clock > long) {
            clock = 0;
            if (tune.value) {
              step = (step + 1) % TUNE.length;
              note.value = TUNE[step][0];
            }
          }
          const pitch = numberFor(hertz(note.value));
          const level = loudness(envelope, clock, long * 0.72);
          const shapeNow = WAVES[kind.value];
          speaker?.set(shapeNow, pitchOf(pitch), level);

          const turns = pitchOf(pitch) / SLOWER;
          sample += dt * RATE;
          while (sample > 1) {
            sample--;
            counter = (counter + (turns / RATE) * 2 ** COUNTER_BITS) % 2 ** COUNTER_BITS;
            // Sixteen new random values for each turn of the counter.
            for (hiss += (turns / RATE) * 16; hiss > 1; hiss--) random = stir(random);
            const v = shape(shapeNow, counter, random);
            past.push([v, v * level]);
            past.shift();
          }
          past.forEach(([a, b], i) => { wave(i, a); out(i, b); });
          loud.scale.y = Math.max(0.01, level) * tall;
          loud.position.y = loud.scale.y / 2 + h * 0.3;
          for (let i = 0; i < PITCH_BITS; i++) bits.array[i] = (pitch >> (PITCH_BITS - 1 - i)) & 1;
          for (let i = 0; i < COUNTER_BITS; i++) {
            // Flips a second. Anything faster than the eye can follow is shown as half on.
            const fast = turns * 2 ** (i + 1) > 6;
            bits.array[PITCH_BITS + i] = fast ? 0.35 : Math.floor(counter / 2 ** (COUNTER_BITS - 1 - i)) & 1;
          }
        },
      };
    },
  };
  return { stage, door };
}
