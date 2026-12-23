import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rush } from './build';
import { LITE } from './device';
import type { Box, Vec3 } from './types';

// The published TSL types reject many valid node expressions, so nodes are untyped here.
type N = any;
const base = TSL as any;
/**
 * A number the shader reads instead of having it written into its text. Shaders with the same text are
 * compiled once and shared, and compiling is what freezes the picture when a new scene comes into view.
 */
const num = (v: number): N => base.uniform(v);
/** The shader language, with colours as settings for the same reason. `strength` above 1 makes one glow. */
const t = {
  ...base,
  color: (c: THREE.ColorRepresentation, strength = 1): N => base.uniform(new THREE.Color(c).multiplyScalar(strength)),
};

/** Uniforms shared by every material. The engine writes them once per frame. */
export const globals = {
  time: t.uniform(0),
  camDist: t.uniform(11),
  compare: t.uniform(1),
};

export interface BoxItem {
  p: Vec3;
  s: Vec3;
  c?: THREE.ColorRepresentation;
}

export interface SurfaceOpts {
  color?: THREE.ColorRepresentation;
  metal?: number;
  rough?: number;
  /** Receives the base colour, returns the final colour node. */
  shade?: (base: N) => N;
  /** Emissive node. Values above 1 bloom. */
  glow?: N;
  /** Below 1 makes the surface see-through. */
  opacity?: number;
  /** Brightness of box edge lines, 0 to disable. */
  edge?: number;
  shadow?: boolean;
}

export const hash21 = (p: N): N => t.fract(t.sin(t.dot(p, t.vec2(127.1, 311.7))).mul(43758.5453));
/**
 * Per-box value computed once per vertex. Hash `aSeed` inside this, not in the
 * fragment stage: interpolation error there turns a hash into speckle.
 */
export const perBox = (node: N): N => t.vertexStage(node);
export const hash11 = (x: N): N => t.fract(t.sin(t.mul(x, 91.3458)).mul(47453.5453));

/** 1 while a pattern of this frequency is resolvable on screen, 0 once it would alias. */
export const resolvable = (coord: N): N => {
  const w = t.fwidth(coord);
  const m = w.x === undefined ? w : t.max(w.x, w.y);
  return t.oneMinus(t.smoothstep(0.25, 0.9, m));
};

/** Anti-aliased lines at every integer of a scalar coordinate. */
export const lines = (c: N, halfWidth: number): N => {
  const f = t.abs(t.fract(c.sub(0.5)).sub(0.5));
  const w = t.fwidth(c);
  return t.oneMinus(t.smoothstep(halfWidth, w.mul(1.5).add(halfWidth), f)).mul(t.oneMinus(t.smoothstep(0.2, 0.7, w)));
};

/** Thin-film interference: silicon's rainbow, driven by viewing angle. */
export const iridescence = (phase: N = 0): N => {
  const c = t.abs(t.dot(t.normalView, t.positionViewDirection));
  return t.cos(t.vec3(0, 0.33, 0.67).add(c.mul(1.6)).add(phase).mul(6.2832)).mul(0.5).add(0.5);
};

/** Irregular rectangles inside rows, the texture of placed logic seen from far away. */
const macro = (p: N, f: N): N => {
  const q = p.mul(f);
  const row = t.floor(q.y);
  const x = q.x.mul(hash11(row.add(3.7)).mul(0.7).add(0.35)).add(hash11(row).mul(40));
  return hash21(t.vec2(t.floor(x), row)).sub(0.5).mul(resolvable(q));
};

/** Floorplan surface with detail at each frequency (features per local unit). */
export const dieShade = (freqs: number[], irid = 0.22) => (base: N): N => {
  const p = t.positionLocal.xz;
  let v: N = t.float(0.6);
  const sizes = freqs.map(num);
  sizes.forEach((f, i) => (v = v.add(macro(p, f).mul(i === 0 ? 0.3 : 0.42))));
  const rainbow = iridescence(macro(p, sizes[0]).mul(0.5));
  return base.mul(v).add(rainbow.mul(num(irid)).mul(v));
};

const ign = () => {
  const p = t.screenCoordinate.xy;
  return t.fract(t.fract(t.dot(p, t.vec2(0.06711056, 0.00583715))).mul(52.9829189));
};

/** Tone curve and screen encoding. The light picture does these per object, which saves drawing it all twice. */
export const graded = (c: N): N => t.sRGBTransferOETF(t.acesFilmicToneMapping(c, 1.05));
/** Makes a material draw straight to the screen on phones. Every material needs it there. */
export function direct<T extends THREE.Material>(mat: T): T {
  if (!LITE) return mat;
  const m = mat as N;
  const setup = m.setupOutput.bind(m);
  m.setupOutput = (builder: N, out: N) => {
    const c = setup(builder, out);
    return t.vec4(graded(c.xyz), c.w);
  };
  return mat;
}

/** Light for phones, worked out at the corners of a shape instead of at every pixel: two lamps, sky and ground, and a soft reflection. */
function simpleLight(m: N, metal: N, rough: N, n: N = t.normalView) {
  const dir = (x: number, y: number, z: number) => t.normalize(t.cameraViewMatrix.mul(t.vec4(x, y, z, 0)).xyz);
  const above = dir(0, 1, 0);
  const lamp = dir(-7, 13, 5);
  const back = t.reflect(t.positionViewDirection.negate(), n);
  const sky = t.dot(n, above).mul(0.5).add(0.5);
  const diffuse = t.vec3(1, 0.95, 0.86).mul(t.saturate(t.dot(n, lamp)).mul(0.68)).add(t.vec3(0.62, 0.72, 1).mul(t.saturate(t.dot(n, dir(9, 5, -8))).mul(0.34))).add(sky.mul(0.28).add(0.15));
  const glint = t.pow(t.saturate(t.dot(back, lamp)), t.oneMinus(rough).mul(40).add(4)).mul(t.float(1.3).sub(rough));
  const gloss = t.smoothstep(-0.35, 0.9, t.dot(back, above)).mul(0.55).add(0.12).add(glint);
  const [d, s] = [t.vertexStage(diffuse), t.vertexStage(gloss)];
  m.setupOutgoingLight = () => t.diffuseColor.xyz.mul(d.mul(t.oneMinus(metal.mul(0.75)))).add(t.mix(t.vec3(0.04), t.diffuseColor.xyz, metal).mul(s));
}

const spheres = new Map<number, THREE.IcosahedronGeometry>();
/** A ball of radius 1. Copying one is much faster than working it out again. */
function sphere(detail: number): THREE.BufferGeometry {
  let g = spheres.get(detail);
  if (!g) {
    spheres.set(detail, (g = new THREE.IcosahedronGeometry(1, detail)));
    g.deleteAttribute('uv');
  }
  return new THREE.BufferGeometry().copy(g);
}

const inks = new Map<THREE.ColorRepresentation, number[]>();
/** A colour's red, green and blue. Working them out from text is slow, and thousands of boxes share a few colours. */
function ink(c: THREE.ColorRepresentation): number[] {
  let v = inks.get(c);
  if (!v) inks.set(c, (v = new THREE.Color(c).toArray()));
  return v;
}

/** Many copies of one shape, each `size` large at `p`. Writes the numbers directly: going through matrices takes several times as long. */
function copies<T>(geo: THREE.BufferGeometry, mat: THREE.Material, items: T[], put: (item: T) => { p: Vec3; s: Vec3 }, tint?: (item: T) => THREE.ColorRepresentation) {
  const mesh = new THREE.InstancedMesh(geo, mat, 0);
  const at = new Float32Array(items.length * 16);
  const colors = tint && new Float32Array(items.length * 3);
  items.forEach((item, i) => {
    const { p, s } = put(item);
    const k = i * 16;
    at[k] = s[0];
    at[k + 5] = s[1];
    at[k + 10] = s[2];
    at[k + 12] = p[0];
    at[k + 13] = p[1];
    at[k + 14] = p[2];
    at[k + 15] = 1;
    if (colors) colors.set(ink(tint(item)), i * 3);
  });
  mesh.instanceMatrix = new THREE.InstancedBufferAttribute(at, 16);
  if (colors) mesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
  mesh.count = items.length;
  return mesh;
}

/** The three sides of a box that meet at its +x, +y, +z corner. */
function halfBox(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  // Its six sides come in the order +x, -x, +y, -y, +z, -z, with six corners each in the index.
  g.setIndex([0, 2, 4].flatMap((side) => Array.from(g.index!.array.slice(side * 6, side * 6 + 6))));
  return g;
}

/**
 * Sorts atoms so the ones a visitor usually sees first are drawn first. Those behind are then skipped
 * before their colour is worked out. Views start from above and in front.
 */
export function* nearestFirst(at: Float32Array, tint: Uint8Array): Generator<void, [Float32Array, Uint8Array]> {
  const n = at.length / 4;
  const SOME = 16384;
  const depth = new Float32Array(n);
  let [lo, hi] = [Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const d = (depth[i] = -(at[i * 4] * 0.4 + at[i * 4 + 1] * 0.6 + at[i * 4 + 2] * 0.7));
    if (d < lo) lo = d;
    if (d > hi) hi = d;
    if (i % SOME === 0) yield;
  }
  // Rough order is enough, so deal them into slots: a real sort of this many atoms freezes a phone.
  const SLOTS = 1024;
  const slot = (d: number) => Math.min(SLOTS - 1, Math.floor(((d - lo) / (hi - lo || 1)) * SLOTS));
  const next = new Uint32Array(SLOTS + 1);
  for (let i = 0; i < n; i++) next[slot(depth[i]) + 1]++;
  yield;
  for (let i = 1; i <= SLOTS; i++) next[i] += next[i - 1];
  const [p, c] = [new Float32Array(at.length), new Uint8Array(tint.length)];
  for (let i = 0; i < n; i++) {
    const to = next[slot(depth[i])]++ * 4;
    for (let k = 0; k < 4; k++) {
      p[to + k] = at[i * 4 + k];
      c[to + k] = tint[i * 4 + k];
    }
    if (i % SOME === 0) yield;
  }
  return [p, c];
}

/**
 * Builds geometry for one stage. Every material made here fades with the stage
 * through a screen-door dissolve, which keeps opaque objects opaque and sorted.
 */
export class Kit {
  readonly root = new THREE.Group();
  readonly companions = new THREE.Group();
  readonly fade: N = t.uniform(0);
  /** Shrinks moving dots as the view closes in, or they would grow into balls that hide the stage below. */
  readonly dots: N = t.uniform(1);
  readonly time: N = globals.time;
  private seed = 1;
  private target: THREE.Group = this.root;

  constructor() {
    this.root.add(this.companions);
  }

  /** Frees everything this stage put on the GPU. */
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      (m as unknown as THREE.InstancedMesh).dispose?.();
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
  }

  /** Deterministic random, so a stage looks the same on every visit. */
  rand = (): number => {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let x = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };

  /** Everything added inside `fn` belongs to the "compare" layer. */
  companion(fn: () => void) {
    const outer = this.target;
    this.target = this.companions;
    fn();
    this.target = outer;
  }

  /** Everything added inside `fn` moves together. Returns the group. */
  group(fn: () => void): THREE.Group {
    const outer = this.target;
    const g = new THREE.Group();
    outer.add(g);
    this.target = g;
    fn();
    this.target = outer;
    return g;
  }

  add<T extends THREE.Object3D>(o: T): T {
    o.traverse((c) => (c.frustumCulled = false)); // groups are rescaled every frame; bounds would lie
    this.target.add(o);
    return o;
  }

  material(o: SurfaceOpts = {}): THREE.MeshStandardNodeMaterial {
    const [metal, rough] = [o.metal ?? 0.1, o.rough ?? 0.55];
    const m = (LITE ? direct(new THREE.MeshBasicNodeMaterial()) : new THREE.MeshStandardNodeMaterial({ metalness: metal, roughness: rough })) as N;
    if (LITE) simpleLight(m, num(metal), num(rough));
    const base = t.color(o.color ?? '#ffffff');
    m.colorNode = o.shade ? o.shade(base) : base;
    if (o.glow) m.emissiveNode = o.glow;
    if (o.opacity !== undefined && o.opacity < 1) {
      m.transparent = true;
      m.depthWrite = false;
      m.opacityNode = this.fade.mul(num(o.opacity));
    } else {
      // Anything between the camera and the subject dissolves as we fly through it.
      const near = t.smoothstep(globals.camDist.mul(0.22), globals.camDist.mul(0.5), t.positionView.z.negate());
      m.maskNode = ign().lessThan(this.fade.mul(near).mul(1.02));
      m.maskShadowNode = ign().lessThan(this.fade.mul(1.02));
    }
    return m;
  }

  mesh(geo: THREE.BufferGeometry, o: SurfaceOpts = {}, at: Vec3 = [0, 0, 0]): THREE.Mesh {
    const m = new THREE.Mesh(geo, this.material(o));
    m.position.set(...at);
    m.castShadow = !LITE && (o.shadow ?? true) && !(o.opacity && o.opacity < 1);
    m.receiveShadow = true;
    return this.add(m);
  }

  /**
   * Instanced boxes. In `shade`/`glow` nodes: `positionLocal` is the position in
   * stage units, attribute `aSeed` is a per-box random, `aDim` its size.
   */
  boxes(items: BoxItem[], o: SurfaceOpts & { whole?: boolean } = {}): THREE.InstancedMesh {
    // No more than three sides of a box can face the camera. With thousands of boxes a phone draws just those.
    const half = LITE && !o.whole && items.length > 1000;
    const geo = half ? halfBox() : new THREE.BoxGeometry(1, 1, 1);
    geo.deleteAttribute('uv');
    const dim = new Float32Array(items.length * 3);
    const seed = new Float32Array(items.length);
    items.forEach((b, i) => {
      dim[i * 3] = b.s[0];
      dim[i * 3 + 1] = b.s[1];
      dim[i * 3 + 2] = b.s[2];
      seed[i] = this.rand();
    });
    geo.setAttribute('aDim', new THREE.InstancedBufferAttribute(dim, 3));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));

    const edge = o.edge ?? 0.35;
    const bright = num(edge * 2);
    const inner = o.shade ?? ((b: N) => b);
    const shade = (base: N) => {
      const c = inner(base);
      if (!edge) return c;
      const d = t.float(0.5).sub(t.abs(t.positionGeometry)).mul(t.attribute('aDim', 'vec3'));
      const mid = d.x.add(d.y).add(d.z).sub(t.max(d.x, t.max(d.y, d.z))).sub(t.min(d.x, t.min(d.y, d.z)));
      const w = t.fwidth(mid);
      const line = t.oneMinus(t.smoothstep(w.mul(0.4), w.mul(1.6), mid));
      return c.add(c.add(0.08).mul(line).mul(bright));
    };
    const mat = this.material({ ...o, shade }) as N;
    if (half) {
      const size = t.attribute('aDim', 'vec3');
      const centre = t.positionLocal.sub(t.positionGeometry.mul(size));
      const eye = t.modelWorldMatrixInverse.mul(t.vec4(t.cameraPosition, 1)).xyz;
      const toward = t.step(0, eye.sub(centre)).mul(2).sub(1);
      mat.positionNode = centre.add(t.positionGeometry.mul(size).mul(toward));
      mat.side = THREE.DoubleSide; // mirrored sides are wound the other way
      simpleLight(mat, num(o.metal ?? 0.1), num(o.rough ?? 0.55), t.normalize(t.modelViewMatrix.mul(t.vec4(t.normalGeometry.mul(toward), 0)).xyz));
    }
    const mesh = copies(geo, mat, items, (b) => b, items.some((b) => b.c !== undefined) ? (b) => b.c ?? '#ffffff' : undefined);
    mesh.castShadow = !LITE && (o.shadow ?? true) && !(o.opacity && o.opacity < 1);
    mesh.receiveShadow = true;
    return this.add(mesh);
  }

  /**
   * Boxes that come and go along a timeline. Each grows out of one face between
   * `from` and `from + 1`, and retreats to it (or to another) from `until` on.
   * `swap` makes it appear or vanish at once, so a whole block can hand over to its pieces.
   */
  timeline(items: (BoxItem & { from: number; until?: number; grow?: Vec3; shrink?: Vec3; swap?: 'in' | 'out' | 'both' })[], o: SurfaceOpts & { step: N }) {
    const life = new Float32Array(items.length * 4);
    const pack = ([x, y, z]: Vec3) => x + 1 + (y + 1) * 3 + (z + 1) * 9;
    items.forEach((b, i) => life.set([b.from, b.until ?? 1e6, pack(b.grow ?? [0, 1, 0]) + (b.swap === 'in' || b.swap === 'both' ? 27 : 0), pack(b.shrink ?? b.grow ?? [0, 1, 0]) + (b.swap === 'out' || b.swap === 'both' ? 27 : 0)], i * 4));
    const mesh = this.boxes(items, { ...o, whole: true });
    mesh.geometry.deleteAttribute('aSeed');
    mesh.geometry.setAttribute('aLife', new THREE.InstancedBufferAttribute(life, 4));
    const l = t.attribute('aLife', 'vec4');
    const unpack = (k: N) => t.vec3(t.mod(k, 3), t.mod(t.floor(k.div(3)), 3), t.mod(t.floor(k.div(9)), 3)).sub(1);
    const pace = (k: N) => t.select(k.greaterThan(26.5), 1000, 1);
    const ease = (v: N) => t.smoothstep(0, 1, t.saturate(v));
    const born = ease(o.step.sub(l.x).add(1).mul(pace(l.z)));
    const gone = ease(o.step.sub(l.y).add(1).mul(pace(l.w)));
    const size = t.attribute('aDim', 'vec3');
    const g = t.positionGeometry;
    // Pull each vertex toward the face it grows from, along the growth axis only.
    const pull = (axis: N, k: N) => axis.mul(t.dot(g, axis).add(0.5)).mul(size).mul(k);
    const mat = mesh.material as N;
    const alive = born.greaterThan(0.001).and(gone.lessThan(0.999));
    mat.positionNode = t.positionLocal.sub(pull(unpack(l.z), t.oneMinus(born))).sub(pull(unpack(l.w), gone)).mul(t.select(alive, 1, 0));
    return mesh;
  }

  /** Instanced spheres. `jitter` adds thermal vibration, in stage units. */
  balls(items: { p: Vec3; r: number; c: THREE.ColorRepresentation }[], o: SurfaceOpts & { detail?: number; jitter?: number } = {}) {
    // The more balls, the smaller each one is, and the fewer corners a phone needs to draw for it.
    const round = items.length > 400 ? 1 : items.length > 60 ? 2 : 3;
    const geo = sphere(LITE ? Math.min(o.detail ?? 3, round) : o.detail ?? 3);
    const seed = new Float32Array(items.length).map(() => this.rand());
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
    const mat = this.material({ rough: 0.35, ...o }) as N;
    if (o.jitter) {
      const s = t.attribute('aSeed', 'float').mul(6.2832);
      const w = this.time.mul(9);
      mat.positionNode = t.positionLocal.add(
        t.vec3(t.sin(w.add(s)), t.sin(w.mul(1.13).add(s.mul(3))), t.sin(w.mul(0.91).add(s.mul(7)))).mul(num(o.jitter)),
      );
    }
    const mesh = copies(geo, mat, items, ({ p, r }) => ({ p, s: [r, r, r] }), (b) => b.c);
    mesh.castShadow = !LITE && (o.shadow ?? true);
    mesh.receiveShadow = true;
    return this.add(mesh);
  }

  /** Cylinders joining pairs of points. */
  rods(items: { a: Vec3; b: Vec3; r: number; c?: THREE.ColorRepresentation }[], o: SurfaceOpts = {}) {
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, LITE ? 8 : 14), this.material(o), items.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    items.forEach(({ a, b, r, c }, i) => {
      const va = new THREE.Vector3(...a);
      const d = new THREE.Vector3(...b).sub(va);
      const len = d.length();
      q.setFromUnitVectors(up, d.normalize());
      m.compose(va.addScaledVector(d, len / 2), q, new THREE.Vector3(r, len, r));
      mesh.setMatrixAt(i, m);
      if (c) mesh.setColorAt(i, col.set(c));
    });
    mesh.castShadow = !LITE;
    return this.add(mesh);
  }

  private glowInstances(geo: THREE.BufferGeometry, count: number, attrs: Record<string, [Float32Array, number]>, position: N, color: N) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = geo.index;
    g.setAttribute('position', geo.getAttribute('position'));
    g.setAttribute('normal', geo.getAttribute('normal'));
    for (const [k, [arr, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(arr, n));
    g.instanceCount = count;
    const mat = direct(new THREE.MeshBasicNodeMaterial()) as N;
    mat.positionNode = position;
    mat.colorNode = color;
    mat.maskNode = ign().lessThan(this.fade.mul(1.02));
    return this.add(new THREE.Mesh(g, mat));
  }

  /** Glowing packets running from `a` to `b`, `n` per route, at `speed` units/s. `place` can bend the path. */
  packets(routes: { a: Vec3; b: Vec3; n?: number }[], o: { size: number; speed: number; color: THREE.ColorRepresentation; gain?: number; place?: (p: N) => N }) {
    const from: number[] = [];
    const to: number[] = [];
    const ph: number[] = [];
    for (const { a, b, n = 3 } of routes) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const off = this.rand();
      for (let i = 0; i < n; i++) {
        from.push(...a);
        to.push(...b);
        ph.push((i + off) / n, o.speed / len);
      }
    }
    const p = t.attribute('aPhase', 'vec2');
    const k = t.fract(p.x.add(this.time.mul(p.y)));
    const at = t.mix(t.attribute('aFrom', 'vec3'), t.attribute('aTo', 'vec3'), k);
    const pos = t.positionGeometry.mul(this.dots.mul(num(o.size))).add(o.place ? o.place(at) : at);
    return this.glowInstances(
      new THREE.IcosahedronGeometry(0.5, LITE ? 0 : 1),
      ph.length / 2,
      { aFrom: [new Float32Array(from), 3], aTo: [new Float32Array(to), 3], aPhase: [new Float32Array(ph), 2] },
      pos,
      t.color(o.color, o.gain ?? 3),
    );
  }

  /**
   * Charge carriers drifting along +x through each box. `density` (0..1) hides
   * carriers; advance `phase` from the stage's update to move them.
   */
  carriers(volumes: Box[], per: number, o: { size: number; color: THREE.ColorRepresentation; reverse?: boolean }) {
    const density: N = t.uniform(0);
    const phase: N = t.uniform(0);
    const c: number[] = [];
    const s: number[] = [];
    const r: number[] = [];
    for (const [x, y, z, sx, sy, sz] of volumes)
      for (let i = 0; i < per; i++) {
        c.push(x, y + (this.rand() - 0.5) * sy, z + (this.rand() - 0.5) * sz);
        s.push(sx);
        r.push(this.rand(), this.rand(), 0.7 + this.rand() * 0.6);
      }
    const rnd = t.attribute('aRnd', 'vec3');
    const k = t.fract(rnd.x.add(phase.mul(rnd.z))).sub(0.5);
    const x = t.attribute('aSpan', 'float').mul(k).mul(num(o.reverse ? -1 : 1));
    const wobble = t.sin(k.mul(40).add(rnd.y.mul(30))).mul(num(o.size * 0.5));
    const alive = t.step(rnd.y, density);
    const pos = t.positionGeometry.mul(num(o.size)).mul(alive).add(t.attribute('aCentre', 'vec3')).add(t.vec3(x, wobble, wobble));
    this.glowInstances(
      new THREE.IcosahedronGeometry(0.5, LITE ? 0 : 2),
      s.length,
      { aCentre: [new Float32Array(c), 3], aSpan: [new Float32Array(s), 1], aRnd: [new Float32Array(r), 3] },
      pos,
      t.color(o.color, 2.6),
    );
    return { density, phase };
  }

  /**
   * Opaque lit spheres drawn as one quad each, for tens of thousands of atoms.
   * `at` is x, y, z, radius per atom; `tint` is r, g, b, random (0..255).
   * `shade` receives the colour, the atom's centre in stage units and its random.
   */
  /**
   * With `weights`, the whole part of each radius says which weight the atom follows: 1 is as normal, 0 is small and dark.
   */
  atoms(at: Float32Array, tint: Uint8Array, o: { jitter?: number; shade?: (c: N, centre: N, seed: N) => N; weights?: N; sorted?: boolean } = {}): THREE.Sprite {
    if (LITE && !o.sorted) [at, tint] = rush(nearestFirst(at, tint));
    const a = t.instancedBufferAttribute(new THREE.InstancedBufferAttribute(at, 4));
    const c = t.instancedBufferAttribute(new THREE.InstancedBufferAttribute(tint, 4, true));
    const mat = direct(new THREE.SpriteNodeMaterial({ transparent: false, depthWrite: true })) as N;
    const s = c.w.mul(6.2832);
    const w = this.time.mul(9);
    const shake = t.vec3(t.sin(w.add(s)), t.sin(w.mul(1.13).add(s.mul(3))), t.sin(w.mul(0.91).add(s.mul(7)))).mul(num(o.jitter ?? 0));
    mat.positionNode = a.xyz.add(shake);
    const weight = o.weights && t.vertexStage(o.weights.element(t.int(a.w)));
    mat.scaleNode = t.vec2(weight ? t.fract(a.w).mul(weight.mul(0.8).add(1.2)) : a.w.mul(2));
    const q = t.uv().sub(0.5).mul(2);
    const r2 = t.dot(q, q);
    const n = t.vec3(q, t.sqrt(t.max(t.oneMinus(r2), 0.0)));
    // The same key and rim lights as the scene, worked out by hand: far cheaper than the full material.
    const once = LITE ? t.vertexStage : (v: N) => v;
    const dir = (x: number, y: number, z: number) => once(t.normalize(t.cameraViewMatrix.mul(t.vec4(x, y, z, 0)).xyz));
    const key = t.saturate(t.dot(n, dir(-7, 13, 5)));
    const rim = t.saturate(t.dot(n, dir(9, 5, -8)));
    const up = t.dot(n, dir(0, 1, 0)).mul(0.5).add(0.5);
    const base = t.mix(c.xyz.mul(c.xyz), c.xyz.mul(c.xyz).mul(c.xyz), 0.2); // sRGB to linear, near enough
    const lit = base.mul(key.mul(0.95).add(up.mul(0.32)).add(0.14)).add(t.color('#9fb8ff').mul(rim.mul(rim)).mul(base.add(0.05)).mul(0.5)).add(key.pow(28).mul(0.22));
    const shown = o.shade ? o.shade(lit, a.xyz, c.w) : lit;
    mat.colorNode = weight ? shown.mul(weight.mul(0.72).add(0.28)) : shown;
    mat.maskNode = r2.lessThan(1).and(ign().lessThan(this.fade.mul(1.02)));
    const sprite = new THREE.Sprite(mat) as N;
    sprite.count = at.length / 4;
    return this.add(sprite as THREE.Sprite);
  }

  /** Soft additive points: probability clouds. */
  cloud(points: { p: Vec3; c: THREE.Color; r: number }[], alpha: number, thin: number) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const pos = new Float32Array(points.length * 3);
    const col = new Float32Array(points.length * 4);
    points.forEach(({ p, c, r }, i) => {
      pos.set(p, i * 3);
      col.set([c.r, c.g, c.b, r], i * 4);
    });
    const mat = direct(new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })) as N;
    const pAttr = t.instancedBufferAttribute(new THREE.InstancedBufferAttribute(pos, 3));
    const cAttr = t.instancedBufferAttribute(new THREE.InstancedBufferAttribute(col, 4));
    mat.positionNode = pAttr;
    mat.scaleNode = cAttr.w;
    mat.colorNode = cAttr.xyz;
    const d = t.length(t.uv().sub(0.5)).mul(2);
    const size = t.length(t.modelWorldMatrix.element(t.int(0)).xyz).mul(cAttr.w);
    const sparse = t.pow(t.min(num(thin).div(size), 1), 1.5);
    mat.opacityNode = t.pow(t.saturate(t.oneMinus(d)), 2).mul(num(alpha)).mul(this.fade).mul(sparse);
    const s = new THREE.Sprite(mat) as N;
    s.count = points.length;
    geo.dispose();
    return this.add(s as THREE.Sprite);
  }

  /** A true-length dimension line: a glowing bar with end caps. */
  dimension(a: Vec3, b: Vec3, r: number, color: THREE.ColorRepresentation = '#ffd24a') {
    const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const side = (Math.abs(d.y) > Math.abs(d.x) ? [1, 0, 0] : [0, 1, 0]) as Vec3;
    const cap = (p: Vec3) => ({
      a: [p[0] - side[0] * r * 7, p[1] - side[1] * r * 7, p[2]] as Vec3,
      b: [p[0] + side[0] * r * 7, p[1] + side[1] * r * 7, p[2]] as Vec3,
      r,
    });
    // Without the glow around it, a bar this bright would turn white.
    this.rods([{ a, b, r }, cap(a), cap(b)], { color, glow: t.color(color, LITE ? 0.55 : 1.6) });
  }
}

export { t as tsl };
