import * as THREE from 'three/webgpu';
import { hash21, iridescence, resolvable, tsl as t } from '../engine/kit';
import type { RangeControl, StageDef, ToggleControl, Vec3 } from '../engine/types';
import { flaws, FLAWS, planWafer, RADIUS } from './wafer-plan';

/** Where the wafer lies on the big table, left of the bench. */
export const WAFER_AT: Vec3 = [-440, 0, 120];
const THICK = 0.775;
const MELT = 62;
const INGOT = 210;
const REST = 4;
const MOST = 3000;

/** `time` is how long each step takes to act out, in seconds. */
const STEPS = [
  { id: 'pull', name: 'Pull a crystal out of melted silicon', time: 12, text: 'Sand is refined until all but about one atom in a billion is silicon, then melted at more than 1,400 °C. A small seed crystal touches the surface and is drawn up slowly, turning. Atoms freeze onto it in the same pattern, so the whole block is one crystal. It rises only a few centimetres an hour. Real blocks grow up to 2 m long.' },
  { id: 'saw', name: 'Slice it', time: 7, text: 'A web of thin wire, running through the block with fine grit, cuts it into discs about 0.8 mm thick. The gaps are drawn wider than they are.' },
  { id: 'polish', name: 'Polish it', time: 7, text: 'Each disc is pressed onto a turning pad wet with fine grit, until the surface is smooth to within an atom or so. From here on it is called a wafer.' },
  { id: 'print', name: 'Print one layer', time: 18, text: 'A machine projects the pattern onto one small patch, moves the wafer, and does the next. The light is a narrow slit that sweeps along each patch. The best machines print up to 200 wafers an hour, which is 18 seconds each, so this is about their real speed.' },
  { id: 'build', name: 'Repeat for three months', time: 9, text: 'Print, cut, fill, polish, and again. The wafer goes round this loop dozens of times, through hundreds of steps, and every chip on it is built at the same moment.' },
  { id: 'test', name: 'Test every chip', time: 9, text: 'Fine needles touch each chip in turn and run it. A single speck of dust in the wrong place is enough to spoil one. Red chips failed. Many real ones are saved by switching the broken part off.' },
  { id: 'dice', name: 'Cut them apart', time: 6, text: 'A diamond blade or a laser runs along the lanes between the chips. The wafer sits on sticky tape, which is then stretched to part them.' },
  { id: 'done', name: 'Pick the good ones', time: 6, text: 'The working chips are lifted off to be put in packages. The bigger the chip, the fewer fit, and the more likely each is to have been hit. Change the size to see.' },
] as const;
const at = (id: (typeof STEPS)[number]['id']) => STEPS.findIndex((s) => s.id === id);
const [PULL, SAW, POLISH, PRINT, BUILD, TEST, DICE, DONE] = (['pull', 'saw', 'polish', 'print', 'build', 'test', 'dice', 'done'] as const).map(at);

/** From a crystal to loose chips. */
export const wafer: StageDef = {
  id: 'wafer',
  parent: 'archive',
  title: 'From sand to chips',
  short: 'A wafer',
  unit: 1e-3,
  size: 620,
  anchor: WAFER_AT,
  focus: [20, 62, 40],
  yaw: 0.3,
  pitch: 0.62,
  backdrop: ['#7a3d1a', '#1f0d05'],
  story: 'Every chip starts as part of a disc of pure silicon, together with hundreds of others.',
  facts: [['Wafer', '300 mm across, 0.775 mm thick'], ['Flaws assumed', `${FLAWS} per cm²`]],
  parts: [
    { id: 'ingot', name: 'Silicon crystal', boxes: [[0, MELT + INGOT / 2, 0, 300, INGOT, 300]], note: 'One unbroken crystal, 300 mm across. The same atomic pattern runs from end to end.' },
    { id: 'melt', name: 'Melted silicon', boxes: [[0, 32, 0, 480, 64, 480]], note: 'Held in a bowl of quartz. A little oxygen from the bowl dissolves into the crystal and makes it stronger.' },
    { id: 'disc', name: 'Wafer', boxes: [[0, REST, 0, 300, 3, 300]], note: 'Larger wafers carry more chips for nearly the same work, so they have grown from 25 mm in 1960 to 300 mm since about 2000.' },
    { id: 'pencil', name: 'Pencil', companion: true, boxes: [[40, 3.5, 268, 190, 7, 7]], note: 'A new pencil, 19 cm long, for scale.' },
  ],
  build(kit) {
    kit.mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), { color: '#33302f', rough: 0.75, shadow: false });

    // ---- crystal and bowl ----
    const lift = t.uniform(0);
    const bowl = kit.group(() => {
      kit.mesh(new THREE.LatheGeometry([[0, 0.5], [205, 0.5], [240, 30], [240, 92], [222, 92], [222, 40]].map(([x, y]) => new THREE.Vector2(x, y)), 96), { color: '#6f7078', rough: 0.8 });
      const p = t.positionLocal;
      const swirl = t.sin(t.length(p.xz).mul(0.09).sub(kit.time.mul(1.3))).mul(0.12).add(0.88);
      kit.mesh(new THREE.CylinderGeometry(222, 222, 1, 96), { color: '#ff8a3a', rough: 0.25, glow: t.color('#ff6a1e').mul(swirl).mul(1.15), shadow: false }, [0, MELT, 0]);
    });
    const profile = [[0, INGOT + 34], [4, INGOT + 34], [5, INGOT + 26], [150, INGOT - 30], [150, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
    const crystal = kit.group(() => {
      // Hottest where it has only just frozen.
      const hot = t.exp(t.positionLocal.y.add(lift).negate().div(42)).clamp(0, 1);
      kit.mesh(new THREE.LatheGeometry(profile, 96), { color: '#8a93a6', metal: 0.8, rough: 0.28, glow: t.color('#ff5a1a').mul(hot).mul(1.2) });
      kit.mesh(new THREE.CylinderGeometry(4, 4, 400, 16), { color: '#c9ced8', metal: 0.8, rough: 0.3 }, [0, INGOT + 230, 0]);
    });

    // ---- slices ----
    const SLICES = 16;
    const plain = { color: '#9aa3b8', metal: 0.85, rough: 0.18, shade: (b: any) => t.mix(b, iridescence(t.positionLocal.x.mul(0.0016)), 0.1) };
    const slices = Array.from({ length: SLICES }, () => kit.group(() => kit.mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, THICK, 96), plain)));
    const block = kit.group(() => kit.mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, 1, 96), { color: '#8a93a6', metal: 0.8, rough: 0.35 }));
    const wires = kit.group(() => kit.rods(Array.from({ length: SLICES }, (_, i) => ({ a: [-230, i * 9, 0] as Vec3, b: [230, i * 9, 0] as Vec3, r: 0.5 })), { color: '#ffd98a', glow: t.color('#ffd98a').mul(0.5) }));

    // ---- polishing ----
    const pad = kit.group(() =>
      kit.mesh(new THREE.CylinderGeometry(236, 236, 3, 96), {
        color: '#39424f', rough: 0.9,
        shade: (b) => {
          const r = t.length(t.positionLocal.xz).div(12);
          return b.mul(t.smoothstep(0.06, 0.14, t.abs(t.fract(r).sub(0.5))).mul(0.45).add(0.55)).mul(t.step(0.02, t.abs(t.sin(t.atan(t.positionLocal.z, t.positionLocal.x).mul(3)))).mul(0.4).add(0.6));
        },
      }, [0, 1.5, 0]));
    const drip = kit.group(() => kit.packets(Array.from({ length: 24 }, () => ({ a: [175 + kit.rand() * 30, 190, kit.rand() * 40 - 20] as Vec3, b: [175 + kit.rand() * 30, 4, kit.rand() * 40 - 20] as Vec3, n: 2 })), { size: 4, speed: 150, color: '#d8e6f2', gain: 0.6 }));

    // ---- the wafer and its chips ----
    const disc = kit.group(() => kit.mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, THICK, 128), plain));
    // Every chip carries the same pattern, so it is drawn relative to the chip.
    const chips = kit.boxes(Array.from({ length: MOST }, () => ({ p: [0, 0, 0] as Vec3, s: [1, 1, 1] as Vec3, c: '#ffffff' })), {
      metal: 0.8, rough: 0.28, edge: 0.3,
      shade: (b) => {
        const g = t.positionGeometry.xz.add(0.5);
        const [coarse, fine] = [g.mul(t.vec2(4, 5)), g.mul(t.vec2(17, 23))];
        const v = hash21(t.floor(coarse)).sub(0.5).mul(resolvable(coarse)).mul(0.7).add(hash21(t.floor(fine)).sub(0.5).mul(resolvable(fine)).mul(0.4)).add(0.95);
        return t.mix(b, iridescence(t.positionLocal.x.add(t.positionLocal.z).mul(0.003)), 0.22).mul(v);
      },
    });
    const beam = kit.group(() => {
      // The slit of light, narrowing from the lens to the wafer.
      kit.mesh(new THREE.CylinderGeometry(24, 13, 170, 4, 1, true).rotateY(Math.PI / 4).scale(1.41, 1, 0.16), { color: '#c08cff', opacity: 0.4, glow: t.color('#a860ff').mul(0.9), shadow: false }, [0, 85, 0]);
      kit.mesh(new THREE.CylinderGeometry(46, 40, 60, 48), { color: '#c7ccd6', metal: 0.7, rough: 0.35 }, [0, 200, 0]);
    });
    const probe = kit.group(() => {
      kit.mesh(new THREE.CylinderGeometry(38, 38, 3, 48), { color: '#2f8f63', rough: 0.6 }, [0, 34, 0]);
      kit.rods(Array.from({ length: 12 }, (_, i) => ({ a: [Math.cos(i * 0.5236) * 15, 33, Math.sin(i * 0.5236) * 15] as Vec3, b: [Math.cos(i * 0.5236) * 2, 1, Math.sin(i * 0.5236) * 2] as Vec3, r: 0.5 })), { color: '#ffd98a', metal: 0.8, rough: 0.3 });
    });
    const blade = kit.group(() => kit.mesh(new THREE.CylinderGeometry(28, 28, 0.6, 64).rotateX(Math.PI / 2), { color: '#e6e9f0', metal: 0.9, rough: 0.2, shade: (b) => b.mul(t.step(0, t.sin(t.atan(t.positionLocal.y, t.positionLocal.x).mul(9))).mul(0.25).add(0.75)) }, [0, 26, 0]));

    kit.companion(() => {
      kit.mesh(new THREE.CylinderGeometry(3.5, 3.5, 175, 6).rotateZ(Math.PI / 2), { color: '#f0b429', rough: 0.5 }, [47.5, 3.5, 268]);
      kit.mesh(new THREE.ConeGeometry(3.5, 15, 6).rotateZ(Math.PI / 2), { color: '#e6c79c', rough: 0.7 }, [-47.5, 3.5, 268]);
    });

    // ---- controls ----
    const spots = flaws(kit.rand);
    let plan = planWafer(12, spots);
    let [q, clock, seen] = [0, 0, -1];
    /** What the chips were last drawn for, so a still picture costs nothing. */
    let drawn = '';
    const go = (v: number) => {
      step.value = v;
      clock = 0;
    };
    const step: RangeControl = { id: 'step', kind: 'range', label: 'Step', min: 0, max: STEPS.length - 1, step: 1, value: 0, format: (v) => `${v + 1} of ${STEPS.length}`, set: (v) => { go(v); auto.value = false; } };
    const side: RangeControl = {
      id: 'side', kind: 'range', label: 'Chip size', min: 5, max: 25, step: 1, value: 12, format: (v) => `${v} × ${v} mm`,
      set: (v) => {
        side.value = Math.round(v);
        plan = planWafer(side.value, spots);
        drawn = '';
      },
      readout: () => `${plan.dies.length.toLocaleString('en-US')} whole chips fit. ${plan.good.toLocaleString('en-US')} of them work, or ${Math.round((plan.good / plan.dies.length) * 100)}%.`,
    };
    const auto: ToggleControl = { id: 'auto', kind: 'toggle', label: 'Keep going', value: true, set: (v) => (auto.value = v) };

    const m = new THREE.Matrix4();
    const tint = new THREE.Color();
    const dim = chips.geometry.getAttribute('aDim') as THREE.InstancedBufferAttribute;
    const paint = [['#76809a'], ['#5f7fc4', '#c06a9a', '#4fae9a', '#d0a04a', '#7f6fd0', '#5a9fd8']].map((l) => l.map((c) => new THREE.Color(c)));
    const [bare, layers] = [paint[0][0], paint[1]];
    const [fine, broken] = [new THREE.Color('#5a9fd8'), new THREE.Color('#ff4a38')];
    const layChips = (s: number) => {
      const key = `${s}:${q.toFixed(4)}`;
      if (key === drawn) return;
      drawn = key;
      const { dies, fields } = plan;
      const ease = t01(q * 1.3);
      const spread = s > DICE ? 1.07 : s === DICE ? 1 + 0.07 * t01(q * 2.5 - 1.5) : 1;
      const layer = q * layers.length * 3;
      dies.forEach((k, i) => {
        const turn = i / dies.length;
        const up = s === DONE && !k.bad ? 60 * t01(q * 2.2 - turn) : 0;
        m.makeScale(side.value, s >= DICE ? THICK : THICK * 1.25, side.value).setPosition(k.x * spread, REST + up, k.z * spread);
        chips.setMatrixAt(i, m);
        dim.setXYZ(i, side.value, THICK, side.value);
        if (s === PRINT) tint.copy(k.field < q * fields.length ? layers[0] : bare);
        else if (s === BUILD) tint.copy(layers[Math.floor(layer) % layers.length]).lerp(layers[(Math.floor(layer) + 1) % layers.length], layer % 1).lerp(fine, ease ** 6);
        else tint.copy(k.bad && (s > TEST || turn < q) ? broken : fine);
        chips.setColorAt(i, tint);
      });
      chips.count = dies.length;
      chips.instanceMatrix.needsUpdate = dim.needsUpdate = true;
      chips.instanceColor!.needsUpdate = true;
    };

    return {
      controls: [step, auto, side],
      caption: () => ({ heading: STEPS[step.value].name, text: STEPS[step.value].text }),
      moves: (part) => (part.id === 'ingot' ? [0, lift.value, 0] : null),
      hides: (part) => (part.id === 'ingot' || part.id === 'melt' ? step.value !== PULL : part.id === 'disc' && step.value <= SAW),
      update(dt, time) {
        // Coming back after a while starts again.
        if (time - seen > 1 && auto.value) go(0);
        seen = time;
        clock += dt;
        const s = step.value;
        if (auto.value && clock > STEPS[s].time + 3) return go((s + 1) % STEPS.length);
        q = Math.min(1, clock / STEPS[s].time);

        crystal.visible = bowl.visible = s === PULL;
        const rise = (0.12 + 0.88 * q) * INGOT;
        lift.value = rise - INGOT;
        crystal.position.y = MELT + rise - INGOT;
        crystal.rotation.y = time * 0.5;

        block.visible = wires.visible = s === SAW;
        const cut = q * SLICES;
        block.scale.y = 110;
        block.position.y = 55;
        wires.position.set(0, 111, (1 - q) * 330 - 165);
        slices.forEach((g, i) => {
          g.visible = s === SAW;
          g.position.y = 111 + i * (THICK + 0.2) + i * 8 * t01(cut / 5 - i / 12);
        });

        pad.visible = drip.visible = s === POLISH;
        pad.rotation.y = time * 1.2;
        disc.visible = s >= POLISH && s < DICE;
        disc.position.set(s === POLISH ? Math.cos(time * 0.9) * 70 : 0, REST - (s === POLISH ? 0.4 : 0), s === POLISH ? Math.sin(time * 0.9) * 40 : 0);
        disc.rotation.y = s === POLISH ? time * 2 : 0;

        chips.visible = s >= PRINT;
        if (chips.visible) layChips(s);

        beam.visible = s === PRINT && q < 1;
        const f = q * plan.fields.length;
        const now = plan.fields[Math.min(plan.fields.length - 1, Math.floor(f))];
        beam.position.set(now.x, REST, now.z + (f % 1 - 0.5) * now.d * (Math.floor(f) % 2 ? -1 : 1));

        probe.visible = s === TEST && q < 1;
        const die = plan.dies[Math.min(plan.dies.length - 1, Math.floor(q * plan.dies.length))];
        probe.position.set(die.x, REST + 4 * Math.abs(Math.sin(q * Math.min(80, plan.dies.length) * Math.PI)), die.z);

        blade.visible = s === DICE && q < 0.6;
        const lanes = 12;
        const l = Math.min(0.999, q / 0.6) * lanes;
        blade.position.set(((l % 1) - 0.5) * 320 * (Math.floor(l) % 2 ? -1 : 1), REST - 2, (Math.floor(l) / (lanes - 1) - 0.5) * 270);
      },
    };
  },
};
/** Eases 0 to 1, and holds either side. */
const t01 = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
