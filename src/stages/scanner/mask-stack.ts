import * as THREE from 'three/webgpu';
import { tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { RangeControl, StageDef } from '../../engine/types';
import { familiar } from '../familiar';
import { ElementPicker } from '../element-picker';
import { Atoms } from '../matter';
import { BLACK } from './mask-close';
import { CAP_D, DARK_D, LEAN, LIGHT, PAIR, PAIRS, PERIOD, reflect, stack, type Stuff } from './mirror';

/** nm. Lines 64 nm wide with gaps as wide between them. */
const W = 64;
const X = 190;
const Z = 110;
const DEEP = CAP_D + PAIRS * PERIOD;
const UP = 190;
const TINT: Record<Stuff, string> = { cap: '#e3b25c', si: '#4e6fc0', mix: '#7d7bb0', mo: '#c3cbdc', dark: BLACK };
const GLASS = '#3b5a70';

const virus = familiar(620e-9, 1e-9, [-X - 95, -DEEP - 50, -Z / 2]);

/** Forty pairs of layers, cut open, with the light worked out layer by layer. */
export const mirror: StageDef = {
  id: 'mirror',
  parent: 'mask-lines',
  mainChild: 'mirror-atoms',
  title: 'Forty mirrors in one',
  short: 'Mirror layers',
  unit: 1e-9,
  size: 700,
  // In the gap after the first fine line of a strip.
  anchor: [0, 0, 0],
  focus: [-30, -45, -Z / 2],
  yaw: 0.36,
  pitch: 0.24,
  backdrop: ['#33307a', '#0a0a1c'],
  story:
    'Molybdenum and silicon take turns, forty times over. One pair on its own sends back less than 1% of the light. A pair is half a wave thick, so what comes back from every pair is in step with the rest, and it all adds up to a bright reflection. The glow shows the strength of the light in each layer, worked out from measured values. Change the color of the light a little and the layers fall out of step.',
  facts: [['One pair', 'about 7 nm'], ['The light’s wavelength', '13.5 nm'], ['Sent back', `about ${Math.round(reflect(stack(PAIRS)).back * 100)}%`], ['Sent back by the dark film', 'about 1%']],
  parts: [
    { id: 'dark', name: 'Dark film', boxes: [[W, DARK_D / 2, -Z / 2, W, DARK_D, Z], [-W, DARK_D / 2, -Z / 2, W, DARK_D, Z]], note: 'About 60 nm of a tantalum compound. Light has to cross it twice, and only about 1% makes it back out.' },
    { id: 'cap', name: 'Lid of ruthenium', boxes: [[0, -CAP_D / 2, -Z / 2, X * 2, CAP_D * 2, Z]], note: 'A few nanometres of a metal that hardly rusts. It protects the layers below while the mask is cleaned.' },
    { id: 'pairs', name: 'Layers', enter: 'mirror-atoms', boxes: [[0, -CAP_D - (DEEP - CAP_D) / 2, -Z / 2, X * 2, DEEP - CAP_D, Z]], note: 'The pale ones are molybdenum and the blue ones silicon. One layer off by the width of an atom shifts all those above it.' },
    { id: 'glass', name: 'Glass plate', boxes: [[0, -DEEP - 25, -Z / 2, X * 2, 50, Z]], note: 'A mixture that barely grows when it is warm. It goes on for another 6 millimetres.' },
    { id: 'in', name: 'Light coming in', boxes: [[-15 - 60 * Math.tan(LEAN), 125, -Z / 2, 26, 120, 60]], note: 'The stripes are single waves at true size, 13.5 nm from one to the next. Coming in and going out are drawn side by side. In reality they overlap.' },
    { id: 'out', name: 'Light going out', boxes: [[15 + 60 * Math.tan(LEAN), 125, -Z / 2, 26, 120, 60]], note: 'Its brightness here follows the share that is sent back.' },
    virus.part,
  ],
  build(kit) {
    const films = stack(PAIRS);
    // The wave in each layer, whether the layer is there, and which material it is.
    const kinds = Object.keys(TINT) as Stuff[];
    const cells = t.uniformArray(films.map((f) => new THREE.Vector4(0, 0, 0, kinds.indexOf(f.of))), 'vec4');
    const tints = t.uniformArray(kinds.map((k) => new THREE.Color(TINT[k])), 'color');
    const clock = t.uniform(0);
    const back = t.uniform(0.6);
    let y = 0;
    const layers: BoxItem[] = films.map((f) => {
      const b: BoxItem = { p: [0, y - f.d / 2, -Z / 2], s: [X * 2, f.d, Z] };
      y -= f.d;
      return b;
    });
    // Only the gaps between dark lines let light in, and it slants a little on the way down.
    const gap = (x: any) => t.smoothstep(W / 2 + 3, W / 2 - 3, t.abs(t.mod(x.add(W * 21), W * 2).sub(W)));
    const wave = t.vertexStage(cells.element(t.int(t.instanceIndex)));
    kit.boxes(layers, {
      metal: 0.45, rough: 0.4, edge: 0,
      // Layers that are switched off turn into glass.
      shade: () => t.mix(t.color(GLASS), t.vertexStage(tints.element(t.int(wave.w))), wave.z),
      glow: t.Fn(() => {
        const now = wave.x.mul(t.cos(clock)).add(wave.y.mul(t.sin(clock)));
        return t.color('#a877ff').mul(now.mul(now)).mul(wave.z).mul(gap(t.positionLocal.x.add(t.positionLocal.y.mul(Math.tan(LEAN))))).mul(0.75);
      })(),
    });
    kit.boxes([{ p: [0, -DEEP - 25, -Z / 2], s: [X * 2, 50, Z] }], { color: GLASS, metal: 0.1, rough: 0.35, edge: 0.2 });
    const bars: BoxItem[] = [];
    for (const [x0, x1] of [[-X, -W * 2.5], [-W * 1.5, -W / 2], [W / 2, W * 1.5], [W * 2.5, X]]) bars.push({ p: [(x0 + x1) / 2, DARK_D / 2, -Z / 2], s: [x1 - x0, DARK_D, Z] });
    kit.boxes(bars, { color: '#3a3150', metal: 0.3, rough: 0.55, edge: 0.4 });

    // Waves on their way in and out, at true length.
    const long = t.uniform(LIGHT);
    const beam = (x: number, w: number, foot: number, dir: 1 | -1) => {
      const g = kit.group(() => {
        const stripe = t.pow(t.cos(t.positionLocal.y.mul(Math.PI).div(long).add(clock.mul(dir === -1 ? 1 : -1))), 4);
        kit.boxes([{ p: [0, UP / 2, 0], s: [w, UP, 56] }], { color: '#1b1238', opacity: 0.4, edge: 0, shadow: false, glow: t.color(dir === -1 ? '#b48cff' : '#7fb4ff').mul(stripe).mul(dir === -1 ? 1 : back.mul(1.2)) });
      });
      g.position.set(x, foot, -Z / 2);
      g.rotation.z = -dir * LEAN;
    };
    for (const x of [-W * 2, 0, W * 2]) {
      beam(x - 14, 25, 1, -1);
      beam(x + 14, 25, 1, 1);
    }
    for (const x of [-W, W]) beam(x, 50, DARK_D + 1, -1);
    virus.draw(kit);

    let shown = 0;
    const work = () => {
      const r = reflect(stack(pairs.value), color.value);
      shown = r.back;
      films.forEach((_, i) => {
        const f = r.field[i];
        const cell = cells.array[i] as THREE.Vector4;
        cell.set(f ? f[0] : 0, f ? f[1] : 0, f ? 1 : 0, cell.w);
      });
      back.value = shown;
      long.value = color.value;
    };
    const pairs: RangeControl = {
      id: 'pairs', kind: 'range', label: 'Pairs of layers', min: 1, max: PAIRS, step: 1, value: PAIRS, format: String,
      set: (v) => { pairs.value = Math.round(v); work(); },
    };
    const color: RangeControl = {
      id: 'wave', kind: 'range', label: 'Wavelength of the light', min: 12.5, max: 14.5, step: 0.05, value: LIGHT, format: (v) => `${v.toFixed(2)} nm`,
      set: (v) => { color.value = v; work(); },
      readout: () => `${(shown * 100).toFixed(shown < 0.1 ? 1 : 0)}% of the light comes back.${pairs.value === PAIRS && color.value === LIGHT ? ' Twenty more pairs would add only 1% more, because hardly any light gets that deep.' : ''}`,
    };
    work();
    return { controls: [pairs, color], update(dt) { clock.value = (clock.value + dt * 2.2) % (Math.PI * 200); } };
  },
};

/** nm. Where the close-up is taken: just under the lid, in the middle gap. */
const [AX, AZ] = [6, 2.2];
const LOW = -(CAP_D + PERIOD * 1.55);
const MID = LOW / 2;

/** The top of the mirror, atom by atom. */
export const mirrorAtoms: StageDef = {
  id: 'mirror-atoms',
  parent: 'mirror',
  title: 'Every atom of a mirror',
  short: 'Its atoms',
  unit: 1e-9,
  size: 23,
  anchor: [0, MID, -AZ / 2],
  yaw: 0.34,
  pitch: 0.24,
  backdrop: ['#2e3d78', '#080a18'],
  story:
    'The top of the mirror: the ruthenium lid, then the first layers. A molybdenum layer is only about eight atoms deep, and its atoms stand in rows. The silicon has no order at all, like glass. Where the two meet they react and form a mixed layer about 1 nanometre thick. Fewer mixed atoms would mean a better mirror.',
  facts: [['One pair', 'about 7 nm'], ['Allowed roughness', 'less than one atom']],
  parts: [
    { id: 'lid', name: 'Ruthenium', boxes: [[0, -CAP_D / 2 - MID, 0, AX * 2, CAP_D, AZ * 2]], note: 'The lid. It touches the vacuum, and the bit of oxygen and hydrogen left in it.' },
    { id: 'mo', name: 'Molybdenum', boxes: [[0, -CAP_D - PAIR[0].d - PAIR[1].d - PAIR[2].d / 2 - MID, 0, AX * 2, PAIR[2].d, AZ * 2]], note: 'A metal, in tiny crystals. It bends this light more than silicon does, and that difference is what makes the surface between them reflect.' },
    { id: 'mix', name: 'Mixed layer', boxes: [[0, -CAP_D - PAIR[0].d - PAIR[1].d - PAIR[2].d - PAIR[3].d / 2 - MID, 0, AX * 2, PAIR[3].d, AZ * 2]], note: 'One molybdenum for every two silicon atoms, in no order.' },
    { id: 'si', name: 'Silicon', boxes: [[0, -CAP_D - PERIOD + PAIR[4].d - PAIR[4].d / 2 - PAIR[0].d / 2 - MID, 0, AX * 2, PAIR[4].d + PAIR[0].d, AZ * 2]], note: 'The same element as the chip, but not a crystal. It lets this light through better than almost any other solid.' },
    { id: 'pair', name: 'One pair', boxes: [[-AX - 1.2, -CAP_D - PERIOD / 2 - MID, AZ, 0.8, PERIOD, 0.8]], note: 'About 7 nanometres, half a wave of the light.' },
  ],
  *build(kit) {
    const atoms = new Atoms(kit.rand);
    let y = 0;
    for (const f of [{ of: 'cap' as Stuff, d: CAP_D }, ...PAIR, ...PAIR]) {
      const low = Math.max(LOW, y - f.d);
      if (low >= y) break;
      atoms.fill(({ cap: 'ru', si: 'glassySi', mix: 'mosi2', mo: 'mo', dark: 'mosi2' } as const)[f.of], -AX, AX, low - MID, y - MID, -AZ, AZ);
      y -= f.d;
    }
    // A wave of light sinking through: atoms brighten as it passes.
    const at = kit.time.mul(2.4);
    yield* atoms.settle();
    const pick = new ElementPicker([atoms], undefined, { Si: 'Lets this light through better than almost any other solid.' });
    yield* atoms.addTo(kit, { jitter: 0.012, weights: pick.weights, shade: (c, centre) => c.add(t.color('#a877ff').mul(t.pow(t.cos(centre.y.mul((2 * Math.PI) / LIGHT).add(at)), 2)).mul(t.smoothstep(LOW * 0.75, -LOW * 0.6, centre.y)).mul(0.2)) });
    kit.dimension([-AX - 1.2, -CAP_D - MID, AZ], [-AX - 1.2, -CAP_D - PERIOD - MID, AZ], 0.07);
    return { controls: [pick.control], update: (dt) => pick.update(dt) };
  },
};
