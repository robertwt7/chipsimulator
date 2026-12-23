import type { StageDef, Vec3 } from './types';

/**
 * All positions here are plain doubles in metres from the origin of the path's deepest stage.
 * Measured from the root they would only resolve ~1e-16 m, a tenth of a proton. Measured from
 * the bottom, small stages have small numbers, so each is exact to far below its own size.
 * The GPU never sees these numbers: the engine subtracts the focus and divides by the view
 * width first. Positions from different paths must go through `shift` before they are compared.
 */
export interface PlacedStage {
  def: StageDef;
  origin: Vec3;
  focus: Vec3;
  /** Framed width in metres. */
  width: number;
}

/** Looks stages up by id. Most are made only when someone asks for them. */
export type Registry = Pick<Map<string, StageDef>, 'get' | 'has'>;

export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function ancestry(reg: Registry, id: string): StageDef[] {
  const out: StageDef[] = [];
  for (let s = reg.get(id); s; s = s.parent ? reg.get(s.parent) : undefined) out.unshift(s);
  if (!out.length) throw new Error(`Unknown stage "${id}"`);
  return out;
}

/** Root to `id`, then onward through each `mainChild` so scrolling can continue. */
export function pathThrough(reg: Registry, id: string): PlacedStage[] {
  const defs = ancestry(reg, id);
  for (let next = defs[defs.length - 1].mainChild; next; ) {
    const s = reg.get(next)!;
    defs.push(s);
    next = s.mainChild;
  }
  const out: PlacedStage[] = [];
  let origin: Vec3 = [0, 0, 0];
  for (let i = defs.length - 1; i >= 0; i--) {
    const def = defs[i];
    out.unshift({ def, origin, focus: add(origin, def.focus ?? [0, 0, 0], def.unit), width: def.size * def.unit });
    if (i) origin = add(origin, def.anchor, -defs[i - 1].unit);
  }
  return out;
}

/** What to add to a position on path `a` to get the same place on path `b`, using the deepest stage they share. */
export function shift(a: PlacedStage[], b: PlacedStage[]): Vec3 {
  let i = 0;
  while (i + 1 < Math.min(a.length, b.length) && a[i + 1].def.id === b[i + 1].def.id) i++;
  return add(b[i].origin, a[i].origin, -1);
}

/** Index of the last stage whose framed width is at least `w`. */
function segment(path: PlacedStage[], w: number): number {
  let i = 0;
  while (i < path.length - 1 && path[i + 1].width >= w) i++;
  return i;
}

/**
 * Camera focus at view width `w`. The offset to the next stage shrinks linearly
 * with `w`, which on screen is a pure zoom about a fixed point: no swerving.
 */
export function focusAt(path: PlacedStage[], w: number): Vec3 {
  const i = segment(path, w);
  const a = path[i];
  const b = path[i + 1];
  if (!b || w >= a.width) return a.focus;
  const k = clamp((w - b.width) / (a.width - b.width), 0, 1);
  return add(b.focus, [a.focus[0] - b.focus[0], a.focus[1] - b.focus[1], a.focus[2] - b.focus[2]], k);
}

/** Segment index and eased 0..1 progress in log space, for angles and colours. */
export function progressAt(path: PlacedStage[], w: number): { i: number; t: number } {
  const i = segment(path, w);
  if (i === path.length - 1 || w >= path[i].width) return { i, t: 0 };
  const t = Math.log(path[i].width / w) / Math.log(path[i].width / path[i + 1].width);
  return { i, t: smoothstep(0, 1, t) };
}

/** The stage a visitor would say they are looking at: nearest in log width. */
export function currentIndex(path: PlacedStage[], w: number): number {
  let best = 0;
  let d = Infinity;
  path.forEach((s, i) => {
    const e = Math.abs(Math.log(s.width / w));
    if (e < d) [best, d] = [i, e];
  });
  return best;
}

/**
 * Opacity of stage `i` at view width `w`. A stage dissolves in between its
 * parent's framing and its own, and is gone by the time its child is framed.
 */
export function visibility(path: PlacedStage[], i: number, w: number): number {
  const fade = (from: number, to: number) => smoothstep(Math.log(from), Math.log(to), Math.log(w));
  const own = path[i].width;
  let v = 1;
  if (i > 0) {
    const start = own * Math.min(7, (path[i - 1].width / own) ** 0.9);
    v = fade(start, own * (start / own) ** 0.4);
  }
  if (i < path.length - 1) {
    const child = path[i + 1].width;
    const linger = path[i + 1].def.alone ? undefined : path[i].def.linger;
    const end = child * (linger ?? 1.12);
    const begin = linger ? end * 2.2 : child * Math.min(3, (own / child) ** 0.6);
    v *= fade(end, begin);
  }
  return v;
}
