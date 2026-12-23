import * as THREE from 'three/webgpu';
import { iridescence, tsl as t } from '../../engine/kit';
import type { Part, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import { flaws, planWafer, RADIUS } from '../wafer-plan';
import { facing, in3, KEPT, LEFT, MASK, PATH, PLASMA, REFLECTIONS, SHRINK, WAFER } from './optics';
import { MACHINE_AT } from './place';
import { bowl } from './source';

const VIOLET = '#b48cff';
/** Seconds to print one patch at the pace of a fast machine: 100 patches and 160 wafers an hour, less time to swap. */
const PATCH = 0.18;
const boxOf = (id: string): Part['boxes'] => PATH.filter((s) => s.id === id && s.wide).map(({ at, wide }) => [at[0], at[1], 0, wide, wide * 0.6, wide]);

/** The machine with its walls off. */
export const machine: StageDef = {
  id: 'scanner',
  parent: 'cleanroom',
  title: 'A printer built from mirrors',
  short: 'The machine',
  unit: 1,
  size: 6.6,
  model: 'scanner',
  anchor: MACHINE_AT,
  focus: [-0.45, 1.55, 0],
  yaw: 0.2,
  pitch: 0.16,
  backdrop: ['#2a2752', '#080716'],
  mainChild: 'source',
  alone: true,
  story:
    `Light starts as a flash from melted tin on the left, and ends as a picture on a wafer on the right. No lens can bend this light, because glass absorbs it. So mirrors do the work, in a vacuum. Each one keeps at most ${KEPT * 100}% of the light, and after ${REFLECTIONS} reflections about 2% is left. The arrangement of the mirrors is simplified.`,
  facts: [['Wavelength', '13.5 nm'], ['Light left at the wafer', 'about 2%'], ['Accuracy of the wafer table', '60 pm'], ['Mirror roughness', 'less than an atom']],
  parts: [
    { id: 'source', name: 'Light source', enter: 'source', boxes: [[PLASMA[0] + 0.1, PLASMA[1], 0, 1.1, 0.95, 0.9]], note: 'A vacuum chamber where a laser turns drops of tin into light, 50,000 times a second. Go in to see it.' },
    { id: 'laser', name: 'Laser', boxes: [[-3.35, PLASMA[1], 0, 0.8, 0.16, 0.16]], note: 'A carbon dioxide laser of the kind that cuts steel. It is so large that it stands on the floor below.' },
    { id: 'shape', name: 'Mirrors that shape the light', boxes: boxOf('shape'), note: 'They spread the light evenly over a curved slit and set the angles it arrives from.' },
    { id: 'mask', name: 'Mask', enter: 'mask', boxes: [[MASK[0], MASK[1] + 0.03, 0, 0.42, 0.14, 0.3]], note: 'The pattern for one layer of the chip, four times larger than it will be printed. It is itself a mirror, with dark lines where no light should go. Go in to see it work.' },
    { id: 'shrink', name: 'Mirrors that shrink it', boxes: boxOf('shrink'), note: 'Six mirrors make the picture four times smaller. If one were the size of Germany, its tallest hill would be a millimetre high.' },
    { id: 'wafer', name: 'Wafer being printed', boxes: [[WAFER[0], WAFER[1] - 0.08, 0, 0.44, 0.18, 0.44]], note: 'The table floats on magnets. It stops for nothing: it sweeps each patch under the slit, then hurries to the next, pushing harder than a fighter jet.' },
    { id: 'measure', name: 'Next wafer, being measured', boxes: [[2.35, WAFER[1] - 0.08, 0, 0.44, 0.18, 0.44]], note: 'While one wafer is printed, the height of the next is mapped, so that it can be kept in focus. Then the two tables trade places.' },
  ],
  build(kit) {
    // ---- the frame, cut open ----
    kit.boxes([
      { p: [-0.3, -0.06, 0], s: [6.8, 0.12, 2.4], c: '#3d4150' },
      { p: [-0.3, 1.7, -1.2], s: [6.8, 3.4, 0.06], c: '#2b2e42' },
      { p: [-0.72, 1.7, -0.62], s: [0.05, 3.4, 1.1], c: '#363a52' },
      { p: [1.75, 0.2, 0], s: [2.6, 0.24, 1.1], c: '#555b6e' },
      { p: [1.25, 2.72, -0.7], s: [1.9, 0.1, 0.9], c: '#4a4f66' },
      { p: [1.25, 1.1, -0.85], s: [1.9, 0.08, 0.6], c: '#4a4f66' },
    ], { metal: 0.45, rough: 0.5, edge: 0.35 });
    // ---- source ----
    kit.mesh(new THREE.CylinderGeometry(0.46, 0.4, 1.05, 48, 1, true).rotateZ(-Math.PI / 2), { color: '#9aa6bd', opacity: 0.16, metal: 0.4, rough: 0.2 }, [PLASMA[0] + 0.18, PLASMA[1], 0]);
    const dish = bowl();
    dish.scale(1e-3, 1e-3, 1e-3);
    kit.mesh(dish, { color: '#9aa3b8', metal: 0.9, rough: 0.16, shade: (b) => t.mix(b, iridescence(t.length(t.positionLocal.yz).mul(3)), 0.35) }, in3(PLASMA));
    kit.balls([{ p: in3(PLASMA), r: 0.035, c: '#ffffff' }], { glow: t.color('#d9c2ff').mul(4), shadow: false, detail: 4 });
    kit.rods([{ a: [-3.75, PLASMA[1], 0], b: in3(PLASMA), r: 0.016 }], { color: '#ff5a3c', glow: t.color('#ff4a2a').mul(1.6) });
    kit.mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 24, 1, true).rotateZ(Math.PI / 2), { color: '#a0a6b4', opacity: 0.3, metal: 0.5 }, [-3.4, PLASMA[1], 0]);

    // ---- light ----
    const stops = [PLASMA, ...PATH.map((s) => s.at)];
    PATH.forEach((s, i) => {
      if (!i) return;
      const shine = 1.7 * LEFT[i] ** 0.55;
      kit.rods([{ a: in3(PATH[i - 1].at), b: in3(s.at), r: 0.012 + 0.012 * (s.wide || 0.1) }], { color: '#2a2240', glow: t.color(VIOLET).mul(shine) });
    });
    // From the collector to the narrow point: a cone.
    kit.mesh(new THREE.CylinderGeometry(0.004, 0.3, 1.02, 40, 1, true).rotateZ(-Math.PI / 2), { color: VIOLET, opacity: 0.16, glow: t.color(VIOLET).mul(0.35), shadow: false }, [PATH[0].at[0] - 0.51, PLASMA[1], 0]);
    kit.packets(stops.slice(2).map((b, i) => ({ a: in3(stops[i + 1]), b: in3(b), n: Math.max(2, Math.round(Math.hypot(b[0] - stops[i + 1][0], b[1] - stops[i + 1][1]) * 5)) })), { size: 0.04, speed: 1.1, color: '#e2d2ff', gain: 2 });

    // ---- mirrors ----
    PATH.forEach((s, i) => {
      if (!s.wide) return;
      const n = facing(PATH[i - 1].at, s.at, PATH[i + 1].at);
      const g = new THREE.CylinderGeometry(s.wide / 2, s.wide / 2, 0.07, 48);
      g.rotateZ(Math.atan2(-n[0], n[1]));
      kit.mesh(g, { color: '#c5cbe0', metal: 0.95, rough: 0.08, shade: (b) => t.mix(b, iridescence(t.positionLocal.x.mul(1.4).add(i * 0.2)), 0.28) }, [s.at[0] - n[0] * 0.04, s.at[1] - n[1] * 0.04, 0]);
    });

    // ---- mask and wafers ----
    const holder = kit.group(() => {
      kit.boxes([{ p: [0, 0.09, 0], s: [0.42, 0.1, 0.32], c: '#6a708a' }], { metal: 0.5, rough: 0.4, edge: 0.4 });
      kit.boxes([{ p: [0, 0.02, 0], s: [0.152, 0.02, 0.152], c: '#7a5fd0' }], { metal: 0.8, rough: 0.2, edge: 0.5 });
    });
    const plan = planWafer(12, flaws(kit.rand));
    const patches = plan.fields;
    const bare = new THREE.Color('#6b7690');
    const done = new THREE.Color('#8f6ff0');
    const tables = [0, 1].map(() => {
      let chips!: THREE.InstancedMesh;
      const all = kit.group(() => {
        kit.boxes([{ p: [0, -0.06, 0], s: [0.42, 0.1, 0.42], c: '#8a90a4' }], { metal: 0.6, rough: 0.35, edge: 0.45 });
        kit.mesh(new THREE.CylinderGeometry(RADIUS / 1000, RADIUS / 1000, 0.004, 96), { color: '#9aa3b8', metal: 0.85, rough: 0.2 }, [0, -0.004, 0]);
        chips = kit.boxes(patches.map((f) => ({ p: [f.z / 1000, 0, f.x / 1000] as Vec3, s: [f.d / 1000 - 0.001, 0.003, f.w / 1000 - 0.001] as Vec3, c: '#6b7690' })), { metal: 0.7, rough: 0.3, edge: 0.3 });
      });
      return { all, chips, shown: -1 };
    });
    kit.boxes([{ p: [2.35, 1.0, -0.1], s: [0.3, 0.3, 0.3], c: '#6a708a' }], { metal: 0.5, rough: 0.4, edge: 0.4 });
    kit.rods([{ a: [2.35, 0.86, 0], b: [2.35, 0.5, 0], r: 0.004 }], { color: '#4ade80', glow: t.color('#4ade80').mul(1.2) });

    const fast: ToggleControl = {
      id: 'fast', kind: 'toggle', label: 'Real speed', value: false, set: (v) => (fast.value = v),
      readout: () => `${Math.min(patches.length, Math.floor(at))} of ${patches.length} patches printed. ${fast.value ? 'This is about how fast it really goes.' : 'Slowed down ten times.'}`,
    };
    /** Patches done on the wafer under the light, and how far a swap has got. */
    let [at, swap, front] = [0, 0, 0];
    const paint = (k: number, upTo: number) => {
      const s = tables[k];
      if (s.shown === upTo) return;
      s.shown = upTo;
      for (let i = 0; i < patches.length; i++) s.chips.setColorAt(i, i < upTo ? done : bare);
      s.chips.instanceColor!.needsUpdate = true;
    };
    const home: Vec3 = [WAFER[0], WAFER[1], 0];
    const wait: Vec3 = [2.35, WAFER[1], 0];
    return {
      controls: [fast],
      update(dt, time) {
        const speed = fast.value ? 1 : 0.1;
        if (at < patches.length) at = Math.min(patches.length, at + (dt * speed) / PATCH);
        else if ((swap += dt * (fast.value ? 1 : 0.4)) >= 1) {
          [at, swap, front] = [0, 0, 1 - front];
          paint(1 - front, 0);
        }
        paint(front, Math.floor(at));
        const i = Math.min(patches.length - 1, Math.floor(at));
        const k = at < patches.length ? at % 1 : 1;
        const f = patches[i];
        const n = patches[Math.min(patches.length - 1, i + 1)];
        // Two thirds of the time sweeping, one third moving on.
        const sweep = Math.min(1, k / 0.66) - 0.5;
        const go = Math.max(0, (k - 0.66) / 0.34);
        const way = i % 2 ? -1 : 1;
        const step = f.d / 1000;
        const x = f.z + (n.z - f.z) * go;
        const z = f.x + (n.x - f.x) * go;
        const s = swap * swap * (3 - 2 * swap);
        const a = tables[front].all.position;
        const b = tables[1 - front].all.position;
        a.set(home[0] - x / 1000 - sweep * step * way, home[1], -z / 1000);
        if (swap > 0) a.set(home[0] + (wait[0] - home[0]) * s, home[1], -0.42 * Math.sin(s * Math.PI));
        b.set(wait[0] + (home[0] - wait[0]) * s + (swap > 0 ? 0 : 0.1 * Math.sin(time * 0.7)), wait[1], (swap > 0 ? 0.42 * Math.sin(s * Math.PI) : 0.1 * Math.cos(time * 0.9)));
        holder.position.set(MASK[0] + sweep * step * SHRINK * way, MASK[1], 0);
      },
    };
  },
};
