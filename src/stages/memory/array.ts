import { hash11, hash21, lines, tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { Part, StageDef, Vec3 } from '../../engine/types';
import type { MemoryCell } from '../floorplan';
import { item, slab } from '../shared';

/** A patch of the array, between the die and its cells. `size` is in µm, `pitch` the cell spacing in nm. */
export function makeArray(id: string, parent: string, anchor: Vec3, cell: MemoryCell, size: number, pitch: [number, number], inside: string): StageDef {
  const strips = cell === 'nand' || cell === 'vnand';
  const F = size * 0.92;
  const h = size * 0.008;
  const [cols, rows] = strips ? [9, 1] : [3, 3];
  const [w, d] = [F / cols, F / rows];
  const amp = strips ? 0.035 * w : 0.13 * w;
  const drive = strips ? 0.02 * F : 0.09 * d;
  const mats = Array.from({ length: cols * rows }, (_, i) => {
    const x = ((i % cols) - (cols - 1) / 2) * w;
    const z = (Math.floor(i / cols) - (rows - 1) / 2) * d;
    return slab(x - w / 2 + amp / 2, z - d / 2 + drive / 2, x + w / 2 - amp / 2, z + d / 2 - drive / 2, 0, h);
  });
  const mid = mats[Math.floor(mats.length / 2)];
  const amps = Array.from({ length: cols + 1 }, (_, i) => slab((i - cols / 2) * w - amp * 0.36, -F / 2, (i - cols / 2) * w + amp * 0.36, F / 2, 0, h * 0.7));
  const drives = strips ? [-F / 2, F / 2] : Array.from({ length: rows + 1 }, (_, j) => (j - rows / 2) * d);
  const driveBoxes = drives.flatMap((z) => Array.from({ length: cols }, (_, i) => slab((i - cols / 2) * w + amp / 2, z - drive * 0.36, (i - cols / 2 + 1) * w - amp / 2, z + drive * 0.36, 0, h * 0.7)));
  const parts: Part[] = [
    { id: 'mat', name: strips ? 'Blocks' : 'Cells', enter: inside, boxes: [mid, ...mats.filter((m) => m !== mid)], note: strips ? 'The smallest piece that can be erased at once. Pages inside it can be written one by one, but wiping one means wiping all of them.' : 'A patch of the array, small enough that a cell can still make itself heard at the end of its wire.' },
    ...(strips ? [{ id: 'gap', name: 'Slits', boxes: amps, note: 'Gaps between one block and the next.' }] : [{ id: 'amp', name: cell === 'dram' || cell === 'dram-flat' || cell === 'dram3' ? 'Sense amplifiers' : 'Column circuits', boxes: amps, note: 'Read the faint signal on each bit line and turn it into a clear 0 or 1.' }]),
    { id: 'drive', name: 'Row drivers', boxes: driveBoxes, note: 'Push the chosen word line up to its working voltage.' },
  ];
  return {
    id, parent, anchor, title: strips ? 'Blocks of flash' : 'Rows and columns', short: strips ? 'Blocks' : 'Memory patch',
    unit: 1e-6, size, yaw: 0.5, pitch: 0.86, backdrop: ['#3a3f7a', '#0b0c1f'], linger: 1.6, mainChild: inside,
    story: strips
      ? 'Seen from here the array is a set of long strips, crossed by word lines too fine to make out. The bright lines are pages being read, thousands of cells at a time. How many strips there are is an illustration.'
      : 'The array is broken into patches, with circuits in the streets between them. A row lights up, every cell along it answers at once, and the amplifiers at the side catch the result. The size of the patches is an illustration.',
    facts: [['Word line to word line', pitch[0] >= 1000 ? `about ${+(pitch[0] / 1000).toPrecision(2)} µm` : `about ${Math.round(pitch[0])} nm`]],
    parts,
    build(kit) {
      const p = t.positionLocal;
      const seed = t.attribute('aSeed', 'float');
      const beat = kit.time.mul(0.8).add(seed.mul(9));
      const turn = t.vertexStage(hash21(t.vec2(seed.mul(91), t.floor(beat))));
      const awake = t.vertexStage(t.step(0.5, hash21(t.vec2(seed.mul(37), t.floor(beat).add(5)))));
      const centre = t.vertexStage(p.x.sub(t.positionGeometry.x.mul(t.attribute('aDim', 'vec3').x)));
      const where = centre.add(turn.sub(0.5).mul(mid[3] * 0.92));
      const thin = Math.max(size * 0.0011, (pitch[0] / 1000) * 0.3);
      const off = t.abs(p.x.sub(where));
      const blur = t.fwidth(p.x);
      const row = t.oneMinus(t.smoothstep(thin, t.add(blur, thin * 1.4), off)).mul(awake).mul(t.exp(t.fract(beat).mul(-3)));
      const shade = (b: unknown) => {
        const fine = t.max(lines(p.x.mul(1000 / pitch[0]), 0.2), lines(p.z.mul(1000 / pitch[1]), 0.14));
        const coarse = hash11(t.floor(p.x.div(size * 0.012))).sub(0.5).mul(0.16);
        return t.mix((b as { mul: (n: unknown) => unknown }).mul(t.float(0.85).add(coarse)), t.color('#c9d2ff'), fine.mul(0.35));
      };
      kit.boxes([{ p: [0, h * 0.05, 0], s: [F * 1.02, h * 0.1, F * 1.02] }], { color: '#182544', rough: 0.6, edge: 0 });
      kit.boxes(mats.map((m) => item(m)), { color: strips ? '#3f8f9c' : '#5a62c8', metal: 0.5, rough: 0.4, shade, glow: t.color('#ffe08a').mul(row).mul(1.5) });
      const cells = (list: typeof amps, n: number, long: 'x' | 'z'): BoxItem[] => list.flatMap(([x, y, z, sx, sy, sz]) => Array.from({ length: n }, (_, i): BoxItem => (long === 'z' ? { p: [x, y, z + ((i + 0.5) / n - 0.5) * sz], s: [sx, sy, (sz / n) * 0.8] } : { p: [x + ((i + 0.5) / n - 0.5) * sx, y, z], s: [(sx / n) * 0.8, sy, sz] })));
      const flash = t.vertexStage(t.exp(t.fract(beat).mul(-4)).mul(awake));
      if (!strips) kit.boxes(cells(amps, 60, 'z'), { color: '#e0628a', metal: 0.6, rough: 0.4, edge: 0.2, glow: t.color('#ff9ab8').mul(flash).mul(0.6) });
      kit.boxes(cells(driveBoxes, strips ? 12 : 24, 'x'), { color: '#e6cf5c', metal: 0.6, rough: 0.4, edge: 0.2, glow: t.color('#ffe89a').mul(flash).mul(0.4) });
    },
  };
}
