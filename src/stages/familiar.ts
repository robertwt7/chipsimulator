import * as THREE from 'three/webgpu';
import { tsl as t } from '../engine/kit';
import type { Kit } from '../engine/kit';
import type { Part, Vec3 } from '../engine/types';
import { dna } from './shared';

interface Thing {
  id: string;
  name: string;
  note: string;
  /** Extent in metres: x, y, z. */
  size: Vec3;
  /** `u` is stage units per metre; `at` is the object's centre. */
  draw: (kit: Kit, at: Vec3, u: number) => void;
}

const THINGS: Record<'dna' | 'virus' | 'bacterium' | 'redcell' | 'hair', Thing> = {
  dna: {
    id: 'dna', name: 'DNA strand', note: 'The double helix is 2 nm wide.', size: [76e-9, 2.2e-9, 2.2e-9],
    draw: (kit, at, u) => dna(kit, at, 76e-9 * u, 'x'),
  },
  virus: {
    id: 'virus', name: 'Coronavirus', note: 'About 100 nm across.', size: [124e-9, 124e-9, 124e-9],
    draw(kit, c, u) {
      const s = u * 1e-9;
      const spikes = [];
      const tips = [];
      for (let i = 0; i < 60; i++) {
        const v = 1 - (2 * (i + 0.5)) / 60;
        const a = i * 2.39996;
        const r = Math.sqrt(1 - v * v);
        const d: Vec3 = [r * Math.cos(a), v, r * Math.sin(a)];
        const at = (k: number): Vec3 => [c[0] + d[0] * k * s, c[1] + d[1] * k * s, c[2] + d[2] * k * s];
        spikes.push({ a: at(42), b: at(58), r: 1.8 * s, c: '#ff9a8a' });
        tips.push({ p: at(59), r: 5 * s, c: '#ff6b5e' });
      }
      kit.balls([{ p: c, r: 44 * s, c: '#8fa8a0' }], { detail: 8, rough: 0.8 });
      kit.rods(spikes);
      kit.balls(tips, { detail: 2 });
    },
  },
  bacterium: {
    id: 'bacterium', name: 'Gut bacterium', note: 'E. coli, about 2 µm long and 1 µm wide.', size: [2e-6, 1e-6, 1e-6],
    draw(kit, at, u) {
      kit.mesh(new THREE.CapsuleGeometry(0.5e-6 * u, 1e-6 * u, 12, 32).rotateZ(Math.PI / 2), { color: '#8fc45a', rough: 0.55, glow: t.color('#8fc45a').mul(0.06) }, at);
    },
  },
  redcell: {
    id: 'rbc', name: 'Red blood cell', note: 'About 7.5 µm across.', size: [7.5e-6, 2.1e-6, 7.5e-6],
    draw(kit, at, u) {
      // Biconcave disc, 7.5 µm across and 2 µm at the rim.
      const s = u * 1e-6;
      const prof: THREE.Vector2[] = [];
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI;
        const r = Math.sin(a) * 3.75;
        const q = (r / 3.75) ** 2;
        const y = 0.5 * Math.sqrt(Math.max(0, 1 - q)) * (0.81 + 7.83 * q - 4.39 * q * q) * 0.72;
        prof.push(new THREE.Vector2(Math.max(r, 1e-4) * s, (a < Math.PI / 2 ? -y : y) * s));
      }
      kit.mesh(new THREE.LatheGeometry(prof, 64), { color: '#c8202f', rough: 0.4, glow: t.color('#c8202f').mul(0.08) }, at);
    },
  },
  hair: {
    id: 'hair', name: 'Human hair', note: 'A typical hair is about 0.08 mm thick.', size: [6e-4, 8e-5, 8e-5],
    draw(kit, at, u) {
      const h = 3e-4 * u;
      kit.rods([{ a: [at[0] - h, at[1], at[2]], b: [at[0] + h, at[1], at[2]], r: 4e-5 * u, c: '#5a3a24' }], { rough: 0.6 });
    },
  },
};

/**
 * A familiar object that suits a view `width` metres across, resting on the point `floor`.
 * Returns the part to list and the function that draws it inside `kit.companion`.
 */
export function familiar(width: number, unit: number, [x, y, z]: Vec3, extra = ''): { part: Part; draw: (kit: Kit) => void } {
  const it = THINGS[width < 1.7e-7 ? 'dna' : width < 5e-6 ? 'virus' : width < 4e-5 ? 'bacterium' : width < 3e-4 ? 'redcell' : 'hair'];
  const u = 1 / unit;
  const s = it.size.map((v) => v * u) as Vec3;
  const at: Vec3 = [x, y + s[1] / 2, z];
  return {
    part: { id: it.id, name: it.name, companion: true, boxes: [[...at, ...s]], note: it.note + (extra ? ` ${extra}` : '') },
    draw: (kit) => kit.companion(() => it.draw(kit, at, u)),
  };
}
