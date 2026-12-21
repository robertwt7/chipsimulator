import * as THREE from 'three/webgpu';
import { dieShade, hash21, iridescence, lines, resolvable, tsl as t } from '../engine/kit';
import type { StageDef } from '../engine/types';
import { roundedPlate } from './shared';

const DIE_W = 215 / 12;
const DIE_D = 215 / 7;

export const bench: StageDef = {
  id: 'bench',
  parent: null,
  title: 'The biggest chip ever made',
  short: 'Chips on a bench',
  unit: 1e-3,
  size: 450,
  anchor: [0, 0, 0],
  focus: [50, 0, 0],
  yaw: 0.32,
  pitch: 0.86,
  backdrop: ['#8a5a14', '#2a1704'],
  mainChild: 'phone',
  story:
    'The huge square is Cerebras’ WSE-3, the largest chip ever made: one piece of silicon cut from a whole wafer. The speck to its right is a 2 nm phone processor. Everything here sits at true relative size on a 1 cm grid, under the amber light chip factories use. Scroll to fall into the phone chip, or click any chip to choose it.',
  facts: [
    ['Wafer-scale chip', '46,225 mm²'],
    ['Its transistors', '4 trillion'],
    ['2 nm phone chip', 'about 98 mm²'],
    ['First microprocessor', '12 mm², 2,300 transistors'],
  ],
  parts: [
    {
      id: 'wse', name: 'Cerebras WSE-3', enter: 'wafer-die', boxes: [[0, 0.4, 0, 215, 0.8, 215]],
      note: 'Normal chips are diced from a wafer by the hundred. This one is not diced at all: 84 dies stay joined and work as a single processor for training AI.',
      facts: [['Side', '21.5 cm'], ['Process', 'TSMC 5 nm'], ['Cores', '900,000'], ['On-chip memory', '44 GB']],
    },
    {
      id: 'phone-chip', name: '2 nm phone chip', enter: 'phone', boxes: [[182, 0.75, -20, 14, 1.5, 13]],
      note: 'Modelled on the Apple A20 Pro, made on TSMC’s N2 process and first sold in September 2026. Samsung’s Exynos 2600 reached 2 nm a few months earlier. This is where the main descent goes.',
      facts: [['Die area', 'about 98 mm²'], ['Logic density, N2', 'about 313 million/mm²']],
    },
    {
      id: 'gpu', name: 'NVIDIA H100', boxes: [[200, 1.5, -88, 55, 3, 55]],
      note: 'The chip in the middle is close to the largest a lithography machine can print in one shot, 26 × 33 mm. The WSE-3 has about 57 times its area.',
      facts: [['Die area', '814 mm²'], ['Transistors', '80 billion'], ['Process', 'TSMC 4N']],
    },
    {
      id: '4004', name: 'Intel 4004', enter: 'i4004', boxes: [[222, 0.5, -20, 7.5, 1, 6]],
      note: 'The first commercial microprocessor, from 1971. Its smallest lines were 10 µm wide, large enough to see in an ordinary microscope.',
      facts: [['Die', '3 × 4 mm'], ['Transistors', '2,300'], ['Clock', '740 kHz']],
    },
    {
      id: 'wafer', name: '300 mm wafer outline', boxes: [[0, 0.1, 142, 90, 0.4, 14]],
      note: 'All modern chips are printed on round silicon wafers of this size. The WSE-3 is about the largest square that fits.',
    },
    { id: 'card', name: 'Bank card', companion: true, boxes: [[205, 0.4, 72, 85.6, 0.8, 54]], note: 'A standard card, 85.6 × 54 mm, for scale.' },
    { id: 'rice', name: 'Grain of rice', companion: true, boxes: [[202, 1.1, 16, 7, 2.2, 2.4]], note: 'About 7 mm long. The Intel 4004 die is smaller than this.' },
  ],
  build(kit) {
    kit.mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), {
      color: '#6d5637', rough: 0.62, metal: 0.05, shadow: false,
      shade: (b) => {
        const p = t.positionLocal.xz;
        const fine = t.max(lines(p.x.div(10), 0.008), lines(p.y.div(10), 0.008)).mul(0.35);
        const bold = t.max(lines(p.x.div(100), 0.0025), lines(p.y.div(100), 0.0025)).mul(0.7);
        return b.mul(t.max(fine, bold).add(0.62));
      },
    });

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

    const board = { color: '#1d4a3a', rough: 0.6 };
    const silicon = (tint: string, freqs: number[]) => ({ color: tint, metal: 0.85, rough: 0.3, shade: dieShade(freqs, 0.4) });

    kit.mesh(roundedPlate(55, 55, 1.5, 2.2), board, [200, 0, -88]);
    kit.mesh(new THREE.BoxGeometry(26, 0.8, 31.3), silicon('#6d7f9c', [0.4, 1.4]), [200, 2.6, -88]);
    const hbm = [-1, 0, 1].flatMap((k) => [-1, 1].map((s) => ({ p: [200 + s * 19, 2.6, -88 + k * 11.5] as [number, number, number], s: [8, 0.8, 11] as [number, number, number], c: '#2b2f38' })));
    kit.boxes(hbm, { metal: 0.5, rough: 0.4 });

    kit.mesh(roundedPlate(14, 13, 0.4, 1), board, [182, 0, -20]);
    kit.mesh(new THREE.BoxGeometry(10.2, 0.5, 9.63), silicon('#7aa3b8', [0.9, 3]), [182, 1.25, -20]);

    kit.mesh(new THREE.BoxGeometry(7.5, 0.5, 6), { color: '#d9cfbd', rough: 0.8 }, [222, 0.25, -20]);
    kit.mesh(new THREE.BoxGeometry(4, 0.5, 3), silicon('#a8a27c', [2, 6]), [222, 0.75, -20]);

    kit.companion(() => {
      kit.mesh(roundedPlate(85.6, 54, 3.2, 0.76), { color: '#a63d57', rough: 0.4 }, [205, 0, 72]);
      kit.boxes([{ p: [176, 0.8, 70], s: [12, 0.12, 9.5], c: '#e8c05a' }], { metal: 0.9, rough: 0.3 });
      kit.mesh(new THREE.SphereGeometry(1, 32, 20).scale(3.5, 1.1, 1.2), { color: '#f7efe0', rough: 0.5 }, [202, 1.1, 16]);
    });
  },
};
