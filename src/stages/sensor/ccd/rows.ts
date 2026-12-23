import * as THREE from 'three/webgpu';
import { lines, resolvable, tsl as t } from '../../../engine/kit';
import type { ChoiceControl, Part, RangeControl, StageDef, ToggleControl, Vec3 } from '../../../engine/types';
import { span } from '../../flat/dims';
import { HIGH, WIDE } from '../../picture/raster';
import { picturePart, Screen } from '../../picture/screen';
import { develop, filterOf, type RGB, screenOf } from '../light';
import { FILTER, type Sensor } from '../pixels';
import { Buckets, kept, lightOn } from './charge';

/** Turns of the propeller a second, and seconds of light for each picture. */
const [SPIN, OPEN] = [0.07, 1.3];
const MOVES = WIDE + HIGH;
/** Moves along the line each second. */
const PACE = [9, 420, 2600];
/** Share of a pixel's width that catches light, when a covered lane runs beside it. */
const OPENING = 0.42;

/** Size of the drawn corner, µm: 64 by 40 pixels with the line they empty into. */
export const cornerOf = (s: Sensor): [number, number] => [WIDE * s.um, HIGH * (s.uy ?? s.um)];

/** The corner of a CCD where its picture comes out. `view` is the width of the die's page, µm. */
export function makeRows(slot: { chip: string; parent: string; anchor: Vec3 }, s: Sensor, view: number, inside: string): { stage: StageDef; door: Vec3 } {
  const [cx, cz] = [s.um, s.uy ?? s.um];
  const [w, d] = cornerOf(s);
  const h = Math.min(cx, cz) * 0.5;
  const size = Math.max(w * 1.5, d * 1.8, view / 140);
  const lanes = s.path === 'interline';
  const mono = !!s.mono;
  const open = lanes ? OPENING : 0.94;
  const x = (i: number) => (i + 0.5) * cx - w / 2;
  const z = (j: number) => (j + 0.5) * cz - d / 2;
  const row = d / 2 + cz * 0.9;
  const out: Vec3 = [w / 2 + cx * 1.7, h / 2, row];
  const parts: Part[] = [
    { id: 'out', name: 'Output', enter: inside, boxes: [[out[0], h / 2, out[2], cx * 3, h, cz * 2.2]], note: 'The only place on the chip where charge is measured. Everything the sensor has seen comes through here, one pixel at a time.' },
    { id: 'line', name: 'Output line', boxes: [[0, h / 2, row, w, h, cz]], note: 'The front row empties into this line. It then moves to the right, one pixel at a time, until it is empty and the next row can come down.' },
    { id: 'dots', name: 'Pixels', boxes: [[0, h / 2, 0, w, h, d]], note: `Each collects electrons while the light is on. ${lanes ? 'Then they step sideways into a lane beside it, which is covered with metal.' : 'Then the same pixels carry them away.'} The brighter it glows, the more it holds.` },
    ...(lanes ? [{ id: 'lane', name: 'Covered lanes', boxes: [[x(20) + cx * 0.24, h / 2, 0, cx * 0.5, h, d]] as Part['boxes'], note: 'Metal keeps the light out, so a picture can travel here while the next one is being taken. The glow is only drawn so that you can follow the charge.' }] : []),
    picturePart(w, d, `Not part of the chip. The picture is put together from the values that come out, one after the other.${mono ? '' : ' Each pixel measured one colour, and the other two are guessed from its neighbours.'}`),
  ];
  const far = s.px[0] + s.px[1];
  const stage: StageDef = {
    id: `${slot.chip}/pixels`, parent: slot.parent, anchor: slot.anchor,
    title: 'Passing buckets', short: 'Pixels',
    unit: 1e-6, size, model: `rows:${cx}x${cz}:${s.path}:${mono}:${size}:${far}`, focus: [0, 0, -d * 0.18], yaw: 0.2, pitch: 0.82, backdrop: ['#4b3a78', '#0f0a1e'],
    mainChild: inside, linger: 1.2,
    story: `This is a CCD, the kind of sensor that came before those in phones. Its pixels cannot be read where they are. Instead, every row hands its electrons to the row in front, like a line of people passing buckets. The front row tips them into a line that carries them off to the right, to be measured one by one. ${lanes ? 'Covered lanes let the picture travel while the next one is taken.' : 'A shutter has to keep out the light meanwhile.'} The scene is made up, and slowed down.`,
    facts: [['One pixel', cx === cz ? `${cx} µm` : `${cx} × ${cz} µm`], ['On the whole chip', `${s.px[0].toLocaleString('en-US')} × ${s.px[1].toLocaleString('en-US')}`], ['Drawn here', `${WIDE} × ${HIGH}`], ['Moves for the farthest charge', far.toLocaleString('en-US')]],
    parts,
    build(kit) {
      const data = new Uint8Array(WIDE * (HIGH + 1) * 4);
      const charge = new THREE.DataTexture(data, WIDE, HIGH + 1);
      const n = t.float(t.instanceIndex);
      const uv = t.vertexStage(t.vec2(t.mod(n, WIDE).add(0.5).div(WIDE), t.floor(n.div(WIDE)).add(0.5).div(HIGH + 1)));
      const live = t.texture(charge, uv);
      const cell = (i: number, at: number, wide: number, tall: number, c: string) => {
        const [a, b] = [i % WIDE, Math.floor(i / WIDE)];
        return { p: [x(a) + at * cx, tall / 2, b < HIGH ? z(b) : row] as Vec3, s: [cx * (b < HIGH ? wide : 0.94), tall, cz * 0.94] as Vec3, c: b < HIGH ? c : '#5a4c86' };
      };
      const p = t.positionLocal;
      const tones = mono ? ['#5b6a92'] : FILTER;
      // The rest of the sensor goes on to the back and to the left.
      const [bx, bz] = [w / 2 + size * 0.7, d / 2 + size * 0.7];
      const place = p.xz.add(t.vec2(w / 2, d / 2)).div(t.vec2(cx, cz));
      const id = t.floor(place);
      const kind = t.mod(id.x, 2).add(t.mod(id.y, 2));
      const plain = t.color(mono ? '#2a3046' : '#1c231c');
      const mosaic = (mono ? t.color('#333b57') : t.select(kind.lessThan(0.5), t.color(FILTER[0]), t.select(kind.lessThan(1.5), t.color(FILTER[1]), t.color(FILTER[2]))).mul(0.3)).mul(t.oneMinus(t.max(lines(place.x, 0.05), lines(place.y, 0.05)).mul(0.6)));
      kit.boxes([span(w / 2 - bx, w / 2, 0, h * 0.6, d / 2 - bz, d / 2)], { metal: 0.1, rough: 0.5, edge: 0, shade: () => t.mix(plain, mosaic, resolvable(place)) });
      kit.boxes([span(w / 2 - bx, w / 2 + cx * 4, 0, h * 0.35, d / 2, d / 2 + cz * 2.4)], { color: '#231c3a', metal: 0.3, rough: 0.6, edge: 0 });
      // Charge has no colour of its own, but it is drawn in that of the filter it came through.
      const line = t.floor(n.div(WIDE));
      const which = t.vertexStage(t.mod(n, 2).add(t.mod(line, 2)));
      const inRow = t.vertexStage(t.step(line, HIGH - 0.5));
      const tint = mono ? t.color('#ffe9c4').mul(0.9) : t.mix(t.vec3(1, 0.93, 0.8).mul(0.9), t.select(which.lessThan(0.5), t.vec3(1.5, 0.24, 0.15), t.select(which.lessThan(1.5), t.vec3(0.24, 1.25, 0.33), t.vec3(0.2, 0.5, 1.6))), inRow);
      const cells = Array.from({ length: WIDE * (HIGH + 1) }, (_, i) => cell(i, lanes ? -0.26 : 0, open, h, tones[mono ? 0 : filterOf(i % WIDE, Math.floor(i / WIDE))]));
      // Green carries the light being caught, red the charge on the move.
      kit.boxes(cells, { metal: 0.15, rough: 0.4, edge: 0.15, shade: (b) => b.mul(0.45), glow: tint.mul(lanes ? t.max(live.y, live.x.mul(t.oneMinus(inRow))) : live.x) });
      if (lanes) kit.boxes(Array.from({ length: WIDE * HIGH }, (_, i) => cell(i, 0.24, 0.5, h * 1.25, '#8d93a3')), { metal: 0.8, rough: 0.35, edge: 0.1, glow: t.color('#7ab8ff').mul(live.x).mul(1.2) });
      const pulse = t.uniform(0);
      kit.boxes([span(out[0] - cx * 0.9, out[0] + cx * 0.9, 0, h * 1.3, row - cz * 0.7, row + cz * 0.7)], { color: '#d8a13f', metal: 0.6, rough: 0.35, glow: t.color('#ffd27a').mul(pulse).mul(1.5) });

      const screen = new Screen(kit, w, d);
      const wide = cx / cz;
      const buckets = new Buckets();
      /** What the light has left in the pixels, and what has been measured. */
      const caught = new Float32Array(WIDE * HIGH);
      const measured = new Float32Array(WIDE * HIGH);
      let [angle, clock, moves, y] = [0.4, 0, 0, HIGH - 1];
      let reading = false;
      /** Seconds of light in the picture being taken. */
      let seen = 0;
      const paint = (j: number) => {
        if (mono || j < 0 || j >= HIGH) return;
        for (let i = 0; i < WIDE; i++) screen.dot(j * WIDE + i, develop(measured, 1, i, j).map(screenOf) as RGB);
      };
      const start = () => {
        reading = true;
        buckets.line.fill(0);
        const fair = (pot: Float32Array) => pot.map((v) => Math.min(1.2, v / Math.max(0.01, seen)));
        buckets.rows.set(fair(lanes ? caught : buckets.rows));
        caught.fill(0);
        seen = 0;
        y = HIGH - 1;
        moves = 0;
        buckets.down();
      };
      const step = () => {
        const v = buckets.along();
        const i = y * WIDE + WIDE - 1 - moves;
        measured[i] = v;
        pulse.value = Math.max(pulse.value as number, Math.min(1, v));
        const g = screenOf(Math.min(1, v));
        screen.dot(i, mono ? [g, g, g] : ([0, 1, 2].map((k) => (k === filterOf(i % WIDE, y) ? g : 0)) as RGB));
        if (++moves < WIDE) return;
        paint(y + 1);
        moves = 0;
        if (--y >= 0) return buckets.down();
        paint(0);
        reading = false;
        clock = 0;
        if (!lanes) buckets.rows.fill(0);
      };
      const pace: ChoiceControl = { id: 'pace', kind: 'choice', label: 'Speed', options: [{ label: 'Pixel by pixel' }, { label: 'Row by row' }, { label: 'Fast' }], value: 1, set: (v) => (pace.value = v) };
      const lost: RangeControl = {
        id: 'lost', kind: 'range', label: 'Left behind on each move', min: 0, max: 4, step: 0.1, value: 0, format: (v) => (v ? `${+v.toFixed(1)}%` : 'nothing'), set: (v) => { lost.value = v; buckets.left = v / 100; },
        readout: () => (lost.value ? `The farthest charge makes ${MOVES} moves here, and only ${Math.round(kept(lost.value / 100, MOVES) * 100)}% of it arrives together. The rest smears into the pixels behind it.` : `Real chips come close. A Kodak data sheet promises that less than 0.001% stays behind, and the farthest charge here makes ${far.toLocaleString('en-US')} moves.`),
      };
      const shutter: ToggleControl = { id: 'shutter', kind: 'toggle', label: 'Shutter', value: true, set: (v) => (shutter.value = v), readout: () => (shutter.value ? 'Closed while the rows move.' : 'Left open, so light keeps falling on the rows as they pass, and bright things leave streaks.') };
      return {
        controls: lanes ? [pace, lost] : [pace, lost, shutter],
        update(dt) {
          // With lanes the light falls all the while, so a faster propeller would only be a blur.
          angle += dt * SPIN * (lanes ? 0.15 : 1) * Math.PI * 2;
          // Light falls on the pixels while the shutter is open. With covered lanes it never has to close.
          const lit = lanes || !reading || !shutter.value;
          const pot = lanes ? caught : buckets.rows;
          const wait = lanes ? OPEN + (WIDE * HIGH) / PACE[pace.value] : reading ? OPEN * 9 : OPEN;
          const share = Math.min(dt, 0.1) / wait;
          if (lanes || !reading) seen += share;
          if (lit) for (let j = 0; j < HIGH; j++) for (let i = 0; i < WIDE; i++) pot[j * WIDE + i] = Math.min(1.2, pot[j * WIDE + i] + lightOn(i, j, angle, wide, mono) * share);
          clock += dt * (reading ? PACE[pace.value] : 1);
          if (!reading) { if (clock > OPEN) { clock = 0; start(); } }
          else for (let k = 0; clock >= 1 && reading && k < 400; clock--, k++) step();
          if (reading) clock = Math.min(clock, 1);
          pulse.value = (pulse.value as number) * Math.exp(-dt * 9);
          for (let i = 0; i < WIDE * (HIGH + 1); i++) {
            const inLine = i >= WIDE * HIGH;
            data[i * 4] = 255 * Math.min(1, inLine ? buckets.line[i - WIDE * HIGH] : buckets.rows[i]);
            data[i * 4 + 1] = inLine ? 0 : 255 * Math.min(1, caught[i]);
            data[i * 4 + 3] = 255;
          }
          charge.needsUpdate = true;
        },
      };
    },
  };
  return { stage, door: [out[0], h, out[2]] };
}
