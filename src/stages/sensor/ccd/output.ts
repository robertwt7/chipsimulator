import * as THREE from 'three/webgpu';
import { tsl as t } from '../../../engine/kit';
import type { BoxItem } from '../../../engine/kit';
import type { Part, RangeControl, StageDef, ToggleControl, Vec3 } from '../../../engine/types';
import { familiar } from '../../familiar';
import { hit, span } from '../../flat/dims';
import { HIGH, WIDE } from '../../picture/raster';
import type { Sensor } from '../pixels';
import { BEATS, height, pixelOf, rest } from './charge';

const PIXELS = 2;
/** Electrons that one drawn ball stands for, and the volts one of them makes, as Kodak gives for its KAF-0402. */
const [EACH, VOLTS] = [1000, 10e-6];
const BALLS = 150;
const ROUND = 3;
/** Balls in each packet, over and over: a bright spot, a dark one, and so on. */
const LOAD = [16, 5, 11, 0, 14, 8, 2, 12];
/** Heights beyond the last pixel. They never change, apart from the gate that empties the spot. */
const [LAST, SPOT, CLOSED, OPENED, DRAIN] = [-0.5, -3.2, 0, -3.6, -4];

/** The last two pixels of the output line, and what turns their charge into a voltage. Cut open along the way the charge goes. */
export function makeOutput(slot: { chip: string; parent: string; anchor: Vec3 }, s: Sensor, inside: string): { stage: StageDef; door: Vec3 } {
  const P = s.um;
  const phases = s.phases ?? 2;
  const one = pixelOf(phases);
  const widths = phases === 2 ? [0.19, 0.31, 0.19, 0.31] : [1 / 3, 1 / 3, 1 / 3];
  // Every stretch of silicon from left to right, with the four that follow the last pixel.
  const tail = [0.24, 0.4, 0.24, 0.3];
  const long = [...Array.from({ length: PIXELS }, () => widths).flat(), ...tail].map((v) => v * P);
  const total = long.reduce((a, b) => a + b, 0);
  const starts = long.map((_, i) => long.slice(0, i).reduce((a, b) => a + b, 0) - total * 0.6);
  const N = PIXELS * one.length;
  const [GATE, NODE, RESET, SINK] = [N, N + 1, N + 2, N + 3];
  const D = P * 0.8;
  const u = P * 0.14;
  const deep = P * 0.98;
  const film = P * 0.012;
  const gate = P * 0.05;
  /** The top of the hilly floor for a height in the model, µm. Zero is the surface of the silicon. */
  const floor = (v: number) => (v - 1.6) * u;
  const mid = (i: number) => starts[i] + long[i] / 2;
  const end = starts[SINK] + long[SINK];
  const amp = end + P * 0.55;
  const door: BoxItem = span(amp - P * 0.09, amp + P * 0.09, film, film + gate, -D * 0.4, D * 0.4);
  const legs: BoxItem[] = [span(amp - P * 0.3, amp - P * 0.1, -P * 0.05, film, -D * 0.4, D * 0.4), span(amp + P * 0.1, amp + P * 0.3, -P * 0.05, film, -D * 0.4, D * 0.4)];
  const right = amp + P * 0.42;
  const left = starts[0] - P * 0.12;
  const wire = P * 0.3;
  const size = (right - left) * 1.14;
  const [bw, bh] = [P * 2.1, (P * 2.1 * HIGH) / WIDE];
  const board: Vec3 = [(left + right) / 2, wire + P * 0.02 + bh / 2, -D * 0.5 - P * 0.45];
  const thing = familiar(size * 1e-6, 1e-6, [left + P * 0.55, -deep, D * 1.05]);
  const over = (i: number, wideness = 0.94): BoxItem => {
    // The gates with a step reach over their neighbours, as they were laid down second.
    const high = phases === 2 && i % 2 === 0;
    const w = long[i] * (high ? 1.14 : wideness);
    return span(mid(i) - w / 2, mid(i) + w / 2, film + (high ? gate * 0.9 : 0), film + gate * (high ? 1.9 : 1), -D / 2, D / 2);
  };
  const story = phases === 2
    ? 'Two sets of gates take turns. When one is switched on, it pulls the floor under it down and the electrons run there. A step built into the silicon keeps them from running back.'
    : 'Three sets of gates take turns. When the next one is switched on, it pulls the floor under it down and the electrons run there, while the one behind them is switched off.';
  const parts: Part[] = [
    { id: 'amp', name: 'Output transistor', enter: inside, boxes: [hit(door), ...legs.map(hit)], note: 'Its gate is wired to the counting spot. A few thousand electrons are enough to change the current through it, and that signal is strong enough to leave the chip.' },
    { id: 'gates', name: 'Gates', boxes: Array.from({ length: N }, (_, i) => hit(over(i))), note: 'Strips of silicon made of many small crystals, on a thin film of glass. No current flows into them. Their voltage alone pushes and pulls on the electrons below.' },
    { id: 'floor', name: 'The floor', boxes: [[(starts[0] + starts[N]) / 2, floor(-1.4) - u, 0, starts[N] - starts[0], u * 4, D]], note: 'You could not touch this. The silicon is solid, and the height shows how strongly the electrons are pulled at each place: they run downhill, like water.' },
    { id: 'spot', name: 'Counting spot', boxes: [[mid(NODE), floor(SPOT) + u, 0, long[NODE], u * 2.5, D]], note: 'A tiny island. Every electron that lands on it changes its voltage a little, so the voltage tells how many came.' },
    { id: 'reset', name: 'Emptying gate', boxes: [hit(over(RESET))], note: 'Opens before each new packet and lets the old one run off, or the counts would add up.' },
    { id: 'drain', name: 'Drain', boxes: [[mid(SINK), floor(DRAIN) + u, 0, long[SINK], u * 2.5, D]], note: 'Joined to the power supply, which takes the used electrons away.' },
    { id: 'trace', name: 'Output voltage', boxes: [[...board, bw, bh, P * 0.03]], note: 'Not part of the chip. It shows the voltage that leaves the chip over time. The deeper the drop, the more light that pixel had seen.' },
    thing.part,
  ];
  const stage: StageDef = {
    id: `${slot.chip}/pixel`, parent: slot.parent, anchor: slot.anchor,
    title: 'From charge to voltage', short: 'Output',
    unit: 1e-6, size, focus: [(left + right) / 2, P * 0.12, 0], yaw: 0.3, pitch: 0.34, backdrop: ['#4b3a78', '#0f0a1e'], alone: true,
    mainChild: inside, model: `output:${P}:${phases}`,
    story: `The last two pixels of the output line, cut open. ${story} Packet after packet falls onto a small spot whose voltage is then measured. The layout and depths are typical, not measured from this chip, and the floor is a picture of the forces inside, not a thing.`,
    facts: [['Sets of gates', String(phases)], ['One ball stands for', '1,000 electrons'], ['One electron makes', '10 to 30 millionths of a volt']],
    parts,
    build(kit) {
      thing.draw(kit);
      const floorAt = floor(-4.4);
      kit.boxes([span(left, right, -deep, floorAt, -D / 2, D / 2)], { color: '#56627f', metal: 0.35, rough: 0.55 });
      kit.boxes([span(left, right, floorAt, 0, -D / 2, D / 2)], { color: '#8ea3cf', metal: 0, rough: 0.2, opacity: 0.13, shadow: false });
      kit.boxes([span(left, right, 0, film, -D / 2, D / 2)], { color: '#a9d4e6', metal: 0.1, rough: 0.2, opacity: 0.45, shadow: false });

      const on = t.uniformArray(new Array(long.length).fill(0), 'float');
      const live = t.vertexStage(on.element(t.int(t.instanceIndex)));
      const gates = [...Array.from({ length: N + 1 }, (_, i) => i), RESET];
      const tone = ['#c25a48', '#4f7fd0', '#58a86a'];
      const phaseOf = (i: number) => (i < N ? one[i % one.length].phase : -1);
      kit.boxes(gates.map((i) => ({ ...over(i), c: i < N ? tone[phaseOf(i)] : i === GATE ? '#8a8f9c' : '#c98f3a' })), { metal: 0.4, rough: 0.4, glow: t.vec3(1, 0.8, 0.5).mul(live).mul(0.3) });
      // One wire for each set of gates, along the back.
      const back = (k: number) => -D / 2 - P * (0.08 + 0.09 * k);
      kit.boxes(Array.from({ length: phases }, (_, k) => span(left, starts[N] - P * 0.02, film + gate * 2.6, film + gate * 3.4, back(k) - P * 0.03, back(k) + P * 0.03, tone[k])), { metal: 0.7, rough: 0.35 });
      kit.boxes(Array.from({ length: N }, (_, i) => span(mid(i) - P * 0.025, mid(i) + P * 0.025, film + gate * 0.4, film + gate * 2.6, back(phaseOf(i)) - P * 0.02, -D / 2, tone[phaseOf(i)])), { metal: 0.7, rough: 0.35 });
      kit.boxes([door], { color: '#d8a13f', metal: 0.4, rough: 0.4 });
      kit.boxes(legs, { color: '#3fb394', metal: 0.3, rough: 0.45 });
      const r = P * 0.022;
      kit.rods([[[mid(NODE), 0, 0], [mid(NODE), wire, 0]], [[mid(NODE), wire, 0], [amp, wire, 0]], [[amp, wire, 0], [amp, film + gate, 0]]].map(([a, b]) => ({ a: a as Vec3, b: b as Vec3, r, c: '#dfe3ea' })), { metal: 0.8, rough: 0.3 });

      // The floor: one block for each stretch, moved up and down.
      const heights = long.map((_, i) => (i === NODE ? SPOT : i === SINK ? DRAIN : i === GATE ? LAST : i === RESET ? CLOSED : height(one[i % one.length], BEATS[phases][0])));
      const goal = [...heights];
      const slab = kit.boxes(long.map((v, i) => ({ p: [mid(i), 0, 0] as Vec3, s: [v, 1, D * 0.98] as Vec3, c: i === NODE ? '#4fbfa0' : i === SINK ? '#3a8f78' : '#7f78c9' })), { metal: 0.2, rough: 0.55, edge: 0.2 });
      slab.frustumCulled = false;
      const m = new THREE.Matrix4();

      const place = Array.from({ length: BALLS }, () => new THREE.Vector4(0, 0, 0, 0));
      const w = t.uniformArray(place, 'vec4').element(t.int(t.instanceIndex));
      const dots = kit.balls(place.map(() => ({ p: [0, 0, 0] as Vec3, r: 1, c: '#7fd4ff' })), { detail: 2, shadow: false, rough: 0.4, glow: t.color('#6fd0ff').mul(1.1) });
      dots.frustumCulled = false;
      (dots.material as { positionNode?: unknown }).positionNode = t.positionGeometry.mul(w.w).add(w.xyz);
      const R = P * 0.027;
      const balls = place.map(() => ({ at: -1, x: 0, seat: 0 }));

      const paper = new Uint8Array(WIDE * HIGH * 4);
      const trace = new THREE.DataTexture(paper, WIDE, HIGH);
      trace.colorSpace = THREE.SRGBColorSpace;
      const ink = t.texture(trace, t.vec2(t.positionGeometry.x.div(bw).add(0.5), t.positionGeometry.y.div(bh).add(0.5))).rgb;
      kit.mesh(new THREE.BoxGeometry(bw, bh, P * 0.03), { color: '#10131c', rough: 0.9, glow: ink.mul(t.step(0.5, t.normalGeometry.z)).mul(0.8) }, board);
      const line = new Array<number>(WIDE).fill(0);

      let [clock, beat, load, volts, sample, last, before] = [0, 0, 0, 0, 0, 0, 0];
      const beats = () => { const b = BEATS[phases]; return back3.value && phases === 3 ? [b[0], ...b.slice(1).reverse()] : b; };
      const place0 = (i: number, count: number) => {
        for (let k = 0; k < count; k++) {
          const b = balls.find((q) => q.at < 0);
          if (!b) return;
          Object.assign(b, { at: i, x: mid(i) + (kit.rand() - 0.5) * long[i] * 0.8, seat: k });
        }
      };
      const settle = () => {
        const now = beats()[beat];
        for (let i = 0; i < N; i++) goal[i] = height(phases === 2 && !step.value ? { ...one[i % one.length], step: 0 } : one[i % one.length], now);
        const seats = new Array<number>(long.length).fill(0);
        for (const b of balls) {
          if (b.at < 0) continue;
          // Nothing comes back from the spot, and the drain swallows what reaches it.
          if (b.at < NODE) b.at = rest(goal.slice(0, NODE + 1), b.at, kit.rand());
          b.seat = seats[b.at]++;
        }
        last = seats[NODE];
      };
      const reset = () => { balls.forEach((b) => (b.at = -1)); [clock, beat, load, last, before] = [0, 0, 0, 0, 0]; for (let k = 0; k < PIXELS; k++) place0(k * one.length + (phases === 2 ? 1 : 0), LOAD[load++ % LOAD.length]); settle(); };
      const speed: RangeControl = { id: 'speed', kind: 'range', label: 'Speed', min: 0.25, max: 2.5, step: 0.05, value: 1, format: (v) => (v < 0.7 ? 'slow' : v < 1.6 ? 'medium' : 'fast'), set: (v) => (speed.value = v), readout: () => (before ? `The last packet had about ${(before * EACH).toLocaleString('en-US')} electrons and, at 10 millionths of a volt for each, moved the voltage by ${Math.round(before * EACH * VOLTS * 1000)} thousandths of a volt.` : 'The last pixel was dark, so the voltage did not move.') };
      const step: ToggleControl = { id: 'step', kind: 'toggle', label: 'Built-in step', value: true, set: (v) => { step.value = v; reset(); }, readout: () => (step.value ? 'The floor is higher under every second gate, so there is only one way down.' : 'Without it the electrons run both ways, and the packets mix. The picture would be lost.') };
      const back3: ToggleControl = { id: 'back', kind: 'toggle', label: 'Run the clocks backwards', value: false, set: (v) => { back3.value = v; reset(); }, readout: () => (back3.value ? 'Now the packets go the other way, and none arrives.' : 'With three sets of gates, only their order decides which way the charge goes.') };
      reset();
      const draw = (k: number) => {
        long.forEach((v, i) => {
          heights[i] += (goal[i] - heights[i]) * k;
          const [lo, hi] = [floorAt, floor(heights[i])];
          m.makeScale(v * 0.985, Math.max(hi - lo, 1e-3), D * 0.98).setPosition(mid(i), (lo + hi) / 2, 0);
          slab.setMatrixAt(i, m);
        });
        slab.instanceMatrix.needsUpdate = true;
      };
      draw(1);
      return {
        controls: phases === 2 ? [speed, step] : [speed, back3],
        update(dt) {
          const go = dt * speed.value;
          const long1 = ROUND / BEATS[phases].length;
          clock += go;
          // The gate opens and empties the spot shortly before a new packet can arrive.
          const lastBeat = beats().length - 1;
          const flush = beat === lastBeat && clock > long1 * 0.45 && clock < long1 * 0.85;
          goal[RESET] = flush ? OPENED : CLOSED;
          if (flush) for (const b of balls) if (b.at === NODE) { b.at = SINK; b.seat = 0; }
          if (clock > long1) {
            clock = 0;
            beat = (beat + 1) % beats().length;
            if (!beat) {
              if (!back3.value || phases === 2) place0(phases === 2 ? 1 : 0, LOAD[load++ % LOAD.length]);
              for (const b of balls) if (b.at === SINK) b.at = -1;
            }
            settle();
            if (!beat) before = last;
          }
          draw(1 - Math.exp(-go * 9));
          const top = (x: number) => { let i = long.length - 1; while (i > 0 && x < starts[i]) i--; return floor(heights[i]); };
          const pull = Math.min(1, go * 1.8) * P;
          balls.forEach((b, n) => {
            const q = place[n];
            if (b.at < 0) { q.w = 0; b.x = 0; return; }
            const [a, c] = [starts[b.at] + long[b.at] * 0.16, starts[b.at] + long[b.at] * 0.84];
            const across = Math.max(2, Math.floor((c - a) / (R * 2.4)));
            const aim = a + (((b.seat % across) + 0.5) / across) * (c - a);
            const fresh = !q.w;
            b.x += Math.max(-pull, Math.min(pull, aim - b.x));
            const lane = Math.floor(b.seat / across);
            const y = top(b.x) + R * (1.1 + 2.1 * Math.floor(lane / 4));
            const z = D * (0.36 - 0.2 * (lane % 4)) + Math.sin(n * 7.3) * R;
            const k = fresh ? 1 : 1 - Math.exp(-go * 14);
            q.set(b.x, fresh ? y : q.y + (y - q.y) * k, fresh ? z : q.z + (z - q.z) * k, R);
          });
          const held = balls.reduce((c, b) => c + (b.at === NODE ? 1 : 0), 0);
          volts += (held / 16 - volts) * (1 - Math.exp(-go * 6));
          goal[NODE] = SPOT + volts * 0.9;
          gates.forEach((i, k) => (on.array[k] = i < N ? beats()[beat][phaseOf(i)] : i === RESET && flush ? 1 : 0));
          sample += go * 16;
          if (sample < 1) return;
          sample = 0;
          line.push(volts); line.shift();
          for (let x = 0; x < WIDE; x++) {
            const [v, was] = [line[x], line[Math.max(0, x - 1)]].map((q) => Math.round(HIGH - 6 - q * (HIGH - 13)));
            for (let y = 0; y < HIGH; y++) {
              const hot = y >= Math.min(v, was) && y <= Math.max(v, was);
              paper.set(hot ? [255, 210, 110, 255] : [18, 22, 34, 255], (y * WIDE + x) * 4);
            }
          }
          trace.needsUpdate = true;
        },
      };
    },
  };
  return { stage, door: door.p };
}
