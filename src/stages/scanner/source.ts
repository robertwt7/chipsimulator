import * as THREE from 'three/webgpu';
import { iridescence, tsl as t } from '../../engine/kit';
import type { StageDef, Vec3 } from '../../engine/types';
import { collectorAt, NARROW, PLASMA } from './optics';

/** The collector mirror around the plasma, opening toward +x, mm. */
export function bowl(): THREE.LatheGeometry {
  const N = 40;
  const [from, to] = [Math.PI - 0.13, 1.66];
  const inner = Array.from({ length: N + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / N;
    return new THREE.Vector2(Math.sin(a) * collectorAt(a), Math.cos(a) * collectorAt(a));
  });
  const outer = inner.map((p) => p.clone().multiplyScalar(1.07)).reverse();
  return new THREE.LatheGeometry([...inner, ...outer, inner[0]], 96).rotateZ(-Math.PI / 2) as THREE.LatheGeometry;
}
const FALL = 300;

/** Tin, laser and mirror. */
export const source: StageDef = {
  id: 'source',
  parent: 'scanner',
  title: 'Light from melted tin',
  short: 'Light source',
  unit: 1e-3,
  size: 1100,
  anchor: [PLASMA[0], PLASMA[1], 0],
  focus: [40, 0, 0],
  yaw: 0.72,
  pitch: 0.28,
  backdrop: ['#50234f', '#0f0612'],
  mainChild: 'droplet',
  story:
    'Tin melts easily and, when it gets hot enough, shines at just the right wavelength. So drops of it fall through this chamber at 70 m a second, and a laser hits every single one, 50,000 times a second. The mirror behind catches the light and sends it into the machine. It has to be replaced about once a year, because some of the tin ends up on it.',
  facts: [['Drops', '50,000 a second'], ['Speed of a drop', '70 m/s'], ['Light sent on', 'about 250 W'], ['Laser light turned into it', 'about 5%']],
  parts: [
    { id: 'plasma', name: 'Where the laser hits', enter: 'droplet', boxes: [[0, 0, 0, 40, 40, 40]], note: 'Every flash happens in this one spot, about a tenth of a millimetre across. Go in to see the drops, slowed down.' },
    { id: 'bowl', name: 'Collector mirror', boxes: [[-110, 0, 0, 190, 640, 640]], note: 'Curved so that all the light from the flash meets again at one point, 1.1 m away. More than a hundred thin layers of molybdenum and silicon each reflect a little, and together they reflect most of it.' },
    { id: 'nozzle', name: 'Drop maker', boxes: [[0, FALL + 45, 0, 70, 120, 70]], note: 'Melted tin is pushed through a hole finer than a hair and shaken, so that it breaks into even drops.' },
    { id: 'catch', name: 'Tin catcher', boxes: [[0, -FALL - 30, 0, 90, 60, 90]], note: 'Tin that is left over lands here.' },
    { id: 'gas', name: 'Thin hydrogen', boxes: [[230, 130, 0, 60, 60, 60]], note: 'A trace of hydrogen flows through. It joins with stray tin to make a gas, which is pumped away before it can settle on the mirror.' },
  ],
  build(kit) {
    kit.mesh(bowl(), {
      color: '#aab2cc', metal: 0.95, rough: 0.1,
      shade: (b) => t.mix(b, iridescence(t.length(t.positionLocal.yz).mul(0.0032)), 0.42),
    });
    kit.mesh(new THREE.CylinderGeometry(24, 30, 90, 32), { color: '#6a708a', metal: 0.6, rough: 0.35 }, [0, FALL + 60, 0]);
    kit.mesh(new THREE.ConeGeometry(14, 34, 24).rotateX(Math.PI), { color: '#c9ced8', metal: 0.8, rough: 0.25 }, [0, FALL, 0]);
    kit.mesh(new THREE.CylinderGeometry(44, 32, 60, 32, 1, true), { color: '#6a708a', metal: 0.6, rough: 0.35 }, [0, -FALL - 30, 0]);
    // The laser comes through a hole in the middle of the mirror.
    kit.rods([{ a: [-420, 0, 0], b: [0, 0, 0], r: 5 }], { color: '#7a1a10', glow: t.color('#ff4a2a').mul(1.5) });
    kit.packets([{ a: [-420, 0, 0], b: [0, 0, 0], n: 5 }], { size: 13, speed: 420, color: '#ff8a5a', gain: 2 });
    // Drops, drawn far larger than they are.
    kit.packets([{ a: [0, FALL - 16, 0], b: [0, 6, 0], n: 13 }], { size: 6, speed: 95, color: '#dfe6f2', gain: 0.8 });
    kit.packets([{ a: [0, -6, 0], b: [0, -FALL, 0], n: 7 }], { size: 3.5, speed: 95, color: '#dfe6f2', gain: 0.45 });
    kit.balls([{ p: [0, 0, 0], r: 11, c: '#ffffff' }], { glow: t.color('#d9c2ff').mul(4), shadow: false, detail: 4 });
    // Light goes out to the mirror, and from there to the narrow point.
    const far = (NARROW[0] - PLASMA[0]) * 1000;
    const rays: { out: Vec3; end: Vec3 }[] = [];
    for (const a of [2.7, 2.35, 2, 1.72])
      for (let k = 0; k < 7; k++) {
        const r = collectorAt(a);
        const w = (k / 7) * Math.PI * 2 + a;
        rays.push({ out: [Math.cos(a) * r, Math.sin(a) * r * Math.cos(w), Math.sin(a) * r * Math.sin(w)], end: [far, 0, 0] });
      }
    kit.packets(rays.map((r) => ({ a: [0, 0, 0] as Vec3, b: r.out, n: 2 })), { size: 6, speed: 260, color: '#b48cff', gain: 2 });
    kit.packets(rays.map((r) => ({ a: r.out, b: r.end, n: 7 })), { size: 6, speed: 260, color: '#b48cff', gain: 2 });
    kit.rods(rays.filter((_, i) => i % 2 === 0).map((r) => ({ a: r.out, b: r.end, r: 0.8 })), { color: '#2a2240', glow: t.color('#b48cff').mul(0.4) });
  },
};
