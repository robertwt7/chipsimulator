// Trains the 640 weights of src/stages/matrix/systolic.ts: node scripts/digits/train.mjs <output file>
import { writeFileSync } from 'node:fs';
const G = [
"..####.. .##..##. ##....## ##....## ##....## ##....## .##..##. ..####..",
"...##... ..###... .####... ...##... ...##... ...##... ...##... .######.",
".#####.. ##...##. .....##. ....##.. ...##... ..##.... .##..... #######.",
".#####.. ##...##. .....##. ..####.. .....##. .....##. ##...##. .#####..",
"....##.. ...###.. ..####.. .##.##.. ##..##.. #######. ....##.. ....##..",
"#######. ##...... ##...... ######.. .....##. .....##. ##...##. .#####..",
"..####.. .##..... ##...... ######.. ##...##. ##...##. ##...##. .#####..",
"#######. .....##. ....##.. ....##.. ...##... ...##... ..##.... ..##....",
".#####.. ##...##. ##...##. .#####.. ##...##. ##...##. ##...##. .#####..",
".#####.. ##...##. ##...##. ##...##. .######. .....##. ....##.. .####..."];
const X0 = G.map((g) => [...g.replace(/ /g, '')].map((c) => +(c === '#')));
if (X0.some((x) => x.length !== 64)) throw new Error('shape');
let s = 1; const R = () => { s = (s + 0x6d2b79f5) | 0; let q = Math.imul(s ^ (s >>> 15), 1 | s); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 2 ** 32; };
const noisy = (x, p) => x.map((v) => (R() < p ? 1 - v : v));
const shift = (x, dx, dy) => x.map((_, i) => { const a = (i & 7) - dx, b = (i >> 3) - dy; return a < 0 || a > 7 || b < 0 || b > 7 ? 0 : x[b * 8 + a]; });
const W = X0.map(() => new Float64Array(64));
const dot = (w, x) => { let t = 0; for (let i = 0; i < 64; i++) t += w[i] * x[i]; return t; };
for (let n = 0; n < 500000; n++) {
  const y = Math.floor(R() * 10); let x = X0[y];
  if (R() < 0.5) x = shift(x, Math.floor(R() * 3) - 1, Math.floor(R() * 3) - 1);
  x = noisy(x, R() * 0.25);
  const z = W.map((w) => dot(w, x)), m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b);
  const lr = 0.02 * (1 - n / 500000) + 0.0005;
  W.forEach((w, k) => { const g = e[k] / t - +(k === y); for (let i = 0; i < 64; i++) w[i] -= lr * (g * x[i] + 2e-3 * w[i]); });
}
const top = Math.max(...W.flatMap((w) => [...w].map(Math.abs)));
const Q = W.map((w) => [...w].map((v) => Math.round((v / top) * 127)));
const guess = (x) => { const z = Q.map((w) => dot(w, x)); return z.indexOf(Math.max(...z)); };
for (const p of [0, 0.05, 0.1, 0.15, 0.2]) { let ok = 0; for (let i = 0; i < 20000; i++) ok += +(guess(noisy(X0[i % 10], p)) === i % 10); console.log('noise', p, ok / 20000); }
let one = 0, all = 0; X0.forEach((x, y) => { for (let i = 0; i < 64; i++) { all++; one += +(guess(x.map((v, k) => (k === i ? 1 - v : v))) === y); } }); console.log('one dot flipped', one, all);
let sh = 0; X0.forEach((x, y) => { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sh += +(guess(shift(x, a, b)) === y); }); console.log('shifted by one', sh, 40);
X0.forEach((x) => console.log(Q.map((w) => dot(w, x)).join(' ')));
writeFileSync(process.argv[2], Q.map((q) => "  '" + Buffer.from(q.map((v) => v + 128)).toString('base64') + "',").join('\n') + '\n');
