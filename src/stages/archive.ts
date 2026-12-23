import * as THREE from 'three/webgpu';
import { ALL, brief, CATALOGUE, summary, tintOf, toChip, TOTAL, type Entry } from '../catalogue';
import { dieShade, lines, tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, StageDef, Vec3 } from '../engine/types';
import { BOARD, DIE_TOP } from './bench-layout';
import { CHIPS, ROWS, type Chip } from './chips';
import { TABLE_AT } from './scanner/place';
import { WAFER_AT } from './wafer';
import { flaws, planWafer, RADIUS } from './wafer-plan';
import { drawWaferChip, SIDE, WAFER_CHIPS } from './wafer-scale';

const TOP = 0.5;
/** The bench lies in front, in the same coordinates. */
const FRONT = -185;
const [LEFT, RIGHT] = [-690, 1080];

/** Edges of the table, set once the rows are laid out. */
export const TABLE = { x0: LEFT - 130, x1: RIGHT + 90, z0: 0, z1: 420 };

/** Chips a visitor may know, labelled so the rows have landmarks. */
const FAMOUS: Record<string, string> = {
  'intel-1103-1-kb-dram': 'First DRAM to sell widely', 'intel-8080': 'Intel 8080', 'mos-technology-6502': 'MOS 6502', 'zilog-z80': 'Zilog Z80', 'intel-8086': 'Intel 8086', 'motorola-68000': 'Motorola 68000', 'acorn-arm-1': 'First ARM', 'intel-80386': 'Intel 386', 'intel-pentium': 'Pentium',
  '3dfx-voodoo-graphics': '3dfx Voodoo', 'nvidia-nv10': 'GeForce 256', 'ibm-power4': 'POWER4', 'sony-cell': 'Cell', 'nvidia-g80': 'GeForce 8800', 'apple-a4': 'Apple A4', 'amd-epyc': 'AMD Epyc', 'apple-m1-ultra': 'Apple M1 Ultra',
};

interface Spot {
  e: Entry;
  chip: Chip;
  at: [x: number, z: number];
  /** Footprint of all its dies, mm. */
  w: number;
  d: number;
}

/** Fills rows left to right, oldest at the back, like lines of text. */
function arrange(): { spots: Spot[]; rows: { z: number; from: number }[] } {
  const rows: Spot[][] = [[]];
  let x = 0;
  for (const e of CATALOGUE) {
    const chip = toChip(e);
    const [w, d] = (['w', 'd'] as const).map((k) => {
      const c = k === 'w' ? 'x' : 'z';
      return Math.max(...chip.dies.map((q) => Math.abs(q[c]) + q[k] / 2)) * 2;
    });
    if (x + w > RIGHT - LEFT) {
      rows.push([]);
      x = 0;
    }
    rows[rows.length - 1].push({ e, chip, at: [x + w / 2, 0], w, d });
    x += w + 9;
  }
  let z = FRONT;
  const out: { z: number; from: number }[] = [];
  for (const row of [...rows].reverse()) {
    const deep = Math.max(...row.map((s) => s.d));
    z -= deep / 2;
    const slack = row === rows[rows.length - 1] ? 0 : (RIGHT - LEFT - (row[row.length - 1].at[0] + row[row.length - 1].w / 2)) / Math.max(1, row.length - 1);
    row.forEach((s, i) => (s.at = [LEFT + s.at[0] + slack * i, z]));
    out.unshift({ z, from: row[0].e.year });
    z -= deep / 2 + 8;
  }
  return { spots: rows.flat(), rows: out };
}
const { spots, rows } = arrange();
/** The third one lies on the bench. */
const wholeWafers = WAFER_CHIPS.filter((c) => c.parent === 'archive');
const places = new Map(spots.map((s) => [s.e.id, s]));
export const archiveAnchor = (id: string): Vec3 => {
  const s = places.get(id)!;
  return [s.at[0], TOP, s.at[1]];
};

const back = rows[0].z - 30;
const deep = 390 - back;
TABLE.z0 = back - 40;

export const archive: StageDef = {
  id: 'archive',
  parent: 'cleanroom',
  title: `${(Math.floor(TOTAL / 50) * 50).toLocaleString('en-US')} chips, ${ALL[0].year} to now`,
  short: 'Every chip',
  unit: 1e-3,
  size: Math.max(1700, deep * 1.5),
  anchor: TABLE_AT,
  focus: [(LEFT + RIGHT) / 2, 0, (390 + back) / 2],
  yaw: 0.03,
  pitch: 1.08,
  backdrop: ['#8a5a14', '#2a1704'],
  mainChild: 'bench',
  finder: true,
  story:
    'Every chip here is the size of the real piece of silicon, without its package, and you can fall into any of them. The oldest are at the back. No list of every chip ever made exists, because there are hundreds of thousands. These are the ones whose history has been written down. Where a size or process was never published, the chip says so and uses a typical one.',
  facts: [],
  // One row in three, counting from the front, or the years would run into each other.
  captions: rows.filter((_, i) => (rows.length - 1 - i) % 3 === 0).map(({ z, from }) => ({ text: String(from), at: [LEFT - 60, 0, z] as Vec3 })),
  parts: [
    { id: 'bench', name: 'The best known, side by side', enter: 'bench', boxes: [[105, 1, 128, 480, 2, 520]], note: 'The bench you started from, with the largest chip ever made and the newest processors.' },
    { id: 'wafer', name: 'How chips are made', enter: 'wafer', boxes: [[WAFER_AT[0], 0.5, WAFER_AT[2], RADIUS * 2, 1, RADIUS * 2]], note: 'A whole wafer, 300 mm across. Go in to follow one from melted silicon to finished chips.' },
    ...wholeWafers.map((c) => ({
      id: c.id, name: c.name, enter: c.id, note: `One processor made from a whole wafer, with ${c.cores.toLocaleString('en-US')} cores. The newest one is on the bench.`,
      boxes: [[c.at[0], 0.4, c.at[1], SIDE, 0.8, SIDE]] as Box[],
    })),
    ...spots.map(({ e, chip, at, w, d }) => ({
      id: e.id, name: chip.name, tag: FAMOUS[e.id], label: e.id in FAMOUS, brief: `${e.maker}, ${brief(e)}`, enter: `${e.id}/package`,
      note: `${summary(e)} ${chip.note.split(/(?<=\.) /).slice(1).join(' ')}`.trim(), facts: chip.facts,
      boxes: [[at[0], TOP / 2, at[1], w, TOP, d]] as Box[],
    })),
  ],
  build(kit) {
    kit.mesh(new THREE.BoxGeometry(TABLE.x1 - TABLE.x0, 40, TABLE.z1 - TABLE.z0).translate((TABLE.x0 + TABLE.x1) / 2, -20, (TABLE.z0 + TABLE.z1) / 2), {
      color: '#6d5637', rough: 0.62, metal: 0.05, shadow: false,
      shade: (b) => {
        const p = t.positionLocal.xz;
        return b.mul(t.max(lines(p.x.div(100), 0.004), lines(p.y.div(100), 0.004)).mul(0.3).add(0.62));
      },
    });
    const mats = rows.map(({ z }, i): BoxItem => {
      const next = rows[i + 1]?.z ?? FRONT;
      return { p: [(LEFT + RIGHT) / 2, 0.03, z], s: [RIGHT - LEFT + 24, 0.06, Math.min(60, Math.abs(next - z) * 0.92)], c: i % 2 ? '#4a4632' : '#3f4a48' };
    });
    kit.boxes(mats, { rough: 0.85, edge: 0, shadow: false });
    const dies = spots.flatMap(({ e, chip, at }) => chip.dies.map((q): BoxItem => ({ p: [at[0] + q.x, TOP / 2 + 0.03, at[1] + q.z], s: [q.w, TOP, q.d], c: tintOf(e) })));
    kit.boxes(dies, { metal: 0.85, rough: 0.3, edge: 0.35, shade: dieShade([0.5, 1.8, 5], 0.45), glow: t.color('#ffb45a').mul(t.sin(kit.time.mul(0.9).add(t.positionLocal.x.mul(0.006)).add(t.positionLocal.z.mul(0.02))).mul(0.5).add(0.5).pow(6)).mul(0.22) });

    wholeWafers.forEach((c) => drawWaferChip(kit, [c.at[0], 0.4, c.at[1]], c.id === 'wse-1' ? '#9a8f86' : '#a5804f'));

    // A finished wafer, the way into how chips are made.
    kit.mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, 0.78, 96), { color: '#9aa3b8', metal: 0.85, rough: 0.2 }, [WAFER_AT[0], 0.39, WAFER_AT[2]]);
    kit.boxes(planWafer(12, flaws(kit.rand)).dies.map(({ x, z }) => ({ p: [WAFER_AT[0] + x, 0.5, WAFER_AT[2] + z], s: [12, 1, 12], c: '#5a9fd8' })), { metal: 0.8, rough: 0.28, edge: 0.3, shade: dieShade([0.5, 1.8], 0.35) });

    // A plain copy of the bench, so it is there before you reach it.
    kit.boxes(ROWS.map(({ x, z, w, d, mat }) => ({ p: [x, 0.05, z], s: [w, 0.1, d], c: mat })), { rough: 0.8, edge: 0.25, shadow: false });
    kit.boxes(CHIPS.map((c) => ({ p: [c.at[0], BOARD / 2, c.at[1]], s: [c.pkg[0], BOARD, c.pkg[1]], c: c.board })), { rough: 0.6, edge: 0.3 });
    kit.boxes([{ p: [0, 0.4, 0], s: [215, 0.8, 215], c: '#b98a4a' }, ...CHIPS.flatMap((c) => c.dies.map((d): BoxItem => ({ p: [c.at[0] + d.x, (BOARD + DIE_TOP) / 2, c.at[1] + d.z], s: [d.w, DIE_TOP - BOARD, d.d], c: d.tint })))], { metal: 0.85, rough: 0.3, edge: 0.3, shade: dieShade([0.06, 0.5, 1.8], 0.45) });
  },
};
