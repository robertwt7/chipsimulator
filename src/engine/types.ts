import type { Kit } from './kit';

export type Vec3 = [number, number, number];
/** Axis-aligned box in stage units: centre, then full size. */
export type Box = [cx: number, cy: number, cz: number, sx: number, sy: number, sz: number];
export type Fact = [label: string, value: string];

/** Something the visitor can point at. Hit-testing uses `boxes`, never meshes. */
export interface Part {
  id: string;
  name: string;
  note: string;
  facts?: Fact[];
  boxes: Box[];
  /** Stage to fly to when this part is opened. Must be a child of the owning stage. */
  enter?: string;
  /** Shorter name for the floating label. */
  tag?: string;
  /** Set false to keep the part clickable without a floating label. */
  label?: boolean;
  /** A few words under the name while someone points at it, such as the year. A part with these also gets a label once a visitor has zoomed in far enough for one to fit. */
  brief?: string;
  /** Id of a toggle control that flips when the part is clicked. */
  toggles?: string;
  /** Familiar object shown for scale. Hidden with the "compare" switch. */
  companion?: boolean;
}

interface ControlBase {
  id: string;
  label: string;
  readout?: () => string;
}
export interface RangeControl extends ControlBase {
  kind: 'range';
  min: number;
  max: number;
  step: number;
  value: number;
  format: (v: number) => string;
  set: (v: number) => void;
}
export interface ToggleControl extends ControlBase {
  kind: 'toggle';
  value: boolean;
  set: (v: boolean) => void;
}
/** One of a few named things. `value` is its place in the list. */
export interface ChoiceControl extends ControlBase {
  kind: 'choice';
  options: { label: string; color?: string }[];
  value: number;
  set: (v: number) => void;
}
export type Control = RangeControl | ToggleControl | ChoiceControl;

export interface StageRuntime {
  controls?: Control[];
  update?: (dt: number, time: number) => void;
  /** Replaces the stage's story while it applies, such as the current step of a process. */
  caption?: () => { heading: string; text: string } | null;
  /** Where a part has moved to, as an offset from its boxes, for things that come apart. */
  moves?: (part: Part) => Vec3 | null;
  /** Parts that are not on show in the current state, such as the other of two cuts. */
  hides?: (part: Part) => boolean;
}

export type Building = Generator<void, StageRuntime | void>;

/** Everything about a stage that needs no GPU. Tests read this directly. */
export interface StageDef {
  id: string;
  parent: string | null;
  title: string;
  /** Short name for the ruler. */
  short: string;
  /** Metres per local unit. Author geometry in whatever unit reads naturally. */
  unit: number;
  /** Width of the framed view, in local units. */
  size: number;
  /** Stage origin, in the PARENT's units. */
  anchor: Vec3;
  /** Point the camera looks at, in local units. Default: origin. */
  focus?: Vec3;
  yaw: number;
  pitch: number;
  /** Backdrop gradient, top then bottom. Fog uses the same gradient. */
  backdrop: [string, string];
  /**
   * Crossfades are derived from the size ratio to the parent and child. Set this
   * on flat stages whose surface should stay underfoot while a child on top of it
   * comes into view: how many child-widths wide the view is when it finally goes.
   */
  linger?: number;
  /** Set on a stage that shows the inside of something, so that a lingering parent clears away. */
  alone?: boolean;
  /** Followed when scrolling deeper with no explicit choice. */
  mainChild?: string;
  story: string;
  facts: Fact[];
  parts: Part[];
  /** Stages with the same model share one built scene. `build` must then be identical. */
  model?: string;
  /** Grouped index of parts, shown in the panel. */
  menu?: { heading: string; parts: string[] }[];
  /** Shows the searchable list of all chips in the panel. */
  finder?: boolean;
  /** Plain text standing in the scene. */
  captions?: { text: string; at: Vec3 }[];
  /** A scene with a lot in it is a generator, and stops at each `yield` so that a frame can be drawn. */
  build: (kit: Kit) => StageRuntime | void | Building;
}
