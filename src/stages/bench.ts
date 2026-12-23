import { TOTAL } from '../catalogue';
import * as THREE from 'three/webgpu';
import { dieShade, hash21, iridescence, lines, resolvable, tsl as t } from '../engine/kit';
import type { StageDef, Vec3 } from '../engine/types';
import { BOARD, DIE_TOP, I4004_AT } from './bench-layout';
import { CHIPS, ROWS } from './chips';
import { NODES } from './nodes';
import { roundedPlate } from './shared';

const DIE_W = 215 / 12;
const DIE_D = 215 / 7;

const [X4, Z4] = I4004_AT;

export const bench: StageDef = {
  id: 'bench',
  parent: 'archive',
  title: 'The chips that run the world',
  short: 'The bench',
  unit: 1e-3,
  size: 720,
  anchor: [0, 0, 0],
  focus: [102, 0, 128],
  yaw: 0.07,
  pitch: 1.0,
  backdrop: ['#8a5a14', '#2a1704'],
  mainChild: 'a20-pro/package',
  story:
    `Every chip here is at true relative size on a 1 cm grid, from the largest ever made to phone chips smaller than a stamp. Point at one and scroll to fall into it. Every route ends inside a single atom. Zoom out, or search below, for ${(Math.floor(TOTAL / 50) * 50).toLocaleString('en-US')} more.`,
  facts: [],
  finder: true,
  menu: [
    { heading: 'Largest ever made', parts: ['wse-3'] },
    ...ROWS.map(({ group }) => ({ heading: group, parts: [...CHIPS.filter((c) => c.group === group).map((c) => c.id), ...(group === 'Older' ? ['i4004'] : [])] })),
  ],
  captions: ROWS.map(({ group, x, z, w, d }) => ({ text: group, at: [x - w / 2 + 5, 0, z + d / 2 - 13] as Vec3 })),
  parts: [
    {
      id: 'wse-3', name: 'Cerebras WSE-3', enter: 'wse-3', boxes: [[0, 0.4, 0, 215, 0.8, 215]],
      note: 'Normal chips are diced from a wafer by the hundred. This one is not diced at all: 84 dies stay joined and work as a single processor for training AI.',
      facts: [['Area', '46,225 mm²'], ['Transistors', '4 trillion'], ['Cores', '900,000'], ['Process', 'TSMC 5 nm']],
    },
    ...CHIPS.map((c) => ({
      id: c.id, name: c.name, tag: c.tag, enter: `${c.id}/package`, note: c.note,
      facts: [...c.facts, ['Transistor type', NODES[c.node].blurb] as [string, string]],
      boxes: [[c.at[0], DIE_TOP / 2, c.at[1], c.pkg[0], DIE_TOP, c.pkg[1]]] as [[number, number, number, number, number, number]],
    })),
    {
      id: 'i4004', name: 'Intel 4004', enter: 'i4004', boxes: [[X4, 0.5, Z4, 7.5, 1, 6]],
      note: 'The first commercial microprocessor, from 1971. Its smallest lines were 10 µm wide, large enough to see in an ordinary microscope.',
      facts: [['Die', '3 × 4 mm'], ['Transistors', '2,300'], ['Clock', '740 kHz']],
    },
    { id: 'wafer', name: '300 mm wafer outline', boxes: [[0, 0.1, -142, 90, 0.4, 14]], note: 'All modern chips are printed on round silicon wafers of this size. The WSE-3 is about the largest square that fits.' },
    { id: 'card', name: 'Bank card', companion: true, boxes: [[298, 0.4, -40, 85.6, 0.8, 54]], note: 'A standard card, 85.6 × 54 mm, for scale.' },
    { id: 'rice', name: 'Grain of rice', companion: true, boxes: [[195, 1.1, 48, 7, 2.2, 2.4]], note: 'About 7 mm long. The Intel 4004 die is smaller than this.' },
  ],
  build(kit) {
    kit.mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), {
      color: '#6d5637', rough: 0.62, metal: 0.05, shadow: false,
      shade: (b) => {
        const p = t.positionLocal.xz;
        const fine = t.max(lines(p.x.div(10), 0.008), lines(p.y.div(10), 0.008)).mul(0.22);
        const bold = t.max(lines(p.x.div(100), 0.0025), lines(p.y.div(100), 0.0025)).mul(0.5);
        return b.mul(t.max(fine, bold).add(0.62));
      },
    });
    // One mat per process row.
    kit.boxes(ROWS.map(({ x, z, w, d, mat }) => ({ p: [x, 0.05, z] as Vec3, s: [w, 0.1, d] as Vec3, c: mat })), { rough: 0.8, edge: 0.25, shadow: false });

    // Wafer-scale engine: 12 x 7 dies, visible as blocks with thin seams.
    const pos = t.positionLocal;
    const die = t.vec2(pos.x.add(107.5).div(DIE_W), pos.z.add(107.5).div(DIE_D));
    const seam = t.max(lines(die.x, 0.012), lines(die.y, 0.007));
    const block = t.floor(die.mul(t.vec2(8, 14)));
    const wave = t.sin(t.length(pos.xz.sub(t.vec2(-30, 20))).mul(0.07).sub(kit.time.mul(1.6))).mul(0.5).add(0.5);
    const lit = t.step(0.8, hash21(block.add(t.floor(kit.time.mul(1.3).add(hash21(block).mul(9))))));
    kit.mesh(new THREE.BoxGeometry(215, 0.8, 215), {
      color: '#b98a4a', metal: 0.85, rough: 0.32,
      shade: (b) => {
        const tone = hash21(block).mul(0.22).add(hash21(t.floor(die)).mul(0.14)).add(0.62);
        const cores = hash21(t.floor(die.mul(t.vec2(40, 68)))).sub(0.5).mul(0.25).mul(resolvable(die.mul(t.vec2(40, 68))));
        const rainbow = iridescence(pos.x.add(pos.z).mul(0.0035));
        return t.mix(b, rainbow, 0.4).mul(tone.add(cores)).mul(seam.mul(-0.75).add(1));
      },
      glow: t.color('#ffb347').mul(lit.mul(wave.pow(3)).mul(0.9)).mul(t.oneMinus(seam)).mul(t.step(0.9, t.normalLocal.y)),
    }, [0, 0.4, 0]);

    kit.mesh(new THREE.TorusGeometry(150, 0.35, 8, 256).rotateX(-Math.PI / 2), { color: '#ffd24a', glow: t.color('#ffd24a').mul(0.5), shadow: false }, [0, 0.2, 0]);

    const board = kit.boxes(CHIPS.map((c) => ({ p: [c.at[0], BOARD / 2, c.at[1]] as Vec3, s: [c.pkg[0], BOARD, c.pkg[1]] as Vec3, c: c.board })), { rough: 0.6, edge: 0.3 });
    board.receiveShadow = true;
    const dies = CHIPS.flatMap((c) => c.dies.map((d) => ({ p: [c.at[0] + d.x, (BOARD + DIE_TOP) / 2, c.at[1] + d.z] as Vec3, s: [d.w, DIE_TOP - BOARD, d.d] as Vec3, c: d.tint })));
    kit.boxes(dies, { metal: 0.85, rough: 0.3, edge: 0.3, shade: dieShade([0.5, 1.8, 5], 0.45) });

    kit.mesh(new THREE.BoxGeometry(7.5, 0.5, 6), { color: '#d9cfbd', rough: 0.8 }, [X4, 0.25, Z4]);
    kit.mesh(new THREE.BoxGeometry(4, 0.5, 3), { color: '#a8a27c', metal: 0.85, rough: 0.3, shade: dieShade([2, 6], 0.4) }, [X4, 0.75, Z4]);

    kit.companion(() => {
      kit.mesh(roundedPlate(85.6, 54, 3.2, 0.76), { color: '#a63d57', rough: 0.4 }, [298, 0, -40]);
      kit.boxes([{ p: [269, 0.8, -42], s: [12, 0.12, 9.5], c: '#e8c05a' }], { metal: 0.9, rough: 0.3 });
      kit.mesh(new THREE.SphereGeometry(1, 32, 20).scale(3.5, 1.1, 1.2), { color: '#f7efe0', rough: 0.5 }, [195, 1.1, 48]);
    });
  },
};
