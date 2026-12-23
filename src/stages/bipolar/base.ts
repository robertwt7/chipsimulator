import * as THREE from 'three/webgpu';
import type { RangeControl, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import type { Slot } from '../nodes';
import { across, gain } from './circuits';
import { INK } from './die';

const [X, BACK] = [1.7, -1.5];
/** Emitter above this height, base below it. */
const EDGE = 0.5;
const [TOP, FLOOR] = [2, -2.7];
const COUNT = 170;
/** Where the atoms at the edge of the emitter are, on the cut face. */
export const DOPANTS_AT: Vec3 = [0, EDGE, 0];

/** The gap electrons have to cross, with each one wandering at random as real ones do. */
export const makeBase = (slot: Slot): StageDef => ({
  id: `${slot.chip}/base`,
  parent: slot.parent,
  title: 'Crossing the base',
  short: 'The base',
  unit: 1e-6,
  size: 7,
  model: 'npn-base',
  anchor: slot.anchor,
  focus: [0, -0.3, BACK / 3],
  yaw: 0.28,
  pitch: 0.24,
  backdrop: ['#1f5a58', '#06191b'],
  mainChild: `${slot.chip}/dopants`,
  story:
    'Nothing pulls the electrons through the base. They wander at random, and most go straight back where they came from. The ones that happen to reach the bottom are swept away by the collector’s voltage. A few meet a hole on the way and are lost, and the base current has to replace each of those. The thinner the base, the fewer are lost.',
  facts: [['Speed', 'greatly slowed'], ['Electrons drawn', String(COUNT)], ['Real number crossing at 1 mA', 'about 6 million billion a second']],
  parts: [
    { id: 'edge', name: 'Edge of the emitter', enter: `${slot.chip}/dopants`, boxes: [[0, EDGE, BACK / 2, X * 2, 0.14, -BACK]], note: 'Where silicon full of phosphorus meets silicon with a little boron. Go in to see the atoms.' },
    { id: 'emitter', name: 'Emitter', boxes: [[0, (TOP + EDGE) / 2, BACK / 2, X * 2, TOP - EDGE, -BACK]], note: 'Full of electrons. Switching the base on lowers a barrier at its edge and lets them out.' },
    { id: 'collector', name: 'Collector', boxes: [[0, FLOOR + 0.25, BACK / 2, X * 2, 0.5, -BACK]], note: 'Any electron that touches its edge is pulled away at once.' },
  ],
  build(kit) {
    const block = (c: string) => kit.group(() => kit.boxes([{ p: [0, -0.5, BACK / 2], s: [X * 2, 1, -BACK], c }], { metal: 0.25, rough: 0.5, edge: 0.4 }));
    const [emitter, base, collector] = [INK.emitter, INK.base, INK.tub].map(block);
    emitter.position.y = TOP;
    emitter.scale.y = TOP - EDGE;
    base.position.y = EDGE;
    const cloud = kit.balls(Array.from({ length: COUNT }, () => ({ p: [0, 0, 0] as Vec3, r: 1, c: '#7df6ff' })), { detail: 2, rough: 0.3, metal: 0.1, shadow: false });

    const thick: RangeControl = {
      id: 'thick', kind: 'range', label: 'Thickness of the base', min: 0.5, max: 2.4, step: 0.1, value: 1, format: (v) => `${v.toFixed(1)} µm`, set: (v) => (thick.value = v),
      readout: () => `About ${Math.round(across(thick.value) * 1000)} of every 1,000 electrons that set out for good get across. So the output is about ${+gain(thick.value).toPrecision(2)} times the base current. Seen here: ${got} across, ${lost} lost.`,
    };
    const on: ToggleControl = { id: 'on', kind: 'toggle', label: 'Base switched on', value: true, set: (v) => (on.value = v) };
    let [got, lost] = [0, 0];
    const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * Math.PI * 2);
    const born = () => ({ x: (Math.random() * 2 - 1) * X, y: EDGE + Math.random() * (TOP - EDGE), fall: false, flash: 0 });
    const list = Array.from({ length: COUNT }, born);
    const m = new THREE.Matrix4();
    const [cool, hot, c] = [new THREE.Color('#7df6ff'), new THREE.Color('#ff5a3c'), new THREE.Color()];
    /** Spread of the walk, µm² a second. */
    const SPREAD = 0.3;
    return {
      controls: [thick, on],
      update(dt) {
        const floor = EDGE - thick.value;
        base.scale.y += (thick.value - base.scale.y) * Math.min(1, dt * 8);
        collector.position.y = EDGE - base.scale.y;
        collector.scale.y = collector.position.y - FLOOR;
        // Short steps, so that nothing jumps the gap in one.
        const steps = Math.min(8, Math.max(1, Math.ceil(dt / 0.012)));
        const h = Math.min(dt, 0.1) / steps;
        const far = Math.sqrt(2 * SPREAD * h);
        for (let s = 0; s < steps; s++)
          for (const e of list) {
            if (e.flash > 0) {
              if ((e.flash -= h) <= 0) Object.assign(e, born(), { y: TOP });
              continue;
            }
            if (e.fall) {
              if ((e.y -= h * 2.6) < FLOOR) Object.assign(e, born(), { y: TOP });
              continue;
            }
            const was = e.y;
            e.y += gauss() * far;
            e.x += gauss() * far;
            if (e.y > TOP) e.y = 2 * TOP - e.y;
            if (Math.abs(e.x) > X) e.x = Math.sign(e.x) * 2 * X - e.x;
            if (was >= EDGE && e.y < EDGE && !on.value) e.y = 2 * EDGE - e.y;
            if (e.y < floor) (e.fall = true), got++;
            // A wanderer covers 10 µm on average before it meets a hole.
            else if (e.y < EDGE && Math.random() < (h * SPREAD) / 100) (e.flash = 0.7), lost++;
          }
        list.forEach((e, i) => {
          const r = e.flash > 0 ? 0.045 + 0.07 * e.flash : 0.032;
          m.makeScale(r, r, r).setPosition(e.x, e.y, 0.05);
          cloud.setMatrixAt(i, m);
          cloud.setColorAt(i, c.copy(cool).lerp(hot, e.flash > 0 ? 1 : 0));
        });
        cloud.instanceMatrix.needsUpdate = cloud.instanceColor!.needsUpdate = true;
      },
    };
  },
});
