import { tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { StageDef } from '../../engine/types';
import { familiar } from '../familiar';
import { gateControl } from '../gate-control';
import type { Slot } from '../nodes';
import { edgeSize, flatOf, hit, INK, len, span } from './dims';

/** The corner where the gate ends and the source or drain begins, at true proportions. */
export const makeEdge = (slot: Slot): StageDef => {
  const { node } = slot;
  const f = flatOf(node);
  const E = edgeSize(node);
  const X = E * 0.46;
  const D = E * 0.34;
  const LOW = -E * 0.3;
  const top = Math.min(f.gateH + f.oxide, E * 0.34);
  const tip = Math.min(f.spacer ? f.junction * 0.35 : f.junction, E * 0.26);
  // Doping spreads sideways as well as down, so it reaches a little way under the gate.
  const under = Math.min(tip * 0.7, X * 0.4);
  const holes = f.logic === 'pmos';
  const thing = familiar(E * 1e-9, 1e-9, [X * 0.62, 0, D * 0.42]);
  const wall = Math.min(f.spacer, X * 0.62);
  return {
    id: `${slot.chip}/edge`,
    parent: slot.parent,
    title: 'Under the edge of the gate',
    short: 'Gate edge',
    unit: 1e-9,
    size: E,
    model: `flat-edge:${node.id}`,
    anchor: slot.anchor,
    focus: [0, 0, 0],
    yaw: 0.36,
    pitch: 0.24,
    backdrop: ['#3a4a86', '#0a0e22'],
    mainChild: `${slot.chip}/slice`,
    story: `Now everything is at its true proportions. The pale band is the gate’s insulator, ${len(f.oxide)} of glass. Above it is the gate, made of many small silicon crystals packed together. Below it is the single perfect crystal of the wafer. All the current in the transistor flows in the top few nanometres of that crystal.`,
    facts: [['Gate insulator', `about ${len(f.oxide)}`], ['The same layer today', 'about 2.5 nm'], ['Conducting layer', 'a few nanometres']],
    parts: [
      { id: 'surface', name: 'Silicon surface', enter: `${slot.chip}/slice`, boxes: [hit(span(-E * 0.06, E * 0.06, -E * 0.03, E * 0.03, -D * 0.2, 0))], note: 'Where the crystal ends and the glass begins. The join is almost perfect: only about one atom in 100,000 is left with a loose bond. That lucky fact is why chips are made of silicon.' },
      { id: 'gate', name: 'Gate', boxes: [hit(span(-X, 0, f.oxide, top, -D, 0))], note: 'Polysilicon: ordinary silicon in many small grains, each its own crystal, pointing in its own direction.' },
      { id: 'oxide', name: 'Gate insulator', boxes: [hit(span(-X, 0, 0, f.oxide, -D, 0))], note: 'Silicon dioxide, the same material as window glass without the additives. It is grown, not painted on: oxygen eats into the silicon and turns its surface to glass.' },
      { id: 'doped', name: holes ? 'Doped with boron' : 'Doped with phosphorus', boxes: [hit(span(0, X, -tip, 0, -D, 0))], note: `About one silicon atom in a hundred to one in a thousand is swapped for ${holes ? 'boron, which leaves the crystal short of electrons' : 'phosphorus or arsenic, each of which brings a spare electron'}. Its edge is gradual in reality. It creeps slightly under the gate, and has to, or the channel would not connect.` },
      { id: 'body', name: 'Wafer', boxes: [hit(span(-X, X, LOW, -tip, -D, 0))], note: 'One flawless crystal, continuing down for about half a millimetre.' },
      ...(wall ? [{ id: 'spacer', name: 'Spacer', boxes: [hit(span(0, wall, 0, top * 0.8, -D, 0))], note: 'An insulating wall that keeps the deep, heavily doped part of the drain away from the channel.' }] : []),
      thing.part,
    ],
    build(kit) {
      const on = t.uniform(1);
      const s = E * 0.012;
      // Charge gathers in the last few nanometres below the glass.
      kit.boxes([span(-X, X, LOW, 0, -D, 0)], {
        color: '#7f93c4', metal: 0.3, rough: 0.4, edge: 0.15,
        shade: (b) => {
          const p = t.positionLocal;
          const depth = t.max(p.y.div(-tip), t.max(p.x.add(under).div(-under), 0));
          const dope = t.oneMinus(t.smoothstep(0.55, 1.05, depth)).mul(t.smoothstep(-under * 1.05, -under * 0.55, p.x));
          return t.mix(b, t.color(holes ? INK.p : INK.n), dope.mul(0.85));
        },
      });
      kit.boxes([span(-X, -under * 0.6, -s * 1.2, 0, -D, 0.002 * E)], { color: '#5fd8ff', glow: t.color('#3fc8ff').mul(on).mul(1.3), edge: 0 });
      kit.boxes([span(-X, 0, 0, f.oxide, -D, 0)], { color: '#d8f0ff', rough: 0.08, edge: 0.3 });
      if (!wall) kit.boxes([span(0, X, 0, f.oxide * 0.55, -D, 0)], { color: '#d8f0ff', rough: 0.08, edge: 0.2 });
      else kit.boxes([1, 0.78, 0.45].map((w, k) => span(0, wall * w, f.oxide * 0.4 + (k * top) / 3.4, f.oxide * 0.4 + ((k + 1) * top) / 3.4, -D, 0)), { color: INK.spacer, rough: 0.5, edge: 0.1 });

      // Grains of polysilicon: rough columns, each a slightly different tone.
      const grains: BoxItem[] = [];
      const g = Math.max(E * 0.05, Math.min(120, E * 0.1));
      for (let x = -X; x < 0; ) {
        const w = Math.min(g * (0.6 + kit.rand() * 0.9), -x);
        for (let z = -D; z < 0; ) {
          const w2 = Math.min(g * (0.6 + kit.rand() * 0.9), -z);
          for (let y = f.oxide; y < top; ) {
            const h = Math.min(g * (1.2 + kit.rand() * 1.6), top - y);
            grains.push({ ...span(x, x + w, y, y + h, z, z + w2), c: ['#b8574a', '#c96a55', '#a34c46', '#d27c62'][Math.floor(kit.rand() * 4)] });
            y += h;
          }
          z += w2;
        }
        x += w;
      }
      kit.boxes(grains, { metal: 0.35, rough: 0.45, edge: 0.25, glow: t.color('#ff5a2c').mul(on).mul(0.12) });
      thing.draw(kit);
      const flow = kit.carriers([[0, -s * 0.8, s * 0.5, X * 2, s * 1.2, s * 0.5]], 70, { size: s, color: holes ? '#ffb27a' : '#66f0ff' });
      const volts = gateControl('the channel', node.volts, holes);
      return {
        controls: volts.controls,
        update(dt, time) {
          const { charge, current } = volts.step(dt, time);
          on.value = charge;
          flow.density.value = Math.sqrt(current);
          flow.phase.value += dt * (0.15 + 0.4 * Math.sqrt(current));
        },
      };
    },
  };
};
