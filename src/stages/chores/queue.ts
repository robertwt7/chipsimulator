import type { RangeControl, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import { Lamps, plot } from '../lamps';
import type { Slot } from '../nodes';
import { LINES, Referee } from './work';

/** What the eight lines were used for in early IBM PCs. */
const WHO = ['Clock', 'Keyboard', 'Spare', 'Serial port 2', 'Serial port', 'Hard disk', 'Floppy disk', 'Printer'];
const [ASK, WIN, DONE]: Vec3[] = [[1, 0.5, 0.2], [0.5, 1, 0.4], [0.45, 0.65, 1]];
/** Seconds the processor spends on each. */
const LONG = 0.7;
const BAR = 24;

/** The 8259 deciding who may interrupt the processor. */
export function makeQueue(slot: Slot, w: number, d: number, inside: string): { stage: StageDef; door: Vec3 } {
  const S = Math.max(w, d);
  const h = S * 0.022;
  const at = plot(w, d, h);
  const B = { ask: at(0.2, 0.06, 0.32, 0.8), pick: at(0.38, 0.06, 0.5, 0.8), serve: at(0.56, 0.06, 0.68, 0.8), tally: at(0.74, 0.06, 0.98, 0.8), cpu: at(0.38, 0.86, 0.98, 0.96) };
  const door: Vec3 = [B.pick[0], h, B.pick[2]];
  const row = (i: number) => B.ask[2] + ((i + 0.5) / LINES - 0.5) * B.ask[5];
  const stage: StageDef = {
    id: `${slot.chip}/core`, parent: slot.parent, anchor: slot.anchor,
    title: 'Who goes first', short: 'Priorities',
    unit: 1e-6, size: Math.max(w * 1.45, d * 1.5), model: `queue:${w}x${d}`, yaw: 0.2, pitch: 0.86, backdrop: ['#5a2f56', '#180818'],
    mainChild: inside, linger: 1.2,
    story:
      'A key is pressed, the disk has found its place, the clock has ticked: all of them want the processor, and right now. This chip takes the eight calls and lets one through at a time. The names are those of early IBM PCs, where the clock came first and the printer last. Press harder on it and see what happens to the printer. The layout is ours, and everything is slowed down so that you can follow it.',
    facts: [['Lines', String(LINES)], ['With chips chained together', 'up to 64'], ['Size as drawn', `${(w / 1000).toFixed(1)} × ${(d / 1000).toFixed(1)} mm`]],
    parts: [
      { id: 'pick', name: 'Priority circuit', enter: inside, boxes: [B.pick], note: 'A chain of gates. Each line can go ahead only if nobody before it is asking.' },
      { id: 'ask', name: 'Requests', boxes: [B.ask], note: 'One bit for each line. It stays lit until the processor has time, so that no call is forgotten.' },
      { id: 'serve', name: 'In service', boxes: [B.serve], note: 'The one the processor is busy with. When it is finished, the program has to tell this chip.' },
      { id: 'tally', name: 'Served so far', boxes: [B.tally], note: 'Not part of the chip. It shows how often each line has had its turn.' },
      { id: 'cpu', name: 'To the processor', boxes: [B.cpu], note: 'One wire that says “somebody needs you”, and eight that say who.' },
    ],
    captions: WHO.map((text, i) => ({ text, at: [-0.47 * w, h, row(i)] as Vec3 })),
    build(kit) {
      kit.boxes([{ p: [0, h * 0.05, 0], s: [w, h * 0.1, d] }], { color: '#2b1a2a', rough: 0.6, edge: 0 });
      const lamps = new Lamps();
      const I = { ask: lamps.lay(B.ask, 1, LINES, '#7d4a2c'), pick: lamps.lay(B.pick, 1, LINES, '#4b6a3a'), serve: lamps.lay(B.serve, 1, LINES, '#4b6a3a'), tally: lamps.lay(B.tally, BAR, LINES, '#3a4058', [0.8, 0.5]), cpu: lamps.lay(B.cpu, 9, 1, '#7a6230') };
      lamps.draw(kit);
      const y = h * 1.7;
      const across = (a: typeof B.ask, b: typeof B.ask) => Array.from({ length: LINES }, (_, i) => ({ a: [a[0] + a[3] / 2, y, row(i)] as Vec3, b: [b[0] - b[3] / 2, y, row(i)] as Vec3, n: 1 }));
      kit.packets([...across(B.ask, B.pick), ...across(B.pick, B.serve), { a: [B.serve[0], y, B.serve[2] + B.serve[5] / 2], b: [B.serve[0], y, B.cpu[2] - B.cpu[5] / 2], n: 2 }], { size: S * 0.008, speed: S * 0.08, color: '#ffe6c0' });
      let ref = new Referee();
      let left = 0;
      const wants = Array.from({ length: LINES }, () => kit.rand() * 3);
      const restart = () => { ref = new Referee(turns.value); left = 0; };
      const load: RangeControl = {
        id: 'load', kind: 'range', label: 'How often each one calls', min: 0.03, max: 0.6, step: 0.01, value: 0.12, format: (v) => (v < 0.1 ? 'now and then' : v < 0.2 ? 'often' : 'all the time'), set: (v) => { load.value = v; restart(); },
        readout: () => { const s = ref.served; const sum = s.reduce((a, b) => a + b, 0); return sum < 8 ? 'The processor takes one call at a time.' : `${sum} calls served: ${s[0]} for the clock, ${s[LINES - 1]} for the printer.`; },
      };
      const turns: ToggleControl = { id: 'turns', kind: 'toggle', label: 'Take turns', value: false, set: (v) => { turns.value = v; restart(); }, readout: () => (turns.value ? 'Whoever has just been served goes to the back of the line. The chip can do this too.' : 'The line nearest the back always wins, which suits a clock that must not miss a beat.') };
      return {
        controls: [load, turns],
        update(dt) {
          wants.forEach((_, i) => { if ((wants[i] -= dt) < 0) { ref.ask(i); wants[i] = (0.4 + kit.rand() * 1.2) / load.value; } });
          left -= dt;
          if (left < 0) {
            if (ref.busy >= 0) { ref.finish(); left = 0.18; }
            else if (ref.begin() >= 0) left = LONG;
          }
          const [up, down] = [Math.min(1, dt * 14), Math.min(1, dt * 5)];
          const next = ref.next();
          const most = Math.max(BAR, ...ref.served);
          for (let i = 0; i < LINES; i++) {
            lamps.ease(I.ask + i, ref.asking[i] ? 1 : 0, ASK, up, down);
            lamps.ease(I.pick + i, i === next ? 0.9 : 0, WIN, up, down);
            lamps.ease(I.serve + i, i === ref.busy ? 1.3 : 0, WIN, up, down);
            for (let k = 0; k < BAR; k++) lamps.ease(I.tally + i * BAR + k, ref.served[i] > (k * most) / BAR ? 0.8 : 0, DONE, up, down);
          }
          for (let k = 0; k < 9; k++) lamps.ease(I.cpu + k, ref.busy >= 0 && (!k || ((8 + ref.busy) >> (8 - k)) & 1) ? 1 : 0, [1, 0.85, 0.4], up, down);
        },
      };
    },
  };
  return { stage, door };
}
