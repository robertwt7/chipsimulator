import * as THREE from 'three/webgpu';
import { tsl as t } from '../../engine/kit';
import type { Kit } from '../../engine/kit';
import type { Part, StageDef, Vec3 } from '../../engine/types';

/** Lengths in µm. A drop every 20 µs at 70 m/s puts them this far apart. */
export const APART = 70e6 / 50_000;
/** Seconds of our time for each drop. */
const TURN = 6;
export const SLOWER = TURN * 50_000;
const DROP = 12.5;
/** The first pulse lands this far above the spot where the second one does. */
const EARLY = 210;
const FLAT = 200;
const SHOWN = 7;

const HAIR: Vec3 = [330, 0, -260];
const hair = (tall: number): Part => ({ id: 'hair', name: 'Human hair', companion: true, boxes: [[HAIR[0], 0, HAIR[2], 90, tall, 90]], note: 'About 80 µm thick, a little over three drops wide.' });

/** The same drops for both stages, which stay in step because they read the same clock. */
const drops: Pick<StageDef, 'unit' | 'build'> = {
  unit: 1e-6,
  build(kit: Kit) {
    const tin = kit.balls(Array.from({ length: SHOWN }, () => ({ p: [0, 0, 0] as Vec3, r: 1, c: '#d5dbe6' })), { detail: 4, metal: 0.95, rough: 0.12, glow: t.color('#ffb27a').mul(0.12) });
    const heat = t.uniform(0);
    const cloud = kit.balls([{ p: [0, 0, 0], r: 1, c: '#ffffff' }], { detail: 5, shadow: false, glow: t.color('#cdb2ff').mul(heat).mul(3) });
    const halo = kit.balls([{ p: [0, 0, 0], r: 1, c: '#b48cff' }], { detail: 5, shadow: false, opacity: 0.22, glow: t.color('#a47aff').mul(heat).mul(0.8) });
    const [first, second] = [t.uniform(0), t.uniform(0)];
    const weak = kit.rods([{ a: [-3600, EARLY, 0], b: [0, EARLY, 0], r: 22 }], { color: '#2a0d0d', opacity: 0.5, glow: t.color('#ff4a2a').mul(first) });
    const strong = kit.rods([{ a: [-3600, 0, 0], b: [0, 0, 0], r: 150 }], { color: '#2a0d0d', opacity: 0.35, glow: t.color('#ff4a2a').mul(second) });
    // Light leaving the cloud, in all directions.
    const LIGHT = 220;
    const rays = Array.from({ length: LIGHT }, (_, i) => {
      const h = 1 - (2 * (i + 0.5)) / LIGHT;
      const r = Math.sqrt(1 - h * h);
      return { x: Math.cos(i * 2.39996) * r, y: h, z: Math.sin(i * 2.39996) * r, late: kit.rand() * 1.1 };
    });
    const light = kit.balls(rays.map(() => ({ p: [0, 0, 0] as Vec3, r: 1, c: '#d9c2ff' })), { detail: 2, shadow: false, glow: t.color('#b48cff').mul(2.2) });
    // Splashes of tin that miss out.
    const bits = Array.from({ length: 40 }, () => {
      const a = kit.rand() * Math.PI * 2;
      const z = kit.rand() * 2 - 1;
      const s = Math.sqrt(1 - z * z);
      return new THREE.Vector3(0.5 + 0.8 * kit.rand(), Math.cos(a) * s, Math.sin(a) * s).multiplyScalar(300 + 500 * kit.rand());
    });
    const spray = kit.balls(bits.map(() => ({ p: [0, 0, 0] as Vec3, r: 1, c: '#d5dbe6' })), { detail: 2, metal: 0.9, rough: 0.2, shadow: false });

    kit.companion(() => {
      kit.mesh(new THREE.CylinderGeometry(40, 40, 3600, 24), { color: '#6b4a33', rough: 0.7 }, HAIR);
    });

    const m = new THREE.Matrix4();
    const bump = (x: number, a: number, b: number, c: number) => Math.max(0, Math.min((x - a) / (b - a), (c - x) / (c - b), 1));
    /** Seconds since the drop now being hit was level with the second pulse. */
    let phase = 0;
    return {
      controls: [],
      update(_dt, time) {
        const v = APART / TURN;
        phase = ((time + TURN / 2) % TURN) - TURN / 2;
        const lead = -v * phase;
        const before = EARLY / v;
        for (let i = 0; i < SHOWN; i++) {
          // Drops above are untouched. The one being hit spreads out, then is gone.
          const y = lead + i * APART;
          const k = Math.min(1, Math.max(0, (EARLY - y) / EARLY));
          const flat = i === 0 ? k : 0;
          const gone = i === 0 && phase > 0;
          const wide = DROP + (FLAT - DROP) * Math.sqrt(flat);
          const thin = Math.max(2, DROP * (1 - flat * 0.85));
          const s = gone ? 1e-3 : 1;
          m.makeScale(thin * s, wide * s, wide * s).setPosition(i === 0 ? flat * 30 : 0, y, 0);
          tin.setMatrixAt(i, m);
        }
        tin.instanceMatrix.needsUpdate = true;
        first.value = 2 * bump(phase, -before - 0.12, -before, -before + 0.25);
        second.value = 1.5 * bump(phase, -0.12, 0.02, 0.4);
        weak.visible = first.value > 0.01;
        strong.visible = second.value > 0.01;
        // It swells up and fades out gently, so nothing flashes.
        const hot = bump(phase, 0, 0.35, 1.6);
        heat.value = hot;
        const r = phase > 0 && hot > 0 ? (40 + 130 * Math.sqrt(Math.min(1, phase / 1.2))) * Math.min(1, hot * 1.8) : 1e-3;
        cloud.scale.setScalar(r);
        halo.scale.setScalar(r * 1.7);
        rays.forEach((d, i) => {
          const a = phase - 0.08 - d.late;
          const q = a > 0 && a < 1.6 ? 9 : 1e-3;
          const far = 90 + Math.max(0, a) * 2200;
          m.makeScale(q, q, q).setPosition(d.x * far, d.y * far, d.z * far);
          light.setMatrixAt(i, m);
        });
        light.instanceMatrix.needsUpdate = true;
        bits.forEach((d, i) => {
          const a = phase - 0.2;
          const q = a > 0 && a < 2.2 ? 9 * (1 - a / 2.2) : 1e-3;
          m.makeScale(q, q, q).setPosition(d.x * a, d.y * a, d.z * a);
          spray.setMatrixAt(i, m);
        });
        spray.instanceMatrix.needsUpdate = true;
      },
    };
  },
};

/** The stream of drops at true size. */
export const droplet: StageDef = {
  ...drops,
  id: 'droplet',
  parent: 'source',
  title: 'A stream of tin',
  short: 'Drops of tin',
  size: 7500,
  anchor: [0, 0, 0],
  focus: [200, 0, 0],
  yaw: 0.5,
  pitch: 0.2,
  backdrop: ['#4a1f38', '#0d050b'],
  mainChild: 'hit',
  story:
    'The drops really are this small and this far apart. Each is about a third as wide as a hair, and falls faster than a car on a motorway. The laser has to hit one every 20 millionths of a second, twice. Here time is slowed down 300,000 times.',
  facts: [['Drop', 'about 25 µm across'], ['Gap to the next one', '1.4 mm'], ['Slowed down', `${SLOWER.toLocaleString('en-US')} times`]],
  parts: [
    { id: 'spot', name: 'Where they are hit', enter: 'hit', boxes: [[0, 60, 0, 520, 640, 520]], note: 'Two pulses, one just after the other. Go in to watch.' },
    { id: 'drops', name: 'Drops of melted tin', boxes: [[0, APART * 1.25, 0, 140, APART * 1.4, 140]], note: 'They all follow the same path, so the laser knows where the next one will be.' },
    { id: 'beam', name: 'Laser', boxes: [[-1900, 0, 0, 2400, 300, 300]], note: 'Infrared, so you could not see it. It is drawn in red.' },
    hair(3600),
  ],
};

/** One drop, two pulses. */
export const hit: StageDef = {
  ...drops,
  id: 'hit',
  parent: 'droplet',
  title: 'One drop, two hits',
  short: 'The flash',
  size: 1300,
  anchor: [0, 0, 0],
  focus: [40, 60, 0],
  yaw: 0.6,
  pitch: 0.22,
  backdrop: ['#3a1f58', '#0a0512'],
  story:
    'The first pulse is weak. It flattens the drop into a disc, because a disc catches more of the second one. That turns it into a cloud of charged tin, about 40 times hotter than the surface of the Sun, and the cloud gives off the light that prints chips. It is gone long before the next drop arrives. The size of the disc is typical, and the flash is drawn softer than it is.',
  facts: [['Glowing cloud', 'over 200,000 °C'], ['Light it gives off', '13.5 nm'], ['Slowed down', `${SLOWER.toLocaleString('en-US')} times`]],
  parts: [
    { id: 'first', name: 'First pulse', boxes: [[-260, EARLY, 0, 300, 60, 60]], note: 'Weak, and only as wide as the drop. The drop spreads out as it falls the last fifth of a millimetre.' },
    { id: 'second', name: 'Second pulse', boxes: [[-330, 0, 0, 340, 300, 300]], note: 'Strong enough to strip many electrons from each tin atom. Infrared, so you could not see it. It is drawn in red.' },
    { id: 'cloud', name: 'Where the light is made', boxes: [[0, 0, 0, 200, 260, 260]], note: 'Tin atoms that have lost about ten electrons shine at 13.5 nm, which is the wavelength the mirrors reflect best.' },
    hair(700),
  ],
};
