import * as THREE from 'three/webgpu';
import { tsl as t } from '../engine/kit';
import type { RangeControl, StageDef, ToggleControl, Vec3 } from '../engine/types';
import type { Slot } from './nodes';
import { NUCLEI, nucleusRadius } from './nuclei';

/** Bohr radius, pm. */
const A0 = 52.9;
const direction = (rand: () => number) => {
  const z = rand() * 2 - 1;
  const a = rand() * Math.PI * 2;
  const s = Math.sqrt(1 - z * z);
  return new THREE.Vector3(s * Math.cos(a), z, s * Math.sin(a));
};
const HOME = NUCLEI.findIndex((n) => n.sym === 'Si' && n.a === 28);
/** Radius of a proton or neutron, fm. */
const NUCLEON = 0.84;

/** The two electrons closest to the nucleus, and the trick that reads out which atom this is. */
export const makeInner = (slot: Slot): StageDef => ({
  id: `${slot.chip}/inner`,
  parent: slot.parent,
  title: 'The two innermost electrons',
  short: 'Inner electrons',
  unit: 1e-12,
  size: 24,
  model: 'inner',
  anchor: slot.anchor,
  yaw: 0.5,
  pitch: 0.26,
  backdrop: ['#5c2347', '#12050f'],
  mainChild: `${slot.chip}/speck`,
  story:
    'Two electrons live this close to the nucleus, pulled in so hard that they move at about a tenth of the speed of light. They take no part in chemistry. But they give the atom a signature, and engineers use it to check which atoms ended up where in a finished chip.',
  facts: [['Usual distance out', 'about 4 pm'], ['Speed', 'about 10% of light'], ['X-ray it gives off', '1.74 keV']],
  parts: [
    { id: 'nucleus', name: 'Nucleus', enter: `${slot.chip}/speck`, boxes: [[0, 0, 0, 1, 1, 1]], note: 'The dot is drawn about 40 times too large, or you could not see it. Keep going in.' },
    { id: 'pair', name: 'Inner electrons', boxes: [[3.4, 2.6, 0, 3, 3, 3]], note: 'The haze is densest where an electron is most likely to be found. It has no edge and no path.' },
  ],
  *build(kit) {
    const pale = new THREE.Color('#fff2c0');
    const pink = new THREE.Color('#ff7ac8');
    // One cloud per electron, so that one can be knocked out.
    const electron = () => {
      const pts = Array.from({ length: 1500 }, () => {
        let g = 0;
        for (let i = 0; i < 3; i++) g -= Math.log(1 - kit.rand());
        return { p: direction(kit.rand).multiplyScalar((g * A0) / (2 * 13.7)).toArray() as Vec3, c: pale, r: 1 };
      });
      return kit.cloud(pts, 0.09, 0.45);
    };
    const stays = electron();
    yield;
    const goes = electron();
    yield;
    const outer: { p: Vec3; c: THREE.Color; r: number }[] = [];
    while (outer.length < 1100) {
      let g = 0;
      for (let i = 0; i < 5; i++) g -= Math.log(1 - kit.rand());
      const r = (g * 2 * A0) / (2 * 9.9);
      if (r < 17) outer.push({ p: direction(kit.rand).multiplyScalar(r).toArray() as Vec3, c: pink, r: 1.7 });
    }
    kit.cloud(outer, 0.07, 0.75);
    yield;
    kit.balls([{ p: [0, 0, 0], r: 0.15, c: '#ffffff' }], { glow: t.color('#ffb04a', 3), detail: 4, shadow: false });
    const dot = (c: string, r: number) => kit.balls([{ p: [0, 0, 0], r, c }], { glow: t.color(c, 2.5), detail: 4, shadow: false });
    const [shot, thrown, falls, ray] = [dot('#7df6ff', 0.3), dot('#fff2c0', 0.3), dot('#ff7ac8', 0.3), dot('#b9ff6b', 0.42)];

    const LENGTH = 9;
    let [clock, phase] = [0, 0];
    const fire: ToggleControl = {
      id: 'fire', kind: 'toggle', label: 'Fire electrons at it', value: false, set: (v) => ((fire.value = v), (clock = 0)),
      readout: () =>
        !fire.value ? 'An electron microscope can do this to a slice of a chip.'
          : phase < 1 ? 'An electron comes in from the microscope, with several thousand volts behind it.'
            : phase < 2 ? 'It knocks an inner electron out of the atom, and that leaves a gap.'
              : 'An electron from further out drops into the gap. The energy it loses leaves as an X-ray, the green dot. For silicon that is always 1.74 keV, and every other element has its own value.',
    };
    /** Shows a dot on its way from a to b during part of the cycle. */
    const send = (m: THREE.Object3D, from: number, to: number, a: Vec3, b: Vec3) => {
      const k = (clock - from) / (to - from);
      m.visible = fire.value && k >= 0 && k <= 1;
      m.position.set(...(a.map((v, i) => v + (b[i] - v) * k) as Vec3));
    };
    const spot: Vec3 = [1.6, 1.8, 1.4];
    return {
      controls: [fire],
      update(dt, time) {
        if (fire.value) clock = (clock + dt) % LENGTH;
        phase = clock < 1.6 ? 0 : clock < 3.6 ? 1 : 2;
        send(shot, 0, 1.6, [-15, 9, 8], spot);
        send(thrown, 1.6, 3.4, spot, [14, -5, 9]);
        send(falls, 3.6, 4.8, [-9, -5, 4], [-1.5, -1, 1]);
        send(ray, 4.8, 7, [-1.5, -1, 1], [-15, 10, 5]);
        const gap = fire.value && clock > 1.6 && clock < 4.8;
        goes.scale.setScalar(goes.scale.x + ((gap ? 1e-3 : 1) - goes.scale.x) * Math.min(1, dt * 9));
        stays.scale.setScalar(1 + Math.sin(time * 1.7) * 0.015);
      },
    };
  },
});

const WIDE = 350;
const START = WIDE * 0.56;
const NEUTRONS = 48;

/** Nearly nothing: the space between the electrons and the nucleus, and what it takes to hit it. */
export const makeSpeck = (slot: Slot): StageDef => ({
  id: `${slot.chip}/speck`,
  parent: slot.parent,
  title: 'Almost nothing here',
  short: 'Empty space',
  unit: 1e-15,
  size: WIDE,
  model: 'speck',
  anchor: slot.anchor,
  yaw: 0.35,
  pitch: 0.2,
  backdrop: ['#15233f', '#03060d'],
  mainChild: `${slot.chip}/nucleus`,
  story:
    'The speck in the middle is the nucleus, now at true size, and the rest is empty apart from its electric pull. Neutrons made by cosmic rays rain through every chip, and nearly all of them miss. When one hits, the splinters leave a trail of charge that can flip a bit of memory. That is one reason why servers use memory that repairs its own mistakes.',
  facts: [['Neutrons at sea level', 'about 14 per cm² an hour'], ['Hits in a fingernail of chip', 'about 2 a year'], ['Volume filled by the nucleus', 'about 1 part in 30 thousand billion']],
  parts: [
    { id: 'nucleus', name: 'Nucleus', enter: `${slot.chip}/nucleus`, boxes: [[0, 0, 0, 9, 9, 9]], note: 'About 7 femtometres across, and nearly all of the atom’s mass. Go in to see what it is made of.' },
    { id: 'pull', name: 'Electric pull', boxes: [[74, 46, 0, 40, 26, 40]], note: 'The lines point at the nucleus. Its pull is what holds all 14 electrons, and it weakens with distance.' },
    { id: 'rain', name: 'Neutrons', boxes: [[-118, 6, 0, 60, 60, 60]], note: 'They carry no charge, so electrons cannot stop them. Only a nucleus in the way can.' },
  ],
  build(kit) {
    const R = nucleusRadius(28);
    const core = kit.balls([{ p: [0, 0, 0], r: R, c: '#ffb072' }], { detail: 4, glow: t.color('#ff9a4a', 1.6), shadow: false });
    const lines = Array.from({ length: 34 }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / 34;
      const a = i * 2.39996;
      const s = Math.sqrt(1 - y * y);
      return new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s);
    });
    const at = (d: THREE.Vector3, r: number) => d.clone().multiplyScalar(r).toArray() as Vec3;
    // Three lengths, each fainter, for a pull that fades.
    [[12, 40, 0.5], [40, 85, 0.22], [85, 150, 0.09]].forEach(([a, b, glow]) => kit.rods(lines.map((d) => ({ a: at(d, a), b: at(d, b), r: 0.32 })), { color: '#26406e', glow: t.color('#6f9dff').mul(glow) }));
    kit.packets(lines.filter((_, i) => i % 2).map((d) => ({ a: at(d, 150), b: at(d, 10), n: 1 })), { size: 2, speed: 40, color: '#8fb4ff', gain: 1.2 });

    const rain = kit.balls(Array.from({ length: NEUTRONS }, () => ({ p: [0, 0, 0] as Vec3, r: 1, c: '#cfd8e6' })), { detail: 2, rough: 0.4, shadow: false });
    const bits = kit.balls(Array.from({ length: 12 }, (_, i) => ({ p: [0, 0, 0] as Vec3, r: 1, c: i % 2 ? '#ffb072' : '#ffe27a' })), { detail: 3, glow: t.color('#ff9a4a', 1.4), shadow: false });
    const beam: RangeControl = {
      id: 'beam', kind: 'range', label: 'How well you aim', min: 20, max: 300, step: 10, value: 300, format: (v) => `within ${v} fm`, set: (v) => (beam.value = v),
      readout: () => `${sent.toLocaleString('en-US')} neutrons sent, ${hits} ${hits === 1 ? 'hit' : 'hits'}. ${beam.value === 300 ? 'Aimed this loosely, about 1 in 1,100 hits.' : ''}`,
    };
    let [sent, hits, next, pulse] = [0, 0, 0, 0];
    const REACH = R + NUCLEON;
    const fresh = (x = -START) => {
      const r = (beam.value / 2) * Math.sqrt(Math.random());
      const a = Math.random() * Math.PI * 2;
      return { x, y: r * Math.cos(a), z: r * Math.sin(a) };
    };
    const list = Array.from({ length: NEUTRONS }, (_, i) => fresh(-START + (i / NEUTRONS) * START * 2));
    const shards = Array.from({ length: 12 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0 }));
    const m = new THREE.Matrix4();
    return {
      controls: [beam],
      update(dt) {
        list.forEach((n, i) => {
          const was = n.x;
          n.x += dt * 260;
          if (was < 0 && n.x >= 0) {
            sent++;
            if (Math.hypot(n.y, n.z) < REACH) {
              hits++;
              pulse = 1;
              // A light piece one way, the heavier rest the other, sharing the push equally.
              const d = direction(Math.random);
              shards[next] = { p: new THREE.Vector3(), v: d.clone().multiplyScalar(-26), r: nucleusRadius(25) };
              shards[next + 1] = { p: new THREE.Vector3(), v: d.multiplyScalar(162), r: nucleusRadius(4) };
              next = (next + 2) % 12;
              Object.assign(n, fresh());
            }
          }
          if (n.x > START) Object.assign(n, fresh());
          m.makeScale(NUCLEON, NUCLEON, NUCLEON).setPosition(n.x, n.y, n.z);
          rain.setMatrixAt(i, m);
        });
        shards.forEach((s, i) => {
          s.p.addScaledVector(s.v, dt);
          if (s.p.length() > START) s.r = 0;
          const r = Math.max(s.r, 1e-4);
          m.makeScale(r, r, r).setPosition(s.p);
          bits.setMatrixAt(i, m);
        });
        rain.instanceMatrix.needsUpdate = bits.instanceMatrix.needsUpdate = true;
        // The struck atom is gone. After a moment, look at the next one.
        pulse = Math.max(0, pulse - dt * 0.7);
        core.scale.setScalar(pulse > 0.3 ? 1e-3 : 1 - pulse);
      },
    };
  },
});

const [PROTON, NEUTRON] = ['#ff7d5c', '#9db4d8'];
const MOST = Math.max(...NUCLEI.map((n) => n.a));

/** Protons and neutrons. One proton more or fewer makes it another element. */
export const makeNucleus = (slot: Slot): StageDef => ({
  id: `${slot.chip}/nucleus`,
  parent: slot.parent,
  title: 'The nucleus: the floor',
  short: 'Nucleus',
  unit: 1e-15,
  size: 21,
  model: 'nucleus',
  anchor: slot.anchor,
  yaw: 0.4,
  pitch: 0.25,
  backdrop: ['#6b3410', '#160803'],
  story:
    'Fourteen protons make this silicon. With fifteen it would be phosphorus, and that one proton is the whole difference behind doping. The slider goes through the elements used in chips. Protons push each other away, and a stronger force that reaches only to the next neighbour holds them together. The balls are a simplification: the real ones blur into each other. Each is made of three quarks, and nobody has found a size for those. This is as far down as the journey goes.',
  facts: [['Silicon-28, across', 'about 7 fm'], ['Proton, across', '1.7 fm'], ['Share of the atom’s mass', '99.97%']],
  parts: [
    { id: 'proton', name: 'Nucleus', label: false, boxes: [[0, 0, 0, 7, 7, 7]], note: 'Protons are orange and carry charge. Neutrons are grey-blue and carry none, but help to hold the rest together.' },
    { id: 'size', name: 'Proton, 1.7 fm', boxes: [[-7.2, -4.6, 0, 1.7, 1.7, 1.7]], note: 'One proton on its own, which is also the whole nucleus of hydrogen.' },
  ],
  build(kit) {
    const mesh = kit.balls(Array.from({ length: MOST }, () => ({ p: [0, 0, 0] as Vec3, r: 1, c: '#ffffff' })), { detail: 4, rough: 0.45, metal: 0.05 });
    kit.balls([{ p: [-7.2, -4.6, 0], r: NUCLEON, c: PROTON }], { detail: 4, rough: 0.45, metal: 0.05 });
    kit.dimension([-7.2 - NUCLEON, -6, 0], [-7.2 + NUCLEON, -6, 0], 0.03);

    const p = new Float32Array(MOST * 3);
    let count = 0;
    /** Pulls everything together and pushes overlapping neighbours apart, which packs them into a ball. */
    const settle = (dt: number) => {
      // Spacing that gives a real nucleus its size: r = 1.2 fm x the cube root of the count.
      const gap = 1.96;
      const pull = Math.exp(-dt * 5);
      for (let i = 0; i < count * 3; i++) p[i] *= pull;
      for (let i = 0; i < count; i++)
        for (let j = i + 1; j < count; j++) {
          const [a, b] = [i * 3, j * 3];
          const [x, y, z] = [p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]];
          const d = Math.sqrt(x * x + y * y + z * z) || 1e-3;
          if (d >= gap) continue;
          const k = ((gap - d) / d) * 0.35;
          p[a] += x * k; p[a + 1] += y * k; p[a + 2] += z * k;
          p[b] -= x * k; p[b + 1] -= y * k; p[b + 2] -= z * k;
        }
    };
    const [hot, cold] = [new THREE.Color(PROTON), new THREE.Color(NEUTRON)];
    const become = (n: (typeof NUCLEI)[number]) => {
      for (let i = count; i < n.a; i++) p.set(direction(kit.rand).multiplyScalar(count ? 13 : 3).toArray(), i * 3);
      count = n.a;
      // Spread the protons evenly through the list.
      for (let i = 0; i < count; i++) mesh.setColorAt(i, Math.floor(((i + 1) * n.z) / n.a) > Math.floor((i * n.z) / n.a) ? hot : cold);
      mesh.instanceColor!.needsUpdate = true;
    };
    become(NUCLEI[HOME]);
    for (let i = 0; i < 60; i++) settle(0.03);

    const which: RangeControl = {
      id: 'which', kind: 'range', label: 'Element', min: 0, max: NUCLEI.length - 1, step: 1, value: HOME,
      format: (v) => `${NUCLEI[v].name}-${NUCLEI[v].a}`,
      set: (v) => ((which.value = v), become(NUCLEI[v])),
      readout: () => {
        const n = NUCLEI[which.value];
        return `${n.z} proton${n.z > 1 ? 's' : ''}, ${n.a - n.z || 'no'} neutron${n.a - n.z === 1 ? '' : 's'}. ${n.job} ${n.share >= 0.9999 ? 'All natural' : `About ${Math.round(n.share * 100)}% of natural`} ${n.name.toLowerCase()} is this kind.`;
      },
    };
    const m = new THREE.Matrix4();
    return {
      controls: [which],
      update(dt, time) {
        settle(Math.min(dt, 0.05));
        for (let i = 0; i < MOST; i++) {
          const r = i < count ? NUCLEON : 1e-4;
          const s = i * 2.4;
          const q = 0.07;
          m.makeScale(r, r, r).setPosition(p[i * 3] + Math.sin(time * 11 + s) * q, p[i * 3 + 1] + Math.sin(time * 13 + s * 3) * q, p[i * 3 + 2] + Math.sin(time * 9 + s * 7) * q);
          mesh.setMatrixAt(i, m);
        }
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  },
});
