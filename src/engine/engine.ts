import * as THREE from 'three/webgpu';
import { pass, uniform, mix as tmix, screenUV, fog as tfog, positionView, smoothstep as tsmooth } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { nextFrame, rush, spread, steps } from './build';
import { LITE } from './device';
import { direct, globals, graded, Kit } from './kit';
import { pickPart } from './pick';
import type { Part, StageDef, StageRuntime, Vec3 } from './types';
import { add, ancestry, carried, clamp, currentIndex, dragged, focusAt, leaned, mix, pathThrough, progressAt, shift, visibility, type PlacedStage, type Registry } from './zoom';

/** World units across the framed width. Everything on screen is always about this big. */
const VIEW = 10;
const FOV = 30;
const MAX_RATE = 1.5; // decades per second while flying
/** Enough for a sharp 1440p image. Beyond this, extra pixels cost more than they show. */
const MAX_PIXELS = 2560 * 1440;
/** Scenes kept in memory. One route needs about a dozen. */
const MAX_BUILT = LITE ? 12 : 40;
/** Milliseconds of each frame that go into building the next scene. */
const WORK = LITE ? 4 : 5;
/** Seconds without a touch before a phone prepares scenes further along. */
const REST = 1.2;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Built {
  kit: Kit;
  runtime: StageRuntime;
  /** What is left to build. */
  work: Generator<void, void>;
  /** Shaders are compiled, so showing it will not stall a frame. */
  ready: boolean;
  /** 0..1 since it became ready, so a late arrival dissolves in. */
  shown: number;
}

export interface GpuInfo {
  name: string;
  software: boolean;
  integrated: boolean;
}

const modelOf = (def: StageDef) => def.model ?? def.id;

const extents = new WeakMap<StageDef, { min: Vec3; max: Vec3 }>();
/** The space a stage's parts take up, in its own units. */
function extent(def: StageDef) {
  let e = extents.get(def);
  if (!e) {
    e = { min: [0, 0, 0], max: [0, 0, 0] };
    for (const p of def.parts)
      for (const box of p.boxes)
        for (let k = 0; k < 3; k++) {
          e.min[k] = Math.min(e.min[k], box[k] - box[k + 3] / 2);
          e.max[k] = Math.max(e.max[k], box[k] + box[k + 3] / 2);
        }
    extents.set(def, e);
  }
  return e;
}

export interface LabelSpot {
  part: Part;
  x: number;
  y: number;
  /** One of many: shown only where nothing else is in the way. */
  extra: boolean;
}

export class Engine {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGPURenderer;
  path: PlacedStage[];
  selected: Part | null = null;
  hovered: Part | null = null;
  /** True while a finger held on the picture reads out names. */
  reading = false;
  /** True while fingers move the picture, which then has to keep up with them. */
  held = false;
  compare = true;
  fps = 0;
  touring = false;
  onChange: () => void = () => {};
  onFrame: () => void = () => {};

  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  private pipeline?: THREE.RenderPipeline;
  private built = new Map<string, Built>();
  private top = uniform(new THREE.Color());
  private bottom = uniform(new THREE.Color());
  private outline = new THREE.Group();
  private outlineMat = direct(new THREE.LineBasicNodeMaterial());
  private outlinedKey = '';

  private z: number;
  private target: number;
  private pending: string | null = null;
  private orbit = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0 };
  /** Leftover from switching route mid-zoom, in view widths and radians. Decays to zero. */
  private slip = { focus: [0, 0, 0] as Vec3, yaw: 0, pitch: 0 };
  /** Offset from changing target mid-zoom, in metres, and the view width it was worked out for. */
  private lean: Vec3 = [0, 0, 0];
  private leanAt = 0;
  /** How far the view was moved sideways, in metres, and how far it is going. */
  private pan: Vec3 = [0, 0, 0];
  private tpan: Vec3 = [0, 0, 0];
  private look = { yaw: 0, pitch: 0 };
  /** True while an ordinary drag moves the view instead of turning it. */
  moving = false;
  private scenePass?: ReturnType<typeof pass>;
  private warming = false;
  private last = 0;
  private time = 0;
  private tourHold = 0;
  private currentId = '';
  private slow = 0;
  private quality = 1;
  private touched = 0;
  private inset = { left: 0, right: 0, bottom: 0, cover: 0 };

  constructor(readonly reg: Registry, readonly homeId: string, forceWebGL: boolean, private offscreen = false) {
    this.renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL, powerPreference: 'high-performance' });
    this.canvas = this.renderer.domElement;
    this.path = pathThrough(reg, homeId);
    this.z = this.target = Math.log10(this.path.find((s) => s.def.id === homeId)!.width);
  }

  async init(onProgress: (k: number) => void) {
    const r = this.renderer;
    await r.init();
    if (LITE) {
      // Materials do both themselves. With these off, the picture goes straight to the screen in one pass.
      r.toneMapping = THREE.NoToneMapping;
      r.outputColorSpace = THREE.LinearSRGBColorSpace;
    } else {
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.05;
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFShadowMap;
    }

    const backdrop = tmix(this.bottom, this.top, screenUV.y.oneMinus()) as any;
    (this.scene as any).backgroundNode = LITE ? graded(backdrop) : backdrop;
    const depth = positionView.z.negate() as any;
    (this.scene as any).fogNode = tfog(backdrop, tsmooth(globals.camDist.mul(1.5), globals.camDist.mul(4.2), depth) as any);

    if (!LITE) this.light();

    this.outlineMat.color.set('#ffd24a').multiplyScalar(1.8);
    this.outlineMat.depthTest = false;
    this.outlineMat.transparent = true;
    this.outlineMat.fog = false;
    // Test mode: never touch the canvas texture, which crashes software WebGPU in headless Chromium.
    if (this.offscreen) r.setRenderTarget(new THREE.RenderTarget(innerWidth, innerHeight));

    this.resize();
    addEventListener('resize', () => this.resize());

    // Only the opening view has to be ready. The rest compiles in the background.
    onProgress(0.3);
    const first = this.build(this.path[currentIndex(this.path, this.width)].def);
    rush(first.work);
    if (this.offscreen) first.ready = true;
    else await this.compile(first, false);
    onProgress(1);
    this.last = performance.now();
    if (!this.offscreen) r.setAnimationLoop((now: number) => this.frame(now));
  }

  /** Lamps, reflections, shadows and glow, for computers. */
  private light() {
    const r = this.renderer;
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;

    const key = new THREE.DirectionalLight('#fff2dc', 2.1);
    key.position.set(-7, 13, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -9;
    sc.right = sc.top = 9;
    sc.near = 1;
    sc.far = 40;
    key.shadow.normalBias = 0.03;
    const rim = new THREE.DirectionalLight('#9fb8ff', 1.1);
    rim.position.set(9, 5, -8);
    this.scene.add(key, rim);

    this.scenePass = pass(this.scene, this.camera);
    const color = this.scenePass.getTextureNode() as any;
    this.pipeline = new THREE.RenderPipeline(r, color.add(bloom(color, 0.42, 0.55, 1.0)));
  }

  /** What is actually drawing. Browsers may ignore the request for the fast GPU. */
  get gpu(): GpuInfo {
    // Asked once: the page has to stop and wait for the answer.
    return (this.gpuInfo ??= this.askGpu());
  }
  private gpuInfo?: GpuInfo;
  private askGpu(): GpuInfo {
    const backend = this.renderer.backend as any;
    let name = '';
    let raw = '';
    if (backend.isWebGPUBackend) {
      const i = backend.device?.adapterInfo;
      name = i ? i.description || [i.vendor, i.architecture].filter(Boolean).join(' ') : '';
    } else {
      const gl = backend.gl as WebGL2RenderingContext;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      raw = name;
      name = /^ANGLE \([^,]+, ([^,(]+)/.exec(name)?.[1].trim() ?? name;
    }
    return {
      name: name || 'Unknown graphics',
      software: /swiftshader|llvmpipe|software|basic render|lavapipe|subzero/i.test(name + raw),
      integrated: /intel(?!.*arc)|radeon\(tm\) graphics|uhd|iris/i.test(name),
    };
  }
  /** True once everything visible at this zoom has compiled. */
  get ready(): boolean {
    return this.path.every((s, i) => visibility(this.path, i, this.width) < 0.001 || !!this.built.get(modelOf(s.def))?.ready);
  }

  /** Nothing is moving, compiling or still dissolving in. */
  get settled(): boolean {
    return !this.flying && this.ready && this.path.every((s, i) => visibility(this.path, i, this.width) < 0.001 || this.built.get(modelOf(s.def))!.shown >= 1);
  }

  get backend(): 'WebGPU' | 'WebGL 2' {
    return (this.renderer.backend as any).isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
  }
  /** Renders one frame and returns its RGBA pixels. Offscreen mode has no render loop. */
  async capture(): Promise<{ width: number; height: number; data: Uint8Array }> {
    this.frame(performance.now());
    const rt = this.renderer.getRenderTarget() as THREE.RenderTarget;
    const { width, height } = rt;
    return { width, height, data: (await this.renderer.readRenderTargetPixelsAsync(rt, 0, 0, width, height)) as Uint8Array };
  }
  /** Moves the current stage's animation on without drawing, for screenshots. */
  advance(dt: number) {
    this.time += dt;
    this.built.get(modelOf(this.current.def))?.runtime.update?.(dt, this.time);
  }
  get width(): number {
    return 10 ** this.z;
  }
  get current(): PlacedStage {
    return this.path[currentIndex(this.path, this.width)];
  }
  get controls() {
    return this.built.get(modelOf(this.current.def))?.runtime.controls ?? [];
  }
  get caption() {
    return this.built.get(modelOf(this.current.def))?.runtime.caption?.() ?? null;
  }
  get flying(): boolean {
    return this.pending !== null || Math.abs(this.target - this.z) > 0.03;
  }

  // ---- navigation -------------------------------------------------------

  flyTo(id: string) {
    this.select(null);
    this.recentre();
    this.orbit.tyaw = this.orbit.tpitch = 0;
    const here = this.path.findIndex((s) => s.def.id === id);
    if (here >= 0) {
      this.pending = null;
      this.target = Math.log10(this.path[here].width);
    } else {
      // Rise to the shared ancestor first; the branch swap is invisible there.
      const mine = new Set(this.path.map((s) => s.def.id));
      const shared = ancestry(this.reg, id).filter((s) => mine.has(s.id)).pop()!;
      const w = this.path.find((s) => s.def.id === shared.id)!.width;
      this.pending = id;
      this.target = Math.log10(w);
      this.arrivePending();
    }
    if (REDUCED) this.settle();
  }

  /**
   * Points the zoom at a stage without moving: scrolling in now goes there.
   * Works mid-zoom: the difference in focus is kept, and runs out as the zoom goes on.
   */
  aim(id: string) {
    if (this.pending || this.path.some((s) => s.def.id === id)) return;
    const w = this.width;
    const pose = () => {
      const { i, t } = progressAt(this.path, w);
      const a = this.path[i].def;
      const b = this.path[Math.min(i + 1, this.path.length - 1)].def;
      return { focus: focusAt(this.path, w), yaw: mix(a.yaw, b.yaw, t), pitch: mix(a.pitch, b.pitch, t) };
    };
    const old = pose();
    const from = this.path;
    this.path = pathThrough(this.reg, id);
    const now = pose();
    const moved = shift(from, this.path);
    this.lean = this.lean.map((v, k) => v + old.focus[k] + moved[k] - now.focus[k]) as Vec3;
    this.slip.yaw += old.yaw - now.yaw;
    this.slip.pitch += old.pitch - now.pitch;
    this.target = this.clampZ(this.target);
  }
  /** The stage that scrolling in would reach next. */
  get next(): StageDef | undefined {
    return this.path[currentIndex(this.path, this.width) + 1]?.def;
  }

  /** Instant move, used by deep links and the screenshot script. */
  jump(id: string) {
    this.pending = null;
    this.pan = [0, 0, 0];
    this.tpan = [0, 0, 0];
    this.lean = [0, 0, 0];
    this.path = pathThrough(this.reg, id);
    this.z = this.target = Math.log10(this.path.find((s) => s.def.id === id)!.width);
    this.select(null);
  }

  /** Scroll or drag input: `decades` is negative to go deeper. `under` says what to go to, or nothing to keep going. */
  nudge(decades: number, under?: () => Part | null | undefined) {
    this.stopTour();
    if (this.pending) return;
    // Zoom goes where the pointer is, unless something has been picked.
    if (under && decades < 0 && !this.selected?.enter) {
      const door = under()?.enter;
      if (door) this.aim(door);
    }
    this.target = this.clampZ(this.target + decades);
  }
  scrubTo(widthMetres: number) {
    this.stopTour();
    this.pending = null;
    this.target = this.clampZ(Math.log10(widthMetres));
  }
  step(dir: 1 | -1) {
    this.stopTour();
    const i = this.path.findIndex((s) => Math.abs(Math.log10(s.width) - this.target) < 0.02);
    const from = i >= 0 ? i : currentIndex(this.path, 10 ** this.target);
    const next = this.path[clamp(from + dir, 0, this.path.length - 1)];
    this.flyTo(next.def.id);
  }
  rotate(dx: number, dy: number) {
    this.stopTour();
    this.orbit.tyaw -= dx * 0.006;
    this.orbit.tpitch = clamp(this.orbit.tpitch + dy * 0.005, -1.3, 1.3);
  }
  /** Slides the view without turning it. `dx` and `dy` are pixels, and the picture follows them. */
  move(dx: number, dy: number) {
    this.stopTour();
    if (this.pending) return;
    const to = add(this.tpan, dragged(dx, dy, this.look.yaw, this.look.pitch), 1 / this.pixelsFor(1));
    // No further than the things on show.
    const { def, origin } = this.current;
    const { min, max } = extent(def);
    const at = add(focusAt(this.path, this.width), this.lean);
    this.tpan = to.map((v, k) => clamp(v, Math.min(0, origin[k] + min[k] * def.unit - at[k]), Math.max(0, origin[k] + max[k] * def.unit - at[k]))) as Vec3;
  }
  /** True when the view has been moved well away from where the route would put it. */
  get panned(): boolean {
    return Math.hypot(...this.tpan) > this.width * 0.08;
  }
  /** Glides back to the middle. */
  recentre() {
    this.slip.focus = add(this.slip.focus, add(this.pan, this.lean), 1 / this.width);
    this.lean = [0, 0, 0];
    this.pan = [0, 0, 0];
    this.tpan = [0, 0, 0];
  }
  setMoving(on: boolean) {
    this.moving = on;
  }
  /** Goes down the route that is aimed at, from the table its chip lies on. Chips off the bench are not on the way to it. */
  startTour() {
    const from = ancestry(this.reg, this.homeId).reverse().find((s) => this.path.some((p) => p.def.id === s.id))!;
    // On the way to a chip already: carry on from there.
    if (!this.pending) this.flyTo(from.id);
    this.touring = true;
    this.tourHold = 2.5;
    this.onChange();
  }
  stopTour() {
    if (!this.touring) return;
    this.touring = false;
    this.onChange();
  }

  // ---- parts ------------------------------------------------------------

  /** A part's boxes where they are now. */
  private boxesOf(p: Part): Part['boxes'] {
    const d = this.built.get(modelOf(this.current.def))?.runtime.moves?.(p);
    return d ? p.boxes.map(([x, y, z, ...s]) => [x + d[0], y + d[1], z + d[2], ...s]) : p.boxes;
  }
  visibleParts(): Part[] {
    const hides = this.built.get(modelOf(this.current.def))?.runtime.hides;
    return this.current.def.parts.filter((p) => (this.compare || !p.companion) && !hides?.(p));
  }
  select(p: Part | null) {
    if (p === this.selected) return;
    this.selected = p;
    if (p?.enter) this.aim(p.enter);
    this.onChange();
  }
  setCompare(on: boolean) {
    this.compare = on;
    if (this.selected?.companion && !on) this.selected = null;
    this.onChange();
  }

  /** A line from the camera through a point on the page, in a stage's own units. */
  private rayInto(root: THREE.Object3D, clientX: number, clientY: number): { o: THREE.Vector3; d: THREE.Vector3 } {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    return { o: ray.ray.origin.clone().sub(root.position).divideScalar(root.scale.x), d: ray.ray.direction };
  }

  /** The part at a point on the page. Anything within `reach` pixels counts, for things smaller than a pointer or a finger. */
  partAt(clientX: number, clientY: number, reach = 10): Part | null {
    const root = this.built.get(modelOf(this.current.def))?.kit.root;
    if (!root?.visible) return null;
    const { o, d } = this.rayInto(root, clientX, clientY);
    const { unit } = this.current.def;
    const { moves } = this.built.get(modelOf(this.current.def))!.runtime;
    return pickPart(this.visibleParts(), o.toArray() as Vec3, d.toArray() as Vec3, this.current.def.size * 0.004, (reach * 2) / this.pixelsFor(unit), moves ? (p) => this.boxesOf(p) : undefined);
  }

  /** The table of chips in view, also for a while after a chip on it has begun to open. */
  get table(): PlacedStage | null {
    const at = this.path.indexOf(this.current);
    const i = this.current.def.finder ? at : at - 1;
    return this.path[i]?.def.finder && (i === at || visibility(this.path, i, this.width) > 0.5) ? this.path[i] : null;
  }

  /** On a table of chips, the one nearest to a point on the page. The big table counts too while the bench lies on it. */
  chipNear(clientX: number, clientY: number): Part | null {
    let best: Part | null = null;
    let least = Infinity;
    const last = this.table ? this.path.indexOf(this.table) : -1;
    for (let i = last; i >= 0 && this.path[i].def.finder; i--) {
      const { def } = this.path[i];
      const root = this.built.get(modelOf(def))?.kit.root;
      if (!root?.visible) continue;
      const { o, d } = this.rayInto(root, clientX, clientY);
      if (d.y > -1e-3) return null;
      const [x, z] = [o.x - (d.x * o.y) / d.y, o.z - (d.z * o.y) / d.y];
      for (const p of def.parts) {
        // The bench is a door on the big table, but not for someone who is already at it.
        if (!p.enter || (i < last && p.enter === this.path[i + 1].def.id)) continue;
        for (const [px, , pz, w, , l] of p.boxes) {
          const far = Math.hypot(Math.max(0, Math.abs(x - px) - w / 2), Math.max(0, Math.abs(z - pz) - l / 2)) * def.unit;
          if (far < least) [best, least] = [p, far];
        }
      }
    }
    return best;
  }

  /** The nearest part that can be entered, if one is close to this point. */
  doorNear(x: number, y: number): Part | null {
    let best: Part | null = null;
    let least = Math.min(this.view.w, this.view.h) * 0.35;
    for (const part of this.visibleParts()) {
      const at = part.enter && this.spotOf(part);
      const d = at ? Math.hypot(at.x - x, at.y - y) : Infinity;
      if (d < least) [best, least] = [part, d];
    }
    return best;
  }

  labelSpots(): LabelSpot[] {
    const cur = this.current;
    const r = this.width / cur.width;
    const root = this.built.get(modelOf(cur.def))?.kit.root;
    // A table of chips stays in view long after the zoom has begun.
    const crowd = r < 0.62 && cur.def.parts.some((p) => p.brief);
    if (!root?.visible || r > 1.9 || r < (crowd ? 0.12 : 0.42)) return [];
    const { w, h } = this.view;
    const v = new THREE.Vector3();
    return this.visibleParts()
      .filter((p) => p.label !== false || (crowd && p.brief))
      .map((part) => {
        const [x, y, z, , sy] = this.boxesOf(part)[0];
        v.set(x, y + sy / 2, z).multiplyScalar(root.scale.x).add(root.position).project(this.camera);
        return { part, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, extra: part.label === false };
      });
  }
  /** Where a part's name belongs, whether or not it has a label of its own. */
  spotOf(part: Part): { x: number; y: number } | null {
    const root = this.built.get(modelOf(this.current.def))?.kit.root;
    if (!root?.visible) return null;
    const [x, y, z, , sy] = this.boxesOf(part)[0];
    const v = new THREE.Vector3(x, y + sy / 2, z).multiplyScalar(root.scale.x).add(root.position).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.view.w, y: ((1 - v.y) / 2) * this.view.h };
  }
  /** Space at the edges of the window that the interface covers. */
  get margins() {
    return this.inset;
  }

  captionSpots(): { text: string; x: number; y: number }[] {
    const cur = this.current;
    const root = this.built.get(modelOf(cur.def))?.kit.root;
    const r = this.width / cur.width;
    if (!cur.def.captions || !root?.visible || r < 0.42) return [];
    const { w, h } = this.view;
    const v = new THREE.Vector3();
    return cur.def.captions.map(({ text, at }) => {
      v.set(...at).multiplyScalar(root.scale.x).add(root.position).project(this.camera);
      return { text, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    });
  }

  /** Screen pixels covered by `metres` at the focus point. */
  pixelsFor(metres: number): number {
    const { h } = this.view;
    const perWorld = h / 2 / Math.tan((FOV * Math.PI) / 360) / globals.camDist.value;
    return (metres / this.width) * VIEW * perWorld;
  }

  /** `cover` is the height at the bottom that is hidden completely, so nothing has to be drawn there. */
  setInset(left: number, right: number, bottom: number, cover = 0) {
    this.inset = { left, right, bottom, cover };
    this.resize();
  }

  // ---- frame ------------------------------------------------------------

  private clampZ(z: number) {
    const leaf = this.path[this.path.length - 1];
    return clamp(z, Math.log10(leaf.width * 0.55), Math.log10(this.path[0].width * 1.25));
  }
  private settle() {
    this.z = this.target;
    if (this.pending) {
      this.arrivePending();
      this.z = this.target;
    }
  }
  private arrivePending() {
    if (!this.pending || Math.abs(this.z - this.target) > 0.004) return;
    this.path = pathThrough(this.reg, this.pending);
    this.target = Math.log10(this.path.find((s) => s.def.id === this.pending)!.width);
    this.pending = null;
    this.onChange();
  }

  /** Starts a scene. The caller has to do its `work`, all at once or spread over frames. */
  private build(def: StageDef): Built {
    const key = modelOf(def);
    let b = this.built.get(key);
    if (!b) {
      const kit = new Kit();
      const made: Built = { kit, runtime: {}, work: undefined!, ready: this.offscreen, shown: this.offscreen ? 1 : 0 };
      made.work = (function* () {
        try {
          made.runtime = yield* steps(def, kit);
        } catch (e) {
          // Keep what was drawn. Trying again every frame would stop the rest of the route from loading.
          console.error(`Stage ${def.id} failed to build`, e);
        }
      })();
      kit.root.visible = false;
      this.scene.add(kit.root);
      b = made;
      this.built.set(key, b);
      this.evict();
    }
    return b;
  }

  /** Lets go of the scenes built longest ago, so browsing many chips does not fill the GPU's memory. */
  private evict() {
    const keep = new Set(this.path.map((s) => modelOf(s.def)));
    for (const [key, b] of this.built) {
      if (this.built.size <= MAX_BUILT) return;
      if (keep.has(key) || !b.ready || b.kit.root.visible) continue;
      this.built.delete(key);
      if (this.outline.parent === b.kit.root) {
        this.outline.removeFromParent();
        this.outlinedKey = '';
      }
      b.kit.dispose();
    }
  }

  /** Compiles off the main thread, then draws every object once where nobody can see it. */
  private async compile(b: Built, rehearse = true) {
    const others = this.scene.children.filter((c) => c.visible && (c as THREE.Group).isGroup && c !== b.kit.root);
    others.forEach((c) => (c.visible = false));
    // What a switch can bring in later is prepared too. The list is gathered before the first await.
    const hidden: THREE.Object3D[] = [];
    const things: THREE.Object3D[] = [];
    b.kit.root.traverse((o) => {
      if (!o.visible && o !== b.kit.root) hidden.push(o);
      if ((o as THREE.Mesh).material) things.push(o);
    });
    hidden.forEach((o) => (o.visible = true));
    b.kit.root.visible = true;
    const done = this.scenePass ? (this.scenePass as any).compileAsync(this.renderer) : this.renderer.compileAsync(this.scene, this.camera);
    b.kit.root.visible = false;
    hidden.forEach((o) => (o.visible = false));
    others.forEach((c) => (c.visible = true));
    await done;
    // Graphics drivers leave part of the work for the first time something is drawn, and shadows are not compiled
    // above at all. A whole scene of that is a freeze. One object in each frame is not.
    if (rehearse)
      for (const o of things) {
        this.rehearsal = { b, o };
        await nextFrame();
      }
    this.rehearsal = undefined;
    b.ready = true;
  }
  private rehearsal?: { b: Built; o: THREE.Object3D };

  /** Shows one object of a coming scene, faded out completely and very small. Returns how to put things back. */
  private rehearse(): () => void {
    if (!this.rehearsal) return () => {};
    const { b, o } = this.rehearsal;
    const { root, fade } = b.kit;
    const was: [THREE.Object3D, boolean][] = [];
    root.traverse((c) => {
      was.push([c, c.visible]);
      if ((c as THREE.Mesh).material) c.visible = c === o;
      else c.visible = true;
    });
    fade.value = 0;
    root.scale.setScalar(1e-6);
    root.position.set(0, 0, 0);
    return () => was.forEach(([c, v]) => (c.visible = v));
  }

  /** Prepares one stage of the current route at a time: where we are, then deeper, then above. */
  private async warm() {
    if (this.warming || this.offscreen) return;
    const here = currentIndex(this.path, this.width);
    const order = [...this.path.slice(here), ...this.path.slice(0, here).reverse()];
    const todo = (s: PlacedStage) => !this.built.get(modelOf(s.def))?.ready;
    let next = order.find(todo);
    if (LITE) {
      // Preparing a scene takes time from the same thread that follows the fingers. So a phone does what is in
      // view and the one below it, then a few more when nobody is touching it.
      const idle = !this.held && !this.flying && this.last - this.touched > REST * 1000;
      next = this.path.find((s, i) => todo(s) && visibility(this.path, i, this.width) > 0.001) ?? [this.path[here + 1], ...(idle ? [this.path[here + 2], this.path[here - 1], this.path[here + 3]] : [])].find((s) => s && todo(s));
    }
    if (!next) return;
    this.warming = true;
    try {
      const b = this.build(next.def);
      await spread(b.work, WORK);
      await nextFrame();
      await this.compile(b);
    } finally {
      this.warming = false;
    }
    // Controls belong to the built stage, so the panel could not show them until now.
    if (modelOf(this.current.def) === modelOf(next.def)) this.onChange();
  }

  /** Size of the picture. Kept, because asking the page makes it lay itself out again. */
  view = { w: 1, h: 1 };
  private resize() {
    const w = innerWidth;
    const h = Math.round(innerHeight - this.inset.cover);
    this.view = { w, h };
    const { left, right, bottom } = this.inset;
    const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(MAX_PIXELS / (w * h)));
    this.renderer.setPixelRatio(this.offscreen ? 1 : dpr * this.quality);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // Fit the framed width into the area the interface leaves free.
    const freeW = Math.max(120, w - left - right);
    const freeH = Math.max(120, h - bottom);
    const half = Math.tan((FOV * Math.PI) / 360);
    const forWidth = (VIEW / 2 / half) * (h / freeW);
    const forHeight = ((VIEW * 0.66) / 2 / half) * (h / freeH);
    globals.camDist.value = Math.max(forWidth, forHeight);
    this.camera.setViewOffset(w, h, (right - left) / 2, bottom / 2, w, h);
    this.camera.updateProjectionMatrix();
  }

  private frame(now: number) {
    // The first frame can carry a time from just before the engine started.
    const raw = Math.max(0, now - this.last) / 1000;
    const dt = Math.min(raw, 0.05);
    this.last = now;
    this.time += dt * (REDUCED ? 0.2 : 1);
    globals.time.value = this.time;
    this.adaptResolution(raw);

    // Proportional approach with a speed limit: long flights cruise, then settle.
    // On a slow computer it keeps real time by moving further each frame. One late frame is not enough for that.
    const grip = this.held ? 4 : 1;
    if (this.held) this.touched = this.last;
    const before = this.width;
    const pace = Math.min(raw, Math.max(0.05, Math.min(0.35, 1.3 / (this.fps || 60))));
    this.z += clamp((this.target - this.z) * (1 - Math.exp(-5 * grip * pace)), -MAX_RATE * pace * grip, MAX_RATE * pace * grip);
    if (Math.abs(this.target - this.z) < 0.002) this.z = this.target;
    this.arrivePending();
    this.tour(dt);

    const w = this.width;
    const slip = this.slip;
    const settle = Math.exp(-5 * dt);
    const kept = carried(this.path, before, w);
    const follow = 1 - Math.exp(-22 * pace);
    this.tpan = this.tpan.map((v) => v * kept) as Vec3;
    this.pan = this.pan.map((v, k) => v * kept + (this.tpan[k] - v * kept) * follow) as Vec3;
    slip.focus = slip.focus.map((v) => v * settle) as Vec3;
    slip.yaw *= settle;
    slip.pitch *= settle;
    const lean = leaned(this.path, this.leanAt || w, w);
    this.lean = this.lean.map((v) => v * lean) as Vec3;
    this.leanAt = w;
    const focus = add(add(focusAt(this.path, w), slip.focus, w), add(this.pan, this.lean));
    const { i, t } = progressAt(this.path, w);
    const a = this.path[i].def;
    const b = this.path[Math.min(i + 1, this.path.length - 1)].def;

    const ease = 1 - Math.exp(-9 * grip * pace);
    const o = this.orbit;
    o.yaw += (o.tyaw - o.yaw) * ease;
    o.pitch += (o.tpitch - o.pitch) * ease;
    const drift = this.touring ? Math.sin(this.time * 0.25) * 0.18 : 0;
    const yaw = mix(a.yaw, b.yaw, t) + o.yaw + slip.yaw + drift;
    const pitch = clamp(mix(a.pitch, b.pitch, t) + o.pitch + slip.pitch, 0.06, 1.5);
    this.look = { yaw, pitch };
    const dist = globals.camDist.value as number;
    this.camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
    this.camera.lookAt(0, 0, 0);

    this.top.value.set(a.backdrop[0]).lerp(new THREE.Color(b.backdrop[0]), t);
    this.bottom.value.set(a.backdrop[1]).lerp(new THREE.Color(b.backdrop[1]), t);

    const live = new Set<Built>();
    this.path.forEach((s, k) => {
      const v = visibility(this.path, k, w);
      const b = this.offscreen && v > 0.001 ? this.build(s.def) : this.built.get(modelOf(s.def));
      if (!b?.ready || v <= 0.001) return;
      if (this.offscreen) rush(b.work);
      live.add(b);
      b.shown = Math.min(1, b.shown + dt * 2.5);
      const { kit, runtime } = b;
      const k2 = VIEW / w;
      kit.root.visible = true;
      kit.fade.value = Math.min(v, b.shown);
      kit.root.scale.setScalar(s.def.unit * k2);
      kit.dots.value = Math.min(1, (1.5 * w) / (s.def.size * s.def.unit));
      kit.root.position.set((s.origin[0] - focus[0]) * k2, (s.origin[1] - focus[1]) * k2, (s.origin[2] - focus[2]) * k2);
      kit.companions.visible = this.compare;
      runtime.update?.(dt * (REDUCED ? 0.2 : 1), this.time);
    });
    for (const b of this.built.values()) if (!live.has(b)) b.kit.root.visible = false;
    void this.warm();

    const cur = this.current;
    if (cur.def.id !== this.currentId) {
      this.currentId = cur.def.id;
      this.selected = this.hovered = null;
      this.onChange();
    }
    this.drawOutline();
    const restore = this.rehearse();
    if (this.pipeline) this.pipeline.render();
    else this.renderer.render(this.scene, this.camera);
    restore();
    this.onFrame();
  }

  private tour(dt: number) {
    if (!this.touring || this.flying) return;
    this.tourHold -= dt;
    if (this.tourHold > 0) return;
    const i = currentIndex(this.path, this.width);
    if (i === this.path.length - 1) return this.stopTour();
    this.target = Math.log10(this.path[i + 1].width);
    this.tourHold = 5;
  }

  private drawOutline() {
    const parts = [this.selected, this.hovered].filter((p): p is Part => !!p);
    const key = this.currentId + parts.map((p) => p.id + this.boxesOf(p)[0].slice(0, 3).map((v) => v.toPrecision(4))).join();
    if (key !== this.outlinedKey) {
      this.outlinedKey = key;
      this.outline.removeFromParent();
      this.outline.children.forEach((c) => (c as THREE.LineSegments).geometry.dispose());
      this.outline.clear();
      const points: number[] = [];
      const g = this.current.def.size * 0.002;
      for (const p of parts)
        for (const [x, y, z, sx, sy, sz] of this.boxesOf(p)) {
          const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(sx + g, sy + g, sz + g)).translate(x, y, z);
          points.push(...(e.getAttribute('position').array as Float32Array));
          e.dispose();
        }
      if (points.length) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        const l = new THREE.LineSegments(geo, this.outlineMat);
        l.frustumCulled = false;
        l.renderOrder = 10;
        this.outline.add(l);
      }
      this.built.get(modelOf(this.current.def))?.kit.root.add(this.outline);
    }
  }

  /** Drops resolution when frames stay slow. Only ever goes down, so it cannot oscillate. */
  private adaptResolution(dt: number) {
    if (document.hidden || dt > (LITE ? 2 : 0.5) || dt <= 0) return;
    // Averaging times, not rates: two frames with nearly the same timestamp would count as billions per second.
    this.fps = 1 / (this.fps ? 0.95 / this.fps + 0.05 * dt : dt);
    // Background compiling causes hiccups that say nothing about drawing speed.
    if (this.warming) return;
    this.slow = this.slow * 0.96 + (dt > 0.03 ? 0.04 : 0);
    // Phones start sharp and settle at one step down per second or so if they cannot hold it.
    if (this.slow > (LITE ? 0.55 : 0.8) && this.quality > 0.5) {
      this.quality *= 0.75;
      this.slow = 0;
      this.resize();
    }
  }
}
