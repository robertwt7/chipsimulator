import type { RangeControl, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import { Lamps, plot } from '../lamps';
import type { Slot } from '../nodes';
import { HIGH, WIDE } from '../picture/raster';
import { picturePart, Screen } from '../picture/screen';
import { frame, FRAME, Receiver } from './work';

const TEXT = 'HELLO CHIP ';
/** Looks at the wire each second. There are sixteen for a bit. */
const PACE = 30;
/** Bits of wire on the television. */
const SHOWN = 16;
const [SEND, WIRE, TAKE]: Vec3[] = [[0.35, 0.6, 1], [1, 0.85, 0.35], [0.4, 1, 0.6]];
const letterOf = (n: number) => (n > 32 && n < 127 ? String.fromCharCode(n) : n === 32 ? '␣' : '?');

/** A serial port talking to itself down a wire. `room` is the number of letters it can hold until someone fetches them. */
export function makeSerial(slot: Slot, w: number, d: number, inside: string, room: number): { stage: StageDef; door: Vec3 } {
  const S = Math.max(w, d);
  const h = S * 0.022;
  const at = plot(w, d, h);
  const B = { letter: at(0.03, 0.06, 0.79, 0.16), out: at(0.03, 0.22, 0.97, 0.34), look: at(0.03, 0.45, 0.62, 0.52), decide: at(0.68, 0.43, 0.97, 0.54), in: at(0.03, 0.62, 0.97, 0.74), room: at(0.03, 0.82, 0.97, 0.95) };
  const door: Vec3 = [B.decide[0], h, B.decide[2]];
  const stage: StageDef = {
    id: `${slot.chip}/core`, parent: slot.parent, anchor: slot.anchor,
    title: 'One bit after another', short: 'Serial port',
    unit: 1e-6, size: Math.max(w * 1.45, d * 1.68), model: `serial:${w}x${d}:${room}`, focus: [0, 0, -d * 0.2], yaw: 0.2, pitch: 0.82, backdrop: ['#1c5a52', '#04140f'],
    mainChild: inside, linger: 1.2,
    story:
      'A computer handles all eight bits of a letter at once, but a telephone line or a thin cable carries only one. This chip lines them up and sends them in turn. At the other end the same kind of chip gathers them again. No clock comes along with them, so the receiver starts its own when a letter begins and looks in the middle of every bit. Here the chip talks to itself. The layout is ours, and it runs thousands of times slower.',
    facts: [['On the wire for each letter', '10 bits'], ...(room > 4 ? [['Letters it can hold', String(room)] as [string, string]] : []), ['Size as drawn', `${(w / 1000).toFixed(1)} × ${(d / 1000).toFixed(1)} mm`]],
    parts: [
      { id: 'decide', name: 'Bit decision', enter: inside, boxes: [B.decide], note: 'Lights up when the receiver makes up its mind about a bit. It does so in the middle, as far as it can get from the edges, where the wire is changing.' },
      { id: 'letter', name: 'Letter to send', boxes: [B.letter], note: 'Eight bits from the processor. While they go out, the processor can do something else.' },
      { id: 'out', name: 'Sender', boxes: [B.out], note: 'A 0 to announce the letter, its eight bits, and a 1 to finish. The bright one is on the wire now.' },
      { id: 'look', name: 'Receiver’s clock', boxes: [B.look], note: 'Counts to sixteen for every bit. It starts when the wire drops, so it can only drift for the length of one letter.' },
      { id: 'in', name: 'Receiver', boxes: [B.in], note: 'The bits it has decided on, filling up from the left. If the last one is not a 1, something went wrong.' },
      { id: 'room', name: 'Waiting letters', boxes: [B.room], note: `Letters stay here until the processor fetches them.${room > 4 ? ' Earlier chips had room for only one, and if the processor was busy a letter was lost.' : ''}` },
      picturePart(w, d, 'Not part of the chip. The upper trace is the wire. The dots below it show where the receiver looked, and what it saw: high for 1, low for 0.'),
    ],
    build(kit) {
      kit.boxes([{ p: [0, h * 0.05, 0], s: [w, h * 0.1, d] }], { color: '#12302b', rough: 0.6, edge: 0 });
      const lamps = new Lamps();
      const I = { letter: lamps.lay(B.letter, 8, 1, '#40589e'), out: lamps.lay(B.out, FRAME, 1, '#40589e'), look: lamps.lay(B.look, 16, 1, '#5b5540'), decide: lamps.lay(B.decide, 1, 1, '#5f6a3a'), in: lamps.lay(B.in, FRAME, 1, '#356b4a'), room: lamps.lay(B.room, room, 1, '#4c4466') };
      lamps.draw(kit);
      const y = h * 1.7;
      const mid = (b: typeof B.in, u = 0, v = 0): Vec3 => [b[0] + u * b[3], y, b[2] + v * b[5]];
      kit.packets([[mid(B.letter, 0, 0.5), mid(B.out, -0.1, -0.5)], [mid(B.out, 0.36, 0.5), mid(B.decide, 0, -0.5)], [mid(B.look, 0.5), mid(B.decide, -0.5)], [mid(B.decide, 0, 0.5), mid(B.in, 0.36, -0.5)], [mid(B.in, 0, 0.5), mid(B.room, 0, -0.5)]].map(([a, b]) => ({ a, b, n: 2 })), { size: S * 0.009, speed: S * 0.1, color: '#d8ffe8' });

      const screen = new Screen(kit, w, d);
      let link = new Receiver();
      /** Sixteenths of a bit since the start, by the sender's clock and by the receiver's. */
      let [sent, looked, spare, glow, held, fetch] = [0, 0, 0, 0, 0, 0];
      let words: string[] = [];
      const wire: number[] = new Array(SHOWN * 16).fill(1);
      const marks: number[] = new Array(SHOWN * 16).fill(-1);
      const gap = () => (pause.value ? 6 : 0);
      const levelAt = (k: number) => {
        const bit = Math.floor(k / 16) - 2;
        if (bit < 0) return 1;
        const place = bit % (FRAME + gap());
        return place < FRAME ? frame(TEXT.charCodeAt(Math.floor(bit / (FRAME + gap())) % TEXT.length))[place] : 1;
      };
      const restart = () => { link = new Receiver(); [sent, looked, held, fetch] = [0, 0, 0, 0]; words = []; };
      const off: RangeControl = {
        id: 'off', kind: 'range', label: 'Receiver’s clock', min: -10, max: 10, step: 0.5, value: 0, format: (v) => (v ? `${Math.abs(v)}% too ${v > 0 ? 'fast' : 'slow'}` : 'exact'),
        set: (v) => { off.value = v; restart(); },
        readout: () => (words.length ? `Sent HELLO CHIP. Received ${words.slice(-14).join('')}` : 'Waiting for the first letter.') + (Math.abs(off.value) > 4.5 ? '. It drifts by half a bit before the letter is over, so it looks at the wrong one.' : ''),
      };
      const pause: ToggleControl = { id: 'pause', kind: 'toggle', label: 'Pause after each letter', value: true, set: (v) => { pause.value = v; restart(); } };
      return {
        controls: [off, pause],
        update(dt) {
          spare += dt * PACE;
          for (let n = 0; spare > 1 && n < 60; spare--, n++) {
            const level = levelAt(sent++);
            wire.push(level); wire.shift();
            marks.push(-1); marks.shift();
            for (; looked < sent * (1 + off.value / 100); looked++) {
              const before = link.got.length;
              if (link.look(levelAt(Math.floor(looked / (1 + off.value / 100))))) { glow = 1; marks[marks.length - 1] = link.bits.length ? link.bits[link.bits.length - 1] : 1; }
              if (link.got.length > before) { words.push(letterOf(link.got[before].letter)); held = Math.min(room, held + 1); }
            }
          }
          spare = Math.min(spare, 1);
          glow *= Math.exp(-dt * 6);
          // The processor comes by now and then and takes everything.
          if ((fetch += dt) > (room > 4 ? 90 : 14)) { fetch = 0; held = 0; }
          const bit = Math.floor(sent / 16) - 2;
          const step = FRAME + gap();
          const letter = TEXT.charCodeAt(Math.max(0, Math.floor(bit / step)) % TEXT.length);
          const place = bit < 0 ? -1 : bit % step;
          for (let i = 0; i < 8; i++) lamps.set(I.letter + i, (letter >> i) & 1 ? 0.9 : 0, SEND);
          frame(letter).forEach((v, i) => lamps.set(I.out + i, i === place ? (v ? 1.6 : 0.35) : i > place && v ? 0.45 : 0, i === place ? WIRE : SEND));
          for (let i = 0; i < 16; i++) lamps.set(I.look + i, link.count >= 0 && i === link.count % 16 ? 1.2 : i === 8 ? 0.15 : 0, WIRE);
          lamps.set(I.decide, glow * 1.3, [0.8, 1, 0.3]);
          const { bits } = link;
          for (let i = 0; i < FRAME; i++) lamps.set(I.in + i, i < bits.length ? (bits[i] ? 1 : 0.14) : 0, TAKE);
          for (let i = 0; i < room; i++) lamps.ease(I.room + i, i < held ? 0.8 : 0, [0.75, 0.6, 1], Math.min(1, dt * 8));
          const back: Vec3 = [8, 26, 22];
          for (let x = 0; x < WIDE; x++) {
            const k = Math.floor((x * SHOWN * 16) / WIDE);
            const v = wire[k];
            const last = x ? wire[k - 4] : v;
            const mark = Math.max(...marks.slice(k, k + 4));
            for (let r = 0; r < HIGH; r++) {
              const line = r === (v ? 6 : 17) || (v !== last && r >= 6 && r <= 17);
              const dot = mark >= 0 && Math.abs(r - (mark ? 25 : 35)) < 2;
              screen.dot(r * WIDE + x, line ? [255, 220, 110] : dot ? [120, 255, 160] : back);
            }
          }
        },
      };
    },
  };
  return { stage, door };
}
