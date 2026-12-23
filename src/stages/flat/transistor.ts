import { tsl as t } from '../../engine/kit';
import type { Part, StageDef } from '../../engine/types';
import { familiar } from '../familiar';
import { gateControl } from '../gate-control';
import type { Slot } from '../nodes';
import { dims, EDGE_FROM, hit, INK, len, span } from './dims';

/** A flat transistor, cut through the middle so the layers show. */
export const makeFlatTransistor = (slot: Slot): StageDef => {
  const { node } = slot;
  const d = dims(node);
  const { f, v, L, G, SP } = d;
  const X = G * 1.12;
  const holes = f.logic === 'pmos';
  const next = node.gateLength >= EDGE_FROM ? `${slot.chip}/edge` : `${slot.chip}/slice`;
  const carrier = holes ? 'holes, which are missing electrons' : 'electrons';
  const metal = f.metal === 'copper' ? INK.copper : INK.aluminium;
  const gate = span(-L, L, d.oxide, d.gate, -d.deep, 0);
  const sd = (s: 1 | -1) => span(Math.min(s * SP, s * d.edge), Math.max(s * SP, s * d.edge), -d.junction, 0, -d.deep, 0);
  const contact = (s: 1 | -1) => span(s * (G / 2) - d.plug / 2, s * (G / 2) + d.plug / 2, 0, d.m0, -d.deep * 0.7, -d.deep * 0.12);
  const thing = familiar((d.size * 1e-9), 1e-9, [-G * 0.25, d.m1 * 0.02, G * 0.42]);
  const count = Math.round((313 * node.gateLength ** 2 * 2.5) / 1e6);
  const parts: Part[] = [
    { id: 'gate', name: 'Gate', toggles: 'pulse', boxes: [hit(gate)], note: `${f.highK ? 'Metal. Its predecessors were silicon, which is why this part is still often called “poly”.' : 'Made of silicon too, but as a mass of small crystals, doped so heavily that it conducts like a metal.'} Its voltage decides whether ${carrier}, can cross below. Click to make it switch by itself.`.replace('electrons,', 'electrons') },
    { id: 'channel', name: 'Channel', enter: next, boxes: [span(-L, L, -Math.max(d.tip, d.oxide * 2) * 1.2, 0, -d.deep * 0.25, 0)].map(hit), note: 'When the gate is on, a sheet of charge only a few nanometres deep gathers here, right against the glass, and joins the source to the drain. Go in to look at that surface.' },
    { id: 'oxide', name: 'Gate insulator', boxes: [hit(span(-L, L, 0, Math.max(d.oxide, d.gate * 0.04), -d.deep, 0))], note: f.highK ? 'Hafnium oxide over a few atoms of glass. Plain glass this effective would have been so thin that current leaked straight through it.' : f.oxide < 2 ? `Glass only ${f.oxide} nm thick, about ${Math.round(f.oxide / 0.3)} layers of molecules. Electrons can already tunnel through a film this thin, and going any thinner became impossible.` : 'Glass, grown by heating the silicon in oxygen. It blocks current but lets the gate’s electric field through.', facts: [['Thickness', `about ${f.highK ? 'as good as 1 nm of glass' : len(f.oxide)}`]] },
    { id: 'source', name: 'Source', boxes: [hit(sd(-1))], note: holes ? 'Silicon doped with boron. It carries positive charge: missing electrons, called holes.' : 'Silicon doped with phosphorus or arsenic, which gives it spare electrons. They start here.' },
    { id: 'drain', name: 'Drain', boxes: [hit(sd(1))], note: `Charge that crosses the channel is swept out here.${f.strained ? ' In the p-type transistors of this process the source and drain are silicon-germanium. Its atoms are slightly bigger, so it squeezes the channel, and squeezed silicon conducts better.' : ''}` },
    { id: 'field', name: 'Isolation', boxes: [hit(span(d.edge, X, f.isolation === 'grown' ? -d.iso * 0.55 : -d.iso, f.isolation === 'grown' ? d.iso * 0.45 : 0, -d.deep, 0))], note: f.isolation === 'grown' ? 'Thick glass grown out of the silicon itself, everywhere a transistor should not be. It swells as it grows, so it stands above the surface, and its edge creeps sideways and wastes space.' : 'A trench cut into the silicon and filled with glass. It takes much less room than the grown glass that came before it.' },
    { id: 'contact', name: 'Contact', boxes: [hit(contact(-1)), hit(contact(1))], note: node.nm >= 1000 ? 'Aluminium, run straight down onto the silicon through a hole in the glass.' : 'A plug of tungsten that carries current up to the first wires.' },
    ...(f.spacer ? [{ id: 'spacer', name: 'Spacer', boxes: [hit(span(L, SP, d.oxide, d.gate * 0.9, -d.deep, 0)), hit(span(-SP, -L, d.oxide, d.gate * 0.9, -d.deep, 0))], note: 'An insulating wall beside the gate. It holds the deep part of the source and drain back from the channel, so the field there is gentler.' }] : []),
    ...(f.silicide ? [{ id: 'silicide', name: 'Silicide', label: false, boxes: [hit(span(SP, d.edge, -d.junction * 0.12, d.junction * 0.04, -d.deep, 0))], note: `The surface of the silicon turned into a compound with ${f.silicide}, which carries current far better.` }] : []),
    ...(node.gateLength >= 1000 ? [{ id: 'patch', name: 'Modern transistors, to scale', boxes: [hit(span(-node.gateLength * 0.05, node.gateLength * 0.05, d.gate, d.gate * 1.12, -d.deep * 0.3 - node.gateLength * 0.1, -d.deep * 0.3))], note: `The yellow square is a tenth of this gate’s length on each side. At the density of 2 nm logic, about ${Math.max(1, Math.round((313 * node.gateLength ** 2) / 1e8)).toLocaleString('en-US')} transistors fit inside it, and about ${count.toLocaleString('en-US')} on a gate 2.5 times as wide as it is long.` }] : []),
    thing.part,
  ];
  return {
    id: `${slot.chip}/transistor`,
    parent: slot.parent,
    title: node.nm === 10000 ? 'A transistor you could nearly see' : `One ${node.label} transistor`,
    short: 'Transistor',
    unit: 1e-9,
    size: d.size,
    model: `flat-transistor:${node.id}`,
    anchor: slot.anchor,
    focus: [0, d.gate * 0.3, -d.deep * 0.2],
    yaw: 0.42,
    pitch: 0.42,
    backdrop: node.nm >= 1000 ? ['#4c5a22', '#141a07'] : ['#2b5a4c', '#071712'],
    mainChild: next,
    story: `Until 2012 every transistor in every chip was flat, like this one. The gate lies on top and controls the silicon only from above. That works well until the gate gets very short. Then current starts to leak underneath, out of its reach.${v > 1 ? ` Heights are stretched ${v} times here, because at true scale the layers would look like a flat sheet.` : ''} The dimensions are typical of ${node.label} chips of the time, not measured from this one.`,
    facts: [['Gate length', `about ${len(node.gateLength)}`], ['Gate length today', 'about 14 nm'], ['Gate insulator', f.highK ? 'hafnium oxide' : `${len(f.oxide)} of glass`], ['Supply', `${node.volts} V`]],
    parts,
    build(kit) {
      const charge = t.uniform(1);
      const doped = holes ? INK.p : INK.n;
      const floor = -Math.max(d.iso * 1.35, d.junction * 1.6, G * 0.22);
      kit.boxes([span(-X, X, floor, -Math.max(d.iso * 0.6, d.junction), -d.deep, 0), span(-L * 0.99, L * 0.99, -Math.max(d.iso * 0.6, d.junction), 0, -d.deep, 0)], { color: INK.body, metal: 0.4, rough: 0.5, edge: 0.15 });
      // Under the spacer the doping is shallow; past it, deep.
      const under = f.spacer ? [span(L * 0.86, SP, -d.tip, 0, -d.deep, 0), span(-SP, -L * 0.86, -d.tip, 0, -d.deep, 0), span(L * 0.99, SP, -Math.max(d.iso * 0.6, d.junction), -d.tip, -d.deep, 0, INK.body), span(-SP, -L * 0.99, -Math.max(d.iso * 0.6, d.junction), -d.tip, -d.deep, 0, INK.body)] : [];
      const lower = Math.max(d.iso * 0.6, d.junction);
      const beneath = lower > d.junction ? [span(SP, d.edge, -lower, -d.junction, -d.deep, 0, INK.body), span(-d.edge, -SP, -lower, -d.junction, -d.deep, 0, INK.body)] : [];
      kit.boxes([...[sd(1), sd(-1)].map((b) => ({ ...b, c: doped })), ...under.map((b) => ({ ...b, c: b.c ?? doped })), ...beneath], { metal: 0.3, rough: 0.45, edge: 0.2 });
      // Isolation, with the sloping edge that growing it leaves behind.
      const steps = f.isolation === 'grown' ? [0, 1, 2, 3].map((k) => 0.34 + k * 0.22) : [1];
      kit.boxes(
        [1, -1].flatMap((s) => steps.map((h, k) => {
          const w = (X - d.edge) / steps.length;
          const [a, b] = [d.edge + w * k, d.edge + w * (k + 1)];
          const [lo, hi] = f.isolation === 'grown' ? [-d.iso * 0.55 * h, d.iso * 0.45 * h] : [-d.iso, 0];
          return span(s > 0 ? a : -b, s > 0 ? b : -a, lo, hi, -d.deep, 0);
        })),
        { color: INK.glass, rough: 0.25, metal: 0.05, edge: 0.12 },
      );
      kit.boxes([1, -1].map((s) => span(s > 0 ? d.edge : -X, s > 0 ? X : -d.edge, floor * 0.9, f.isolation === 'grown' ? -d.iso * 0.52 : -d.iso, -d.deep, -0.01 * G)), { color: INK.body, metal: 0.4, rough: 0.5, edge: 0 });

      kit.boxes([span(-L, L, 0, d.oxide, -d.deep, 0)], { color: f.highK ? '#ffcf5a' : '#d8f0ff', rough: 0.1, edge: 0, glow: t.color(f.highK ? '#ffcf5a' : '#cfeaff').mul(0.25) });
      kit.boxes([gate], { color: f.highK ? INK.metalGate : INK.gate, metal: f.highK ? 0.8 : 0.35, rough: 0.42, edge: 0.3, glow: t.color(f.highK ? '#a95bff' : '#ff5a2c').mul(charge).mul(0.4) });
      if (f.silicide) {
        const h = d.junction * 0.12;
        kit.boxes([span(SP, d.edge, -h * 0.6, h * 0.4, -d.deep, 0.002 * G), span(-d.edge, -SP, -h * 0.6, h * 0.4, -d.deep, 0.002 * G), ...(f.highK ? [] : [span(-L, L, d.gate, d.gate + h, -d.deep, 0)])], { color: INK.silicide, metal: 0.8, rough: 0.4, edge: 0 });
      }
      if (f.spacer) {
        // Rounded off by the etch that shapes them, drawn as three steps.
        const wall = [1, 0.72, 0.4].flatMap((w, k) => {
          const [y0, y1] = [d.oxide * 0.5 + k * d.gate * 0.32, d.oxide * 0.5 + (k + 1) * d.gate * 0.32];
          return [span(L, L + f.spacer * w, y0, y1, -d.deep, 0), span(-L - f.spacer * w, -L, y0, y1, -d.deep, 0)];
        });
        kit.boxes(wall, { color: INK.spacer, rough: 0.5, edge: 0.1 });
      }
      const plugColor = node.nm >= 1000 ? INK.aluminium : INK.tungsten;
      kit.boxes([contact(1), contact(-1)], { color: plugColor, metal: 0.9, rough: 0.35, edge: 0.2 });
      const strap = Math.max(d.plug * 1.5, G * 0.3);
      kit.boxes([1, -1].map((s) => span(s * (G / 2 + strap * 0.15) - strap / 2, s * (G / 2 + strap * 0.15) + strap / 2, d.m0, d.m1, -d.deep, -d.deep * 0.04)), { color: metal, metal: 0.95, rough: 0.28, edge: 0.2 });
      if (node.gateLength >= 1000) kit.boxes([span(-node.gateLength * 0.05, node.gateLength * 0.05, d.gate, d.gate * 1.06, -d.deep * 0.3 - node.gateLength * 0.1, -d.deep * 0.3)], { color: '#ffd24a', glow: t.color('#ffd24a').mul(1.2) });
      thing.draw(kit);

      const color = holes ? '#ffb27a' : '#66f0ff';
      const s = G * 0.012;
      const flow = kit.carriers([[0, -s * 1.2, s * 0.6, G * 1.05, s * 1.4, s * 0.6]], 70, { size: s, color, reverse: false });
      const volts = gateControl('the channel', node.volts, holes);
      return {
        controls: volts.controls,
        update(dt, time) {
          const { charge: q, current: i } = volts.step(dt, time);
          charge.value = q;
          flow.density.value = Math.sqrt(i);
          flow.phase.value += dt * (0.2 + 0.5 * Math.sqrt(i));
        },
      };
    },
  };
};
