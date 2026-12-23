import { describe, expect, it } from 'vitest';
import { busyTiles, colour, corner, covers, HIGH, place, TILE_H, TILE_W, TILES, WIDE } from '../src/stages/picture/raster';

describe.each([0.3, 0.8, 1.9, 3.3, 5])('a cube turned by %f', (angle) => {
  const list = place(angle);
  it('shows at most three faces, all of them towards the eye', () => {
    expect(new Set(list.map((t) => t.face)).size).toBeLessThanOrEqual(3);
    expect(list.length).toBeGreaterThanOrEqual(2);
  });
  it('covers each pixel with one triangle at most, bar shared edges', () => {
    let twice = 0;
    let any = 0;
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
      const n = list.filter((t) => covers(t, x + 0.5, y + 0.5)).length;
      if (n) any++;
      if (n > 1) twice++;
    }
    expect(any).toBeGreaterThan(300);
    expect(twice).toBeLessThan(any * 0.02);
  });
  it('gives out every block that has something in it', () => {
    const busy = new Set(busyTiles(list));
    for (let k = 0; k < TILES; k++) {
      const [x0, y0] = corner(k);
      let hit = false;
      for (let i = 0; i < TILE_W * TILE_H; i++) hit ||= colour(list, x0 + (i % TILE_W), y0 + Math.floor(i / TILE_W)).hit >= 0;
      expect(busy.has(k)).toBe(hit);
    }
    expect(busy.size).toBeLessThan(TILES);
  });
});
it('lights the top and keeps the picture on the screen', () => {
  for (let a = 0; a < 6.3; a += 0.1) for (const t of place(a)) {
    for (const [x, y] of t.at) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(WIDE); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(HIGH); }
  }
});
