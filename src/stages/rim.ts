import * as THREE from 'three/webgpu';
import { hash21, tsl as t } from '../engine/kit';
import type { BoxItem } from '../engine/kit';
import type { Box, RangeControl, StageDef, ToggleControl, Vec3 } from '../engine/types';
import type { Slot } from './nodes';

/** Everything here is in µm. x runs inward from the sawn edge, z along it. */
const EDGE = -112;
const DEEP = 150;
const INSIDE = 190;
const VIEW = 330;
/** Height of the wiring. */
const TALL = 8;
/** Where the stage's origin lies, measured in from the sawn edge, mm. */
export const RIM_IN = -EDGE / 1000;

/** A person's static charge: a small capacitor behind a resistor, as the standard test has it. */
export const BODY = { ohms: 1500, farads: 100e-12 };
export const jolt = (volts: number) => volts / BODY.ohms;

/** The edge of the chip, where signals come in and go out. `across` is the width of the die's own view, mm. */
export const makeRim = (slot: Slot, wired: boolean, across: number): StageDef => {
  const { node } = slot;
  // Never more than about 140 times smaller than the die's own view.
  const size = Math.max(VIEW, Math.ceil((across * 1000) / 1400) * 10);
  const metal = node.flat?.metal === 'aluminium' ? '#dfe3ea' : '#e8954e';
  const pitch = wired ? 96 : 130;
  const spots = wired ? [-96, 0, 96] : [-130, 0, 130];
  const PAD = -28;
  const low = node.volts < 3;
  /** Glass gives way at about 1 volt for every nanometre. */
  const breaks = node.flat && !node.flat.highK ? +node.flat.oxide.toPrecision(1) : 3;
  const clamp: Box = [54, 2, pitch / 2, 72, 4, 22];
  return {
    id: `${slot.chip}/rim`,
    parent: slot.parent,
    title: 'Where the chip meets the world',
    short: 'The edge',
    unit: 1e-6,
    size,
    model: `rim:${wired}:${metal}:${node.volts}:${breaks}:${size}`,
    anchor: slot.anchor,
    focus: [38, 0, 0],
    yaw: -0.42,
    pitch: 0.66,
    backdrop: ['#54412a', '#140f09'],
    alone: true,
    story:
      `Signals leave and enter here. A wire on a circuit board is enormous next to one inside the chip, so it takes a transistor hundreds of times wider to push a signal along it. This is also where the chip defends itself: against static from fingers, and against cracks from the saw that cut it out. The glass between the wires is left out, and the arrangement is a typical one.`,
    facts: [['Static from a finger', 'about 2,000 V'], ['Wall around the chip', 'about 10 µm wide'], [wired ? 'Bond wire' : 'Solder bump', wired ? 'about 25 µm' : 'about 75 µm']],
    parts: [
      wired
        ? { id: 'pad', name: 'Pad and bond wire', boxes: [[PAD, 20, 0, 66, 44, 66]], note: 'A square of bare metal. A gold wire thinner than a hair is pressed on and runs to a pin of the package.' }
        : { id: 'pad', name: 'Solder bump', boxes: [[PAD, 44, 0, 76, 76, 76]], note: 'A ball of solder that joins the chip to its package. A large chip has thousands. Most carry power, and the rest carry signals.' },
      { id: 'diodes', name: 'Static protection', boxes: [[26, 2, 0, 26, 5, 58]], note: 'Two large one-way valves. If the voltage at the pad goes too high or too low, one of them opens and leads the current away before it can reach a gate.' },
      { id: 'driver', name: 'Output transistors', boxes: [[66, 2, 0, 40, 5, 58]], note: 'Many transistors side by side acting as one. Between them they drive a wire that is centimetres long.' },
      { id: 'shift', name: 'Step up, step down', tag: 'Voltage step', boxes: [[96, 2, 0, 14, 5, 40]], note: low ? `Inside this chip a 1 is about ${node.volts} V. Most wires outside need more than that, so signals change voltage here.` : `This chip uses ${node.volts} V inside and out, so signals only have to be cleaned up and made stronger here.` },
      { id: 'clamp', name: 'Emergency switch', boxes: [clamp], note: 'Joins the two power rails for a millionth of a second when it feels a sudden jolt, and gives the current a way out. The rest of the time it does nothing.' },
      { id: 'rails', name: 'Power rails', boxes: [[120, TALL, 0, 34, 3, DEEP * 2]], note: 'Wide metal running all the way round the chip. One is the supply and the other is ground.' },
      { id: 'seal', name: 'Seal ring', boxes: [[-78, TALL / 2, 0, 12, TALL + 2, DEEP * 2]], note: 'A solid wall of metal around the whole chip, through every floor of wiring. It stops cracks from the saw, and keeps out moisture.' },
      { id: 'lane', name: 'What the saw left', boxes: [[-100, 0, 0, 22, 4, DEEP * 2]], note: 'The strip between chips held small test patterns, which were measured while the wafer was being made. The saw cut straight through them.' },
      { id: 'core', name: 'Logic', boxes: [[166, 2, 0, 46, 5, DEEP * 2]], note: 'The circuits that do the work start here.' },
    ],
    build(kit) {
      const [w, x0] = [INSIDE - EDGE, (INSIDE + EDGE) / 2];
      kit.boxes([{ p: [x0, -22, 0], s: [w, 44, DEEP * 2] }], {
        color: '#4a4f63', metal: 0.4, rough: 0.5, edge: 0.3,
        // The saw leaves the outer face rough.
        shade: (b) => b.mul(t.mix(1, hash21(t.floor(t.positionLocal.yz.div(t.vec2(5, 2)))).mul(0.5).add(0.55), t.step(t.positionLocal.x, EDGE + 0.5))),
      });
      const flat: BoxItem[] = [];
      const wire: BoxItem[] = [];
      const box = (into: BoxItem[], c: string, x: number, z: number, sx: number, sz: number, y0: number, y1: number) => into.push({ p: [x, (y0 + y1) / 2, z], s: [sx, y1 - y0, sz], c });
      // Leftover test pads, cut through by the saw.
      for (let z = -DEEP + 14; z < DEEP; z += 34) {
        box(flat, '#7d8398', -106, z, 11, 22, 0, 1.6);
        for (let i = 0; i < 4; i++) box(flat, '#9aa2b8', -92, z - 8 + i * 5, 9, 2, 0, 1.2);
      }
      box(flat, '#15171f', -85.5, 0, 2, DEEP * 2, 0, 0.3);
      // The wall: one ring for every floor of wiring, joined by solid seams.
      for (let i = 0; i < 6; i++) {
        box(wire, metal, -78, 0, 10 - (i % 2) * 1.5, DEEP * 2, i * 1.36, i * 1.36 + 0.95);
        for (const x of [-81, -75]) box(wire, metal, x, 0, 1.2, DEEP * 2, i * 1.36 + 0.95, (i + 1) * 1.36);
      }
      const comb = (x: number, z: number, sx: number, sz: number, n: number, a: string, b: string) => {
        box(flat, '#39405a', x, z, sx, sz, 0, 0.8);
        for (let i = 0; i < n; i++) box(flat, i % 2 ? a : b, x + ((i + 0.5) / n - 0.5) * sx * 0.94, z, (sx / n) * 0.62, sz * 0.9, 0.8, 2.4);
      };
      for (const z of spots) {
        comb(26, z - 15, 24, 25, 9, '#45b394', '#d98a4e');
        comb(26, z + 15, 24, 25, 9, '#45b394', '#d98a4e');
        comb(66, z - 15, 38, 25, 17, '#cfa24a', '#45b394');
        comb(66, z + 15, 38, 25, 17, '#cfa24a', '#d98a4e');
        for (let i = 0; i < 8; i++) box(flat, ['#5f86d8', '#5fb8c8'][i % 2], 96 + (i % 2 ? 3.4 : -3.4), z - 16 + Math.floor(i / 2) * 10.6, 5.6, 8, 0, 2);
        // From the pad, over the diodes and the driver.
        box(wire, metal, 42, z, 92, 9, 5, 6.6);
        for (const [x, o] of [[26, -15], [26, 15], [66, -15], [66, 15]]) box(wire, metal, x, z + o / 2 + o * 0.1, 6, Math.abs(o) + 6, 3.4, 5);
      }
      for (const z of [-pitch / 2, pitch / 2]) comb(clamp[0], z, clamp[3], clamp[5], 33, '#cfa24a', '#b46ad0');
      // Rails, with branches to the diodes and the clamps.
      const [supply, ground] = [111, 129];
      box(wire, metal, supply, 0, 13, DEEP * 2, TALL, TALL + 2);
      box(wire, metal, ground, 0, 13, DEEP * 2, TALL, TALL + 2);
      for (const z of spots) {
        box(wire, metal, (supply + 20) / 2, z - 25, supply - 20, 4, TALL, TALL + 1.6);
        box(wire, metal, (ground + 20) / 2, z + 25, ground - 20, 4, TALL - 2.4, TALL - 0.8);
      }
      kit.boxes(flat, { metal: 0.4, rough: 0.45, edge: 0.15 });
      kit.boxes(wire, { metal: 0.85, rough: 0.32, edge: 0.15 });
      // The first rows of logic.
      const rows: BoxItem[] = [];
      for (let z = -DEEP + 2; z < DEEP; z += 5)
        for (let x = 144; x < INSIDE - 2; ) {
          const l = 3 + kit.rand() * 9;
          rows.push({ p: [Math.min(x + l / 2, INSIDE - 2), 0.7, z + 1.8], s: [Math.min(l - 0.7, INSIDE - 1 - x), 1.4, 3.6], c: ['#3a78b8', '#2f9a94', '#c98a35', '#6a62b8'][Math.floor(kit.rand() * 4)] });
          x += l;
        }
      kit.boxes(rows, { metal: 0.5, rough: 0.4, edge: 0.1 });

      // ---- pads ----
      if (wired) {
        kit.boxes(spots.map((z) => ({ p: [PAD, 6.4, z] as Vec3, s: [64, 2.2, 64] as Vec3 })), { color: metal, metal: 0.85, rough: 0.35, edge: 0.4 });
        for (const z of spots) {
          kit.mesh(new THREE.SphereGeometry(27, 32, 18).scale(1, 0.55, 1), { color: '#ffcf5a', metal: 0.95, rough: 0.2 }, [PAD, 18, z]);
          const path = new THREE.CatmullRomCurve3([[PAD, 24, z], [PAD, 62, z], [PAD - 26, 104, z], [PAD - 120, 122, z], [PAD - 300, 84, z]].map((p) => new THREE.Vector3(...p)));
          kit.mesh(new THREE.TubeGeometry(path, 60, 12.5, 16), { color: '#ffcf5a', metal: 0.95, rough: 0.2 });
        }
      } else
        for (const z of spots) {
          kit.mesh(new THREE.CylinderGeometry(33, 33, 4, 48), { color: metal, metal: 0.85, rough: 0.35 }, [PAD, 8, z]);
          kit.mesh(new THREE.SphereGeometry(37.5, 40, 26).scale(1, 0.94, 1), { color: '#c3c9d6', metal: 0.9, rough: 0.3 }, [PAD, 41, z]);
        }

      // ---- a signal on its way out ----
      const y = 9;
      const lit = t.uniform(0);
      const zap = t.uniform(0);
      const line = (pts: Vec3[], r: number, c: string, u: any) => kit.rods(pts.slice(1).map((b, i) => ({ a: pts[i], b, r })), { color: '#3a2c14', glow: t.color(c).mul(u) });
      const top: Vec3 = [PAD, wired ? 60 : 78, 0];
      line([[142, y + 3, 0], [90, y + 3, 0], [PAD, y + 3, 0], top], 1.6, '#7df6ff', lit);
      const out = kit.packets([{ a: [142, y + 3, 0], b: [90, y + 3, 0], n: 2 }, { a: [90, y + 3, 0], b: [PAD, y + 3, 0], n: 5 }], { size: 6, speed: 70, color: '#7df6ff', gain: 2 });
      // ---- a jolt, and the way round the circuits ----
      const way: Vec3[] = [[PAD, wired ? 64 : 82, 0], [PAD, 12, 0], [26, 12, 0], [26, 12, -25], [supply, 12, -25], [supply, 12, -pitch / 2], [54, 12, -pitch / 2], [54, 7, -pitch / 2 - 8], [ground, 12, -pitch / 2 - 8], [ground, 12, -DEEP]];
      const trail = line(way, 2.6, '#ffb03a', zap);
      const flow = kit.packets(way.slice(1).map((b, i) => ({ a: way[i], b, n: Math.max(1, Math.round(Math.hypot(...b.map((v, k) => v - way[i][k])) / 16)) })), { size: 8, speed: 150, color: '#ffe08a', gain: 2.6 });
      const bolts = Array.from({ length: 4 }, () => {
        const pts: Vec3[] = [];
        for (let i = 0; i <= 7; i++) pts.push([PAD + (i === 7 ? 0 : (kit.rand() - 0.5) * 26), top[1] + ((7 - i) / 7) * 110, i === 7 ? 0 : (kit.rand() - 0.5) * 26]);
        return kit.rods(pts.slice(1).map((b, i) => ({ a: pts[i], b, r: 1.3 })), { color: '#fff2c0', glow: t.color('#ffe9a8').mul(2.4), shadow: false });
      });

      let [clock, bit] = [9, 0];
      const finger: ToggleControl = {
        id: 'touch', kind: 'toggle', label: 'Touch it', value: false,
        set: (v) => { finger.value = v; clock = v ? 0 : 9; },
        readout: () => (finger.value ? 'The current goes through a diode to the supply rail, through the emergency switch and out to ground. The gates never feel it.' : 'Walking over a carpet is enough to charge a person up.'),
      };
      const volts: RangeControl = {
        id: 'volts', kind: 'range', label: 'Charge on your finger', min: 500, max: 8000, step: 100, value: 2000, format: (v) => `${v.toLocaleString('en-US')} V`, set: (v) => (volts.value = v),
        readout: () => `That gives a jolt of about ${jolt(volts.value).toFixed(1)} amps, over in less than a millionth of a second. ${volts.value > 4000 ? 'Many chips would not survive it.' : 'Most chips are built to survive it.'} A gate breaks at about ${breaks} V.`,
      };
      return {
        controls: [finger, volts],
        update(dt, time) {
          clock += dt;
          // Once every five seconds while the finger is there.
          if (finger.value && clock > 5) clock = 0;
          const on = finger.value && clock < 2.4;
          const power = 0.8 + volts.value / 4000;
          zap.value += ((on ? power : 0) - zap.value) * Math.min(1, dt * 6);
          trail.visible = zap.value > 0.02;
          flow.visible = on;
          // Two shapes, changing slowly enough not to flicker.
          bolts.forEach((b, i) => (b.visible = on && clock < 1.4 && i === Math.floor(clock / 0.36) % 4));
          bit = Math.floor(time * 0.6) % 2;
          out.visible = !finger.value && !!bit;
          lit.value += ((finger.value ? 0 : bit ? 1.4 : 0.05) - lit.value) * Math.min(1, dt * 8);
        },
      };
    },
  };
};
