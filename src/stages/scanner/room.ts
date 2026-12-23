import * as THREE from 'three/webgpu';
import { lines, tsl as t } from '../../engine/kit';
import type { BoxItem } from '../../engine/kit';
import type { StageDef, Vec3 } from '../../engine/types';
import { TABLE } from '../archive';
import { HIGH, MACHINE_AT, TABLE_AT } from './place';

const [LONG, TALL, DEEP] = [10, 3.4, 3];
const RAIL = 4.3;
const CEILING = 5;

const mm = (v: number) => v / 1000;
const table = { x: TABLE_AT[0] + mm(TABLE.x0 + TABLE.x1) / 2, z: TABLE_AT[2] + mm(TABLE.z0 + TABLE.z1) / 2, w: mm(TABLE.x1 - TABLE.x0), d: mm(TABLE.z1 - TABLE.z0) };

/** The outermost view: the table of chips beside the machine that prints them. */
export const room: StageDef = {
  id: 'cleanroom',
  parent: null,
  title: 'Where chips are printed',
  short: 'Cleanroom',
  unit: 1,
  size: 15,
  anchor: [0, 0, 0],
  focus: [0, 1.3, 0],
  yaw: 0.42,
  pitch: 0.36,
  backdrop: ['#a07a1c', '#2e2006'],
  mainChild: 'archive',
  linger: 0.4,
  story:
    'The finest layers of new chips are printed by machines like this one, about 10 m long and 180 tonnes. The air is filtered until it holds almost no dust, and people wear suits to keep their own in. The light is yellow because the coating that takes the picture would react to blue. The table with every chip stands beside the machine for scale, though nobody would really put one here.',
  facts: [['Machine', 'about 10 m long, 180 tonnes'], ['Parts in it', 'about 100,000'], ['Companies that make them', '1']],
  parts: [
    { id: 'table', name: 'Every chip', enter: 'archive', boxes: [[table.x, HIGH / 2, table.z, table.w, HIGH + 0.02, table.d]], note: 'The table with all the chips in this collection, at true size. Go in to pick one.' },
    { id: 'machine', name: 'Printing machine', enter: 'scanner', boxes: [[MACHINE_AT[0], TALL / 2, MACHINE_AT[2], LONG, TALL, DEEP]], note: 'It prints patterns with extreme ultraviolet light, which is absorbed by air and by glass. So it works in a vacuum, with mirrors for lenses. Go in to see it opened.' },
    { id: 'pods', name: 'Wafer carriers', boxes: [[-5.2, RAIL - 0.3, 0.6, 4, 0.8, 0.6]], note: 'Closed boxes that hold up to 25 wafers each. They hang from rails and find their own way from machine to machine, so wafers never meet the air of the room.' },
    { id: 'person', name: 'A person, 1.75 m', companion: true, boxes: [[-0.6, 0.88, 1.35, 0.6, 1.76, 0.5]], note: 'Hood, mask, gloves and boots. People shed skin and hair all day, and one flake is enough to ruin a chip.' },
  ],
  build(kit) {
    kit.mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), {
      color: '#cdbf96', rough: 0.55, shadow: false,
      // Raised floor tiles with holes: air is blown down from the ceiling and out through the floor.
      shade: (b) => {
        const p = t.positionLocal.xz;
        const hole = t.length(t.fract(p.mul(12)).sub(0.5));
        const fine = t.smoothstep(26, 9, t.length(p));
        return b.mul(t.max(lines(p.x.div(0.6), 0.012), lines(p.y.div(0.6), 0.012)).mul(-0.4).add(1)).mul(t.oneMinus(t.smoothstep(0.3, 0.2, hole).mul(0.22).mul(fine)));
      },
    });
    const [mx, , mz] = MACHINE_AT;
    const front = mz + DEEP / 2;
    const left = mx - LONG / 2;
    // ---- the machine, in its panels ----
    const shell: BoxItem[] = [
      { p: [mx, 0.12, mz], s: [LONG - 0.1, 0.24, DEEP - 0.1], c: '#5c6068' },
      { p: [left + 1.7, 1.55, mz], s: [3.4, 2.62, DEEP - 0.2], c: '#d9dce2' },
      { p: [left + 5.35, 1.82, mz], s: [3.9, 3.16, DEEP], c: '#eceef2' },
      { p: [left + 8.65, 1.5, mz], s: [2.7, 2.52, DEEP - 0.3], c: '#d9dce2' },
    ];
    kit.boxes(shell, { rough: 0.38, metal: 0.15, edge: 0.4 });
    const panels: BoxItem[] = [];
    const put = (x0: number, x1: number, y0: number, y1: number, z: number, n: number, c: string) => {
      for (let i = 0; i < n; i++) panels.push({ p: [x0 + ((i + 0.5) * (x1 - x0)) / n, (y0 + y1) / 2, z], s: [(x1 - x0) / n - 0.05, y1 - y0, 0.04], c });
    };
    put(left + 0.1, left + 3.3, 0.4, 2.7, front - 0.1, 4, '#f3f4f7');
    put(left + 3.5, left + 7.2, 0.4, 2.35, front, 4, '#ffffff');
    put(left + 3.5, left + 7.2, 2.45, 3.25, front, 2, '#26303f');
    put(left + 7.4, left + 9.9, 0.4, 2.6, front - 0.15, 3, '#f3f4f7');
    kit.boxes(panels, { rough: 0.3, metal: 0.1, edge: 0.35 });
    // Status lights, and the hatches where carriers land.
    kit.boxes([0, 1, 2].map((i) => ({ p: [left + 7.85 + i * 0.8, 1.15, front - 0.05] as Vec3, s: [0.5, 0.42, 0.24] as Vec3, c: '#39424f' })), { rough: 0.4, edge: 0.5 });
    kit.boxes([[left + 5.35, 3.34, 3.7], [left + 1.7, 2.8, 3.2]].map(([x, h, w]) => ({ p: [x, h, front - 0.06] as Vec3, s: [w, 0.05, 0.05] as Vec3 })), { color: '#49b6ff', glow: t.color('#49b6ff').mul(1.1), edge: 0 });

    // ---- the table ----
    kit.boxes([{ p: [table.x, HIGH - 0.058, table.z], s: [table.w - 0.004, 0.05, table.d - 0.004], c: '#6d5637' }, ...[-1, 1].flatMap((a) => [-1, 1].map((b): BoxItem => ({ p: [table.x + a * (table.w / 2 - 0.06), HIGH / 2 - 0.04, table.z + b * (table.d / 2 - 0.06)], s: [0.07, HIGH - 0.08, 0.07], c: '#4a3a26' })))], { rough: 0.6, edge: 0.25 });
    // What the table holds, too small to make out from here. All of it is lower than the real table top, which covers it on the way in.
    const [tx, , tz] = TABLE_AT;
    const top = HIGH - 0.032;
    kit.boxes([{ p: [tx, top, tz], s: [0.215, 0.006, 0.215], c: '#b98a4a' }, ...Array.from({ length: 9 }, (_, i): BoxItem => ({ p: [table.x, top, tz + mm(TABLE.z0) + 0.1 + i * 0.09], s: [table.w - 0.3, 0.003, 0.05], c: i % 2 ? '#4a4632' : '#3f4a48' }))], { metal: 0.6, rough: 0.35, edge: 0.2 });
    kit.mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.004, 64), { color: '#7ea6d8', metal: 0.85, rough: 0.2 }, [tx - 0.44, top, tz + 0.12]);

    // ---- carriers on their rail ----
    kit.boxes([-0.16, 0.16].map((z) => ({ p: [mx, RAIL, 0.6 + z] as Vec3, s: [16, 0.08, 0.06] as Vec3 })), { color: '#9aa0ab', metal: 0.6, rough: 0.35, edge: 0.2 });
    kit.boxes(Array.from({ length: 6 }, (_, i) => ({ p: [mx - 6.5 + i * 2.6, (RAIL + CEILING) / 2, 0.6] as Vec3, s: [0.04, CEILING - RAIL, 0.04] as Vec3 })), { color: '#9aa0ab', metal: 0.6, rough: 0.35, edge: 0 });
    const pods = [0, 1, 2].map(() => {
      let box!: THREE.Group;
      let straps!: THREE.Group;
      const all = kit.group(() => {
        kit.boxes([{ p: [0, -0.12, 0], s: [0.5, 0.18, 0.42], c: '#e9ebef' }], { rough: 0.35, edge: 0.3 });
        box = kit.group(() => {
          kit.boxes([{ p: [0, 0, 0], s: [0.42, 0.32, 0.36], c: '#e07b28' }, { p: [0, 0.2, 0], s: [0.2, 0.06, 0.2], c: '#39424f' }], { rough: 0.35, edge: 0.4 });
        });
        straps = kit.group(() => kit.boxes([-0.08, 0.08].map((x) => ({ p: [x, -0.5, 0] as Vec3, s: [0.02, 1, 0.03] as Vec3 })), { color: '#39424f', edge: 0 }));
      });
      return { all, box, straps };
    });

    // ---- lamps ----
    kit.boxes([-4, 0, 4].map((x) => ({ p: [x, CEILING, 2.4] as Vec3, s: [2.4, 0.05, 0.3] as Vec3 })), { color: '#ffe08a', glow: t.color('#ffd35a').mul(1.2), edge: 0, shadow: false });

    kit.companion(() => {
      const [x, z] = [-0.6, 1.35];
      const suit = { color: '#f4f6fa', rough: 0.8 };
      const limb = (a: Vec3, b: Vec3, r: number) => {
        const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
        const g = new THREE.CapsuleGeometry(r, d.length(), 6, 14);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
        kit.mesh(g, suit, [x + (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + (a[2] + b[2]) / 2]);
      };
      for (const s of [-1, 1]) {
        limb([s * 0.1, 0.09, 0], [s * 0.09, 0.85, 0], 0.085);
        limb([s * 0.1, 0.05, 0], [s * 0.1, 0.05, 0.1], 0.055);
        limb([s * 0.22, 1.36, 0], [s * 0.27, 0.92, 0.08], 0.055);
      }
      limb([0, 0.95, 0], [0, 1.3, 0], 0.17);
      kit.mesh(new THREE.SphereGeometry(0.125, 24, 18).scale(1, 1.16, 1.05), suit, [x, 1.61, z]);
      kit.mesh(new THREE.SphereGeometry(0.085, 20, 14).scale(1.05, 0.5, 0.7), { color: '#4a3a30', rough: 0.4 }, [x, 1.64, z + 0.085]);
    });

    return {
      update(_dt, time) {
        pods.forEach(({ all, box, straps }, i) => {
          // Travel, stop over the hatch, lower, lift, go on.
          const k = (time / 26 + i / 3) % 1;
          const stop = left + 8.65 + (i - 1) * 0.8;
          const from = mx - 8;
          const x = k < 0.5 ? from + (stop - from) * ease(k / 0.5) : k < 0.85 ? stop : stop + (mx + 8 - stop) * ease((k - 0.85) / 0.15) ** 2;
          const down = k < 0.5 || k > 0.85 ? 0 : k < 0.62 ? ease((k - 0.5) / 0.12) : k > 0.73 ? 1 - ease((k - 0.73) / 0.12) : 1;
          all.position.set(x, RAIL, 0.6);
          box.position.y = -0.4 - down * 2.35;
          straps.scale.y = Math.max(0.01, down * 2.35);
          straps.position.y = -0.2;
          straps.visible = down > 0.01;
        });
      },
    };
  },
};
const ease = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
