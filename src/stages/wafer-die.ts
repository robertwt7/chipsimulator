import { dieShade, hash21, iridescence, perBox, tsl as t } from '../engine/kit';
import type { StageDef } from '../engine/types';
import { DIE_D as D, DIE_W as W, memoryEach, perDie, pitchOfCore, type WaferChip } from './wafer-scale';

const FIRST: Record<string, string> = {
  'wse-1': 'This was the first one, shown in 2019, and it already held more than fifty times the transistors of the largest graphics chip of its day. ',
  'wse-2': 'The same square of silicon as the first one, but on a finer process, so twice as many cores fit. ',
};

export const makeWaferDie = (c: WaferChip): StageDef => {
  const [NX, NZ] = c.grid;
  const n = perDie(c);
  const about = (Math.round(n / 100) * 100).toLocaleString('en-US');
  const size = pitchOfCore(c) / 1000;
  const patch = Math.round((1.6 / size) ** 2);
  const tile = Math.min((W - 0.35) / NX, (D - 0.35) / NZ) * 0.86;
  return {
    id: c.id,
    parent: c.parent,
    title: `${c.name.replace('-', '-\u2060')}, one die of 84`,
    short: c.name,
    unit: 1e-3,
    size: 38,
    anchor: [c.at[0] + W / 2, 0.8, c.at[1]],
    yaw: -0.5,
    pitch: 0.75,
    backdrop: ['#6a3312', '#1f0d05'],
    mainChild: `${c.id}/cores`,
    story:
      `${FIRST[c.id] ?? ''}Each raised tile is a complete processor core with its own memory, and there are about ${about} on this one die. On an ordinary wafer the gap around it would be sawn through. Cerebras runs wires across it instead, so the next die is as close as the next core.`,
    facts: [['Die', 'about 18 × 31 mm'], ['Cores here', `about ${about}`], ['Dies on the chip', '84'], ['Cores on the chip', c.cores.toLocaleString('en-US')], ['Transistors', c.transistors], ['Memory', `${c.memory} GB`]],
    parts: [
      { id: 'core-tile', name: 'One core', enter: `${c.id}/cores`, boxes: [[0, 0.03, 0, 1.6, 0.09, 1.6]], note: `The marked patch holds about ${patch} cores. Each has ${memoryEach(c)} of memory that it can reach in a single clock cycle.` },
      { id: 'seam', name: 'Scribe line', boxes: [[W / 2, 0.03, 0, 0.5, 0.08, D]], note: 'Normally the saw cuts here. Extra metal wires cross this strip and stitch neighbouring dies into one chip.' },
    ],
    build(kit) {
      const cores = [];
      for (let i = 0; i < NX; i++)
        for (let j = 0; j < NZ; j++)
          cores.push({
            p: [((i + 0.5) / NX - 0.5) * (W - 0.35), 0.03, ((j + 0.5) / NZ - 0.5) * (D - 0.35)] as [number, number, number],
            s: [tile, 0.05, tile] as [number, number, number],
          });
      const p = t.positionLocal;
      const seed = t.attribute('aSeed', 'float');
      const wave = t.sin(p.x.mul(0.8).add(t.sin(p.z.mul(0.5)).mul(1.6)).sub(kit.time.mul(2.2))).mul(0.5).add(0.5);
      const lit = perBox(t.step(0.72, hash21(t.vec2(seed.mul(97), t.floor(kit.time.mul(2).add(seed.mul(5)))))));
      kit.boxes(cores, {
        color: '#c59355', metal: 0.8, rough: 0.35, edge: 0.15,
        shade: (b) => t.mix(b, iridescence(perBox(seed).mul(0.2)), 0.18).mul(seed.mul(0.4).add(0.45)),
        glow: t.color('#ff9d3c').mul(lit).mul(wave.pow(4)).mul(1.6),
      });
      const around = [];
      for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) if (i || j) around.push({ p: [i * W, 0.02, j * D] as [number, number, number], s: [W - 0.35, 0.05, D - 0.35] as [number, number, number] });
      kit.boxes(around, { color: '#8a5a30', metal: 0.8, rough: 0.38, shade: dieShade([2.2, 4.4], 0.1), edge: 0.4 });
      const bridge = [];
      for (const s of [-1, 1])
        for (let j = 0; j < 260; j++) bridge.push({ p: [(s * W) / 2, 0.02, (j / 259 - 0.5) * (D - 1)] as [number, number, number], s: [0.5, 0.02, 0.04] as [number, number, number], c: '#ffcf7a' });
      kit.boxes(bridge, { metal: 0.9, rough: 0.3, edge: 0 });
    },
  };
};
