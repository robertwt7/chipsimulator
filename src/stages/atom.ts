import * as THREE from 'three/webgpu';
import { tsl as t } from '../engine/kit';
import type { StageDef, Vec3 } from '../engine/types';
import { makeInner, makeNucleus, makeSpeck } from './inside-atom';
import type { Slot } from './nodes';
import { orient, type Lie } from './shared';

/** Bohr radius, pm. */
const A0 = 52.9;
/** This atom sits on the B sublattice, so its bonds point the opposite way to BONDS. */
const dirs = (lie: Lie) => ([[-1, -1, -1], [-1, 1, 1], [1, -1, 1], [1, 1, -1]] as Vec3[]).map((d) => new THREE.Vector3(...orient(d, lie)).normalize());

const makeAtom = (slot: Slot): StageDef => {
  const lie: Lie = slot.node.kind === 'finfet' ? 'fin' : 'sheet';
  const DIRS = dirs(lie);
  const lobe = DIRS[3].clone().multiplyScalar(118).toArray() as Vec3;
  return {
  id: `${slot.chip}/atom`,
  parent: slot.parent,
  title: 'One silicon atom',
  short: 'One atom',
  unit: 1e-12,
  size: 560,
  model: `atom:${lie}`,
  anchor: slot.anchor,
  yaw: lie === 'fin' ? 0.5 : 1.2,
  pitch: 0.26,
  backdrop: ['#3a1c63', '#07030f'],
  mainChild: `${slot.chip}/inner`,
  story:
    'There is no surface here, only the places its 14 electrons are likely to be. Four outer ones reach toward the neighbouring atoms and form the bonds that hold the crystal together. You cannot build a wire thinner than one of these. From the big chip on the bench to here is a factor of about a billion.',
  facts: [['Electrons', '14'], ['Distance to a neighbour', '235 pm'], ['Nucleus', 'about 75,000 times smaller than this view']],
  parts: [
    { id: 'valence', name: 'Bonding electrons', boxes: [[...lobe, 84, 84, 84]], note: 'Four electrons, gathered along four bonds that point at the corners of a tetrahedron. Everything a transistor does, it does with electrons like these.' },
    { id: 'core', name: 'Inner electrons', boxes: [[0, 0, 0, 90, 90, 90]], note: 'Ten electrons held so tightly that they take no part in chemistry or current.' },
    { id: 'nucleus', name: 'Toward the nucleus', enter: `${slot.chip}/inner`, boxes: [[0, 0, 0, 24, 24, 24]], note: 'The dot is drawn enormously oversized. At true scale it would be far smaller than a pixel, yet it holds 99.97% of the mass. Go in to find it.' },
  ],
  *build(kit) {
    const pts: { p: Vec3; c: THREE.Color; r: number }[] = [];
    const dir = () => {
      const z = kit.rand() * 2 - 1;
      const a = kit.rand() * Math.PI * 2;
      const s = Math.sqrt(1 - z * z);
      return new THREE.Vector3(s * Math.cos(a), z, s * Math.sin(a));
    };
    // Slater orbitals: r^2 R^2 is a gamma distribution, so a sum of exponentials samples it.
    const radius = (n: number, zeff: number) => {
      let g = 0;
      for (let i = 0; i < 2 * n + 1; i++) g -= Math.log(1 - kit.rand());
      return (g * n * A0) / (2 * zeff);
    };
    const shell = (count: number, n: number, zeff: number, color: string, r: number) => {
      const c = new THREE.Color(color);
      for (let i = 0; i < count; i++) pts.push({ p: dir().multiplyScalar(radius(n, zeff)).toArray() as Vec3, c, r });
    };
    shell(1500, 1, 13.7, '#fff2c0', 4);
    shell(7000, 2, 9.9, '#ff7ac8', 8);
    // These crowd into a small space, so they need less light each, or zooming in ends in a white glare.
    yield;
    kit.cloud(pts.splice(0), 0.05, 0.15);
    yield;
    // Outer electrons. Four full sp3 lobes would sum to a plain sphere; in the
    // crystal they pile up between neighbouring atoms, so sample that instead.
    const warm = new THREE.Color('#5fb8ff');
    const cool = new THREE.Color('#8f7bff');
    for (const axis of DIRS)
      for (let i = 0; i < 6500; i++) {
        let d = dir();
        const loose = kit.rand() < 0.22;
        while (!loose && kit.rand() > Math.max(0, d.dot(axis)) ** 9) d = dir();
        const gauss = kit.rand() + kit.rand() + kit.rand() - 1.5;
        const rad = loose ? radius(3, 4.3) * 0.9 : 117 + gauss * 90;
        pts.push({ p: d.multiplyScalar(rad).toArray() as Vec3, c: warm.clone().lerp(cool, kit.rand()), r: loose ? 9 : 10 });
        if (i % 1000 === 0) yield;
      }
    const cloud = kit.cloud(pts, 0.17, 0.19);
    yield;
    kit.balls([{ p: [0, 0, 0], r: 2, c: '#ffffff' }], { glow: t.color('#ffb04a', 2), detail: 4, shadow: false });
    // Stubs toward the four neighbours, so the crystal is still implied.
    kit.rods(DIRS.map((d) => ({ a: d.clone().multiplyScalar(190).toArray() as Vec3, b: d.clone().multiplyScalar(235).toArray() as Vec3, r: 1.4 })), { color: '#cfe0ff', glow: t.color('#cfe0ff', 0.4) });
    kit.balls(DIRS.map((d) => ({ p: d.clone().multiplyScalar(235).toArray() as Vec3, r: 9, c: '#5f98ff' })), { detail: 4, metal: 0.3, rough: 0.3 });
    return {
      update(_dt, time) {
        cloud.scale.setScalar(1 + Math.sin(time * 1.3) * 0.012);
      },
    };
  },
};
};

/** The atom and everything inside it: the same four stages end every route. */
export const atomRoute = (slot: Slot): StageDef[] => {
  const inside = (above: string): Slot => ({ ...slot, parent: `${slot.chip}/${above}`, anchor: [0, 0, 0] });
  return [makeAtom(slot), makeInner(inside('atom')), makeSpeck(inside('inner')), makeNucleus(inside('speck'))];
};
