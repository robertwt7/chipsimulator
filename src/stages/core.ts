import * as THREE from 'three/webgpu';
import { dieShade, tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, StageDef, ToggleControl, Vec3 } from '../engine/types';
import type { Slot } from './nodes';
import { advance, over, PROGRAM, remark, start, type Place } from './program';
import { item, slab } from './shared';

const H = 26;

/** Blocks of a processor core, drawn on a 1920 x 1480 sheet and stretched to the real tile. */
function blocks(w: number, d: number) {
  const kx = w / 1950;
  const kz = d / 1500;
  const B = (x0: number, z0: number, x1: number, z1: number, h = H) => slab(x0 * kx, z0 * kz, x1 * kx, z1 * kz, 0, h);
  return {
    predict: B(-960, -740, -560, -330),
    l1i: B(-960, -310, -560, 160, 34),
    decode: B(-960, 180, -560, 735),
    rename: B(-540, -740, -250, -40),
    rob: B(-540, -20, -250, 735),
    int: B(-230, -740, 270, -180, 32),
    sched: B(-230, -160, 270, 170),
    simd: B(-230, 190, 270, 735, 32),
    lsu: B(290, -740, 600, 735),
    l1d: B(620, -740, 960, 240, 34),
    mmu: B(620, 260, 960, 735),
  } satisfies Record<string, Box>;
}

/** Where the logic stage opens: near the middle of the integer units. */
export const coreDoor = (w: number, d: number): Vec3 => {
  const b = blocks(w, d).int;
  return [b[0], b[4], b[2]];
};

/** `w` and `d` are the core's size on its die, in µm. */
export const makeCore = (slot: Slot, w: number, d: number): StageDef => {
  const b = blocks(w, d);
  const cx = w / 1950;
  const cz = d / 1500;
  const top = (k: keyof typeof b, dx = 0, dz = 0): Vec3 => [b[k][0] + dx * cx, 62, b[k][2] + dz * cz];
  return {
  id: `${slot.chip}/core`,
  parent: slot.parent,
  title: 'Inside one core',
  short: 'CPU core',
  unit: 1e-6,
  size: Math.max(w * 1.2, d * 1.45),
  model: `core:${w.toFixed(0)}x${d.toFixed(0)}`,
  anchor: slot.anchor,
  yaw: 0.35,
  pitch: 0.82,
  backdrop: ['#1c4a72', '#071421'],
  mainChild: `${slot.chip}/logic`,
  linger: 1.6,
  story:
    'Follow the lights: instructions are fetched on the left, translated, queued, executed in the middle, and their results written to memory on the right. Hundreds are in flight at once, out of order, with the core guessing ahead. The six large balls are one short program, slowed down about six billion times. Most of this area exists to keep the small arithmetic units busy.',
  facts: [['Size as drawn', `${(w / 1000).toFixed(1)} × ${(d / 1000).toFixed(1)} mm`], ['Instructions in flight', 'hundreds'], ['Light travels in one tick', '7.5 cm']],
  parts: [
    { id: 'int', name: 'Integer units', enter: `${slot.chip}/logic`, boxes: [b.int], note: 'Where adding, comparing and logic actually happen. A 64-bit addition finishes within one clock tick.' },
    { id: 'predict', name: 'Branch predictor', boxes: [b.predict], note: 'Guesses which way every “if” will go, before the answer is known. Modern ones are right well over 95% of the time.' },
    { id: 'l1i', name: 'Instruction cache', boxes: [b.l1i], note: 'The most recently used program code, a few ticks away.' },
    { id: 'decode', name: 'Decoder', boxes: [b.decode], note: 'Translates instructions into the internal steps the core can run, many per tick.' },
    { id: 'rob', name: 'Reorder buffer', boxes: [b.rob, b.rename], note: 'Lets work finish in any order while the program still sees results in the order it was written.' },
    { id: 'simd', name: 'Vector units', boxes: [b.simd], note: 'Arithmetic on several numbers at once, used for media, maths and AI.' },
    { id: 'l1d', name: 'Data cache', boxes: [b.l1d], note: 'The closest memory. A trip out to DRAM would cost hundreds of ticks.' },
    { id: 'hair', name: 'Human hair', companion: true, boxes: [[0, 40, d / 2 + 150, w * 1.18, 80, 80]], note: `About 80 µm thick. About ${(0.005027 * slot.node.density).toFixed(1)} million transistors of this process would fit on its cut end.` },
  ],
  *build(kit) {
    const m = { metal: 0.65, rough: 0.38 };
    const add = (keys: (keyof typeof b)[], color: string, freqs: number[]) => {
      const seed = t.attribute('aSeed', 'float');
      kit.boxes(keys.map((k) => item(b[k])), {
        color, ...m, shade: dieShade(freqs, 0.16),
        glow: t.color(color).mul(t.sin(kit.time.mul(2.4).add(seed.mul(20))).mul(0.5).add(0.5).pow(4)).mul(0.22),
      });
    };
    kit.boxes([{ p: [0, 1, 0], s: [w, 2, d] }], { color: '#1a2f42', rough: 0.6, edge: 0 });
    add(['predict'], '#e8876a', [0.045, 0.16, 0.6, 2.4]);
    add(['l1i', 'l1d'], '#6d7ff0', [0.035, 0.2, 0.9, 4]);
    yield;
    add(['decode', 'rename'], '#e3b04e', [0.04, 0.15, 0.55, 2.2]);
    add(['rob', 'sched'], '#58b7c9', [0.05, 0.17, 0.6, 2.4]);
    yield;
    add(['int'], '#ffb03a', [0.045, 0.16, 0.6, 2, 6.7]);
    add(['simd'], '#e0628a', [0.045, 0.15, 0.55, 2.2]);
    yield;
    add(['lsu', 'mmu'], '#6fc08a', [0.05, 0.16, 0.6, 2.2]);

    yield;
    const paths: Vec3[][] = [
      [top('predict'), top('l1i'), top('decode'), top('rob', 0, 200), top('rename'), top('sched'), top('int'), top('lsu', 0, -400), top('l1d', 0, -250)],
      [top('l1i', 90), top('decode', 90), top('rename', 60), top('sched', -90), top('simd'), top('lsu', 0, 460), top('mmu'), top('l1d', 0, 100)],
      [top('l1d', -80), top('lsu'), top('sched', 90), top('int', 120)],
    ];
    kit.packets(paths.flatMap((p) => p.slice(1).map((q, i) => ({ a: p[i], b: q, n: 7 }))), { size: 17, speed: 330, color: '#fff0b8' });
    kit.rods(paths.flatMap((p) => p.slice(1).map((q, i) => ({ a: p[i], b: q, r: 1.6 }))), { color: '#ffe8a8', glow: t.color('#ffe8a8', 0.25) });
    yield;
    kit.companion(() => {
      kit.mesh(new THREE.CylinderGeometry(40, 40, w * 1.18, 32, 80).rotateZ(Math.PI / 2), {
        color: '#7a4a2c', rough: 0.55,
        // Overlapping scales, as on real hair.
        shade: (c) => c.mul(t.fract(t.positionLocal.x.div(26).add(t.sin(t.positionLocal.z.mul(0.12)).mul(0.4))).mul(0.5).add(0.6)),
      }, [0, 40, d / 2 + 150]);
    });

    yield;
    // The clock: a tree in which every end is the same distance from the middle.
    const DEEP = 5;
    const wide = Math.min(cx, cz);
    const tick = t.uniform(0);
    const tree = kit.group(() => {
      let ends: [number, number][] = [[0, 0]];
      for (let level = 0; level < DEEP; level++) {
        const bars: BoxItem[] = [];
        const next: [number, number][] = [];
        const [sx, sz] = [(w * 0.47) / 2 ** level, (d * 0.47) / 2 ** level];
        const fat = (15 - level * 2.4) * wide + 1;
        const y = 104 - level * 5;
        for (const [px, pz] of ends) {
          bars.push({ p: [px, y, pz], s: [sx + fat, 5, fat] });
          for (const a of [-1, 1]) {
            bars.push({ p: [px + (a * sx) / 2, y, pz], s: [fat, 5, sz + fat] });
            for (const b of [-1, 1]) next.push([px + (a * sx) / 2, pz + (b * sz) / 2]);
          }
        }
        ends = next;
        const since = tick.sub(level * 0.22);
        kit.boxes(bars, { color: '#6f5fa8', metal: 0.8, rough: 0.3, edge: 0.1, shadow: false, glow: t.color('#c0a8ff').mul(t.exp(t.max(since, 0).mul(-2.6))).mul(t.step(0, since)).mul(1.7) });
      }
      const since = tick.sub(DEEP * 0.22);
      kit.boxes(ends.map(([px, pz]) => ({ p: [px, 74, pz] as Vec3, s: [9 * wide + 2, 14, 9 * wide + 2] as Vec3 })), { color: '#8dffb0', metal: 0.3, rough: 0.4, edge: 0.2, shadow: false, glow: t.color('#8dffb0').mul(t.exp(t.max(since, 0).mul(-2.6))).mul(t.step(0, since)).mul(1.8) });
    });
    yield;
    tree.visible = false;
    const pulse: ToggleControl = {
      id: 'clock', kind: 'toggle', label: 'Show the clock', value: false,
      set: (v) => (pulse.value = v),
      readout: () => (pulse.value ? `Every branch splits evenly, so a tick reaches all ${(4 ** DEEP).toLocaleString('en-US')} ends drawn here at the same moment. Real chips get it right to within about 10 trillionths of a second.` : 'One signal keeps the whole core in step.'),
    };

    yield;
    // One short program, acted out by the core.
    const r = 34 * Math.min(cx, cz) + 6;
    const balls = PROGRAM.map(({ color }) => kit.group(() => kit.balls([{ p: [0, 0, 0], r, c: color }], { detail: 5, rough: 0.3, glow: t.color(color, 0.55) })));
    const spot = (i: number, at: Place): Vec3 => {
      // Two columns of three, so that all six fit on one block.
      const [q, z] = [(i % 2) - 0.5, Math.floor(i / 2) - 1];
      const k = at === 'done' ? 'l1d' : at;
      const p = top(k);
      return [p[0] + q * r * 2.6, b[k][4] + r * 1.1, p[2] + z * r * 2.7 + (at === 'done' ? d * 0.18 : 0)];
    };
    let run = start();
    const here = PROGRAM.map((_, i) => spot(i, 'predict'));
    let clock = 0;
    const follow: ToggleControl = {
      id: 'program', kind: 'toggle', label: 'Follow one program', value: true,
      set: (v) => {
        follow.value = v;
        run = start();
        clock = 0;
      },
      readout: () => (follow.value ? remark(run) : 'Off.'),
    };
    return {
      controls: [follow, pulse],
      update(dt) {
        tree.visible = pulse.value;
        tick.value = (tick.value + dt) % 3;
        clock += dt;
        if (over(run) ? clock > 5 : clock > 1.5) {
          clock = 0;
          if (over(run)) run = start();
          else advance(run);
        }
        const e = 1 - Math.exp(-4.5 * dt);
        balls.forEach((g, i) => {
          const to = spot(i, run.at[i]);
          for (let k = 0; k < 3; k++) here[i][k] += (to[k] - here[i][k]) * e;
          // Lift it over the wires while it travels.
          const off = Math.hypot(to[0] - here[i][0], to[2] - here[i][2]);
          g.position.set(here[i][0], here[i][1] + Math.min(off * 0.16, r * 3), here[i][2]);
          g.visible = follow.value;
        });
      },
    };
  },
};
};
