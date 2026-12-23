import { hash21, resolvable, tsl as t } from '../../engine/kit';
import type { RangeControl, StageDef, ToggleControl, Vec3 } from '../../engine/types';
import { MASK, SHRINK } from './optics';

/** The patch on the wafer, mm, and the pattern on the mask that makes it. */
const [W, D] = [26, 33];
const [MW, MD] = [W * SHRINK, D * SHRINK];
const SIDE = 152;
const THICK = 6.35;
const SLIT = 1.6;
const [MX, WX] = [-46, 74];
/** The gap between the picture and the thing it is made on. */
const UP = 0.4;
/** The spot the closer stages look at. */
export const MASK_AT: Vec3 = [MX + 18, UP, 24];

/** The mask and the patch it prints, side by side at true size. */
export const mask: StageDef = {
  id: 'mask',
  parent: 'scanner',
  mainChild: 'dust',
  title: 'The pattern, four times too big',
  short: 'The mask',
  unit: 1e-3,
  size: 250,
  anchor: [MASK[0], MASK[1], 0],
  focus: [6, 0, 6],
  yaw: 0.12,
  pitch: 1,
  backdrop: ['#2f3f63', '#090d18'],
  story:
    'Each layer of a chip has a mask of its own, and a new chip needs dozens. Light falls on it through a curved slit. The mask runs under the slit one way while the wafer runs the other way at a quarter of the speed, so the picture is drawn like a photocopy. In the machine the mask hangs face down. Here it is turned over and put next to the patch it prints, at the same scale. The pattern is made up.',
  facts: [['Mask', '152 × 152 mm'], ['Patch on the wafer', 'up to 26 × 33 mm'], ['Smaller by', '4 times'], ['Push on the mask', 'up to 15 times gravity']],
  parts: [
    { id: 'mask', name: 'Mask', enter: 'dust', boxes: [[MX, -THICK / 2, 0, SIDE, THICK, SIDE]], note: 'Glass that hardly grows when it warms up, covered with a mirror of about 40 pairs of layers. The dark parts are a film that swallows the light. One speck of dust on it would be printed on every chip.' },
    { id: 'slit', name: 'Slit of light', boxes: [[MX, 2, 0, MW, 3, 12]], note: 'Curved mirrors give their sharpest picture only in a thin curved strip, so that strip is all that is used.' },
    { id: 'patch', name: 'Patch on the wafer', boxes: [[WX, 0, 0, W, 2, D]], note: 'The same picture, 26 mm wide. Light changes the coating wherever it lands, and the changed parts are washed away afterwards.' },
    { id: 'finger', name: 'Coin, 24 mm', companion: true, boxes: [[WX, 0, 52, 24, 2, 24]], note: 'About the size of a two-euro coin or a US quarter.' },
  ],
  build(kit) {
    kit.boxes([{ p: [MX, -THICK / 2, 0], s: [SIDE, THICK, SIDE], c: '#4b4470' }], { metal: 0.7, rough: 0.15, edge: 0.5 });
    kit.boxes([{ p: [WX, -1.4, 0], s: [96, 0.8, 82], c: '#59627c' }], { metal: 0.8, rough: 0.25, edge: 0.3 });
    /** Eight chips' worth of made-up circuit. `p` runs from 0 to 1 over the patch. */
    const picture = (p: any) => {
      const chip = p.mul(t.vec2(2, 4));
      const f = t.fract(chip);
      const border = t.step(0.03, f.x).mul(t.step(f.x, 0.97)).mul(t.step(0.03, f.y)).mul(t.step(f.y, 0.97));
      const big = t.floor(f.mul(t.vec2(5, 4)));
      const kind = hash21(big.add(3));
      const cell = f.mul(t.vec2(5, 4)).mul(t.mix(t.vec2(6, 5), t.vec2(3, 14), t.step(0.5, kind)));
      const on = t.step(0.45, hash21(t.floor(cell).add(kind.mul(40))));
      const gap = t.step(0.12, t.fract(cell.x)).mul(t.step(0.12, t.fract(cell.y)));
      return t.mix(0.5, on.mul(gap), resolvable(cell)).mul(border);
    };
    // How far the slit has got, 0 to 1.
    const at = t.uniform(0);
    const shape = (p: any) => p.y.add(p.x.sub(0.5).pow(2).mul(0.12));
    const uv = (x: number, w: number, d: number) => t.vec2(t.positionLocal.x.sub(x).div(w).add(0.5), t.positionLocal.z.div(d).add(0.5));
    const near = (p: any, half: number) => t.smoothstep(half, half * 0.5, t.abs(shape(p).sub(at)));
    kit.boxes([{ p: [MX, UP / 2, 0], s: [MW, UP, MD] }], {
      metal: 0.6, rough: 0.2, edge: 0,
      shade: () => { const p = uv(MX, MW, MD); return t.mix(t.color('#17131f'), t.color('#8f7fd8'), picture(p)); },
      glow: t.Fn(() => { const p = uv(MX, MW, MD); return t.color('#b48cff').mul(near(p, SLIT / D)).mul(picture(p).mul(1.4).add(0.12)); })(),
    });
    kit.boxes([{ p: [WX, -1 + UP / 2, 0], s: [W, UP, D] }], {
      metal: 0.5, rough: 0.3, edge: 0,
      // The picture arrives turned end for end, because the two run in opposite directions.
      shade: () => { const p = uv(WX, W, D); const q = t.vec2(p.x, t.oneMinus(p.y)); return t.mix(t.color('#8b94ad'), t.mix(t.color('#7a83a0'), t.color('#d79a4a'), picture(q)), t.step(shape(q), at)); },
      glow: t.Fn(() => { const p = uv(WX, W, D); const q = t.vec2(p.x, t.oneMinus(p.y)); return t.color('#b48cff').mul(near(q, SLIT / D)).mul(picture(q).mul(1.4).add(0.12)); })(),
    });
    // The edge of the area that can be used.
    const rim = (x: number, w: number, d: number, h: number): { a: Vec3; b: Vec3; r: number }[] => [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]].map(([a, b, c, e]) => ({ a: [x + (a * w) / 2, h, (b * d) / 2], b: [x + (c * w) / 2, h, (e * d) / 2], r: 0.25 }));
    kit.rods([...rim(MX, MW + 2, MD + 2, UP), ...rim(WX, W + 1.5, D + 1.5, -0.6)], { color: '#ffd24a', glow: t.color('#ffd24a').mul(0.5) });
    // Marks for lining one layer up with the next.
    kit.boxes([-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [{ p: [MX + a * 64, 0.2, b * 70] as Vec3, s: [7, 0.3, 1] as Vec3 }, { p: [MX + a * 64, 0.2, b * 70] as Vec3, s: [1, 0.3, 7] as Vec3 }])), { color: '#cfd6ea', metal: 0.8, rough: 0.2, edge: 0 });
    kit.companion(() => {
      kit.rods([{ a: [WX, -1, 52], b: [WX, 1, 52], r: 12 }], { color: '#c9a25a', metal: 0.8, rough: 0.3 });
    });

    const auto: ToggleControl = { id: 'auto', kind: 'toggle', label: 'Keep printing', value: true, set: (v) => (auto.value = v) };
    const where: RangeControl = {
      id: 'where', kind: 'range', label: 'How far the slit has got', min: 0, max: 100, step: 1, value: 0, format: (v) => `${Math.round(v)}%`,
      set: (v) => { clock = v / 100; auto.value = false; },
      readout: () => `The mask has moved ${Math.round(Math.min(1, clock) * MD)} mm and the wafer ${Math.round(Math.min(1, clock) * D)} mm.`,
    };
    let clock = 0;
    return {
      controls: [where, auto],
      moves: (part) => (part.id === 'slit' ? [0, 0, (Math.min(1, clock) - 0.5) * MD] : null),
      update(dt) {
        if (auto.value) clock = clock >= 1.25 ? 0 : clock + dt / 9;
        where.value = Math.round(Math.min(1, clock) * 100);
        at.value = Math.min(clock, 1) * 1.05;
      },
    };
  },
};
