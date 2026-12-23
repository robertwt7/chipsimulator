/** A video chip that keeps no picture: it makes each dot as the beam reaches it. No drawing code, so tests run it alone. */
import { HIGH, WIDE } from './raster';

type RGB = [number, number, number];
/** One byte a row, the leftmost dot in the highest bit. */
export const FIGURE = [0b00111100, 0b01111110, 0b11011011, 0b11111111, 0b01100110, 0b00111100, 0b01000010, 0b10000001];
const TILES: Record<string, number[]> = {
  ' ': [0, 0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0b00000100, 0, 0, 0, 0b01000000, 0, 0],
  '^': [0b00011000, 0b00111100, 0b01111110, 0b11111111, 0b11111111, 0b11111111, 0b11111111, 0b11111111],
  '#': [0b11111111, 0b10001000, 0b10001000, 0b11111111, 0b00100010, 0b00100010, 0b11111111, 0b10001000],
};
/** The whole background is these 40 characters. A picture of 2,560 dots fits in a few bytes. */
export const MAP = [' .    . ', '    .   ', ' ^     ^', '^#^  .^#', '########'];
const INK: RGB[] = [[235, 235, 255], [235, 235, 255], [110, 190, 130], [150, 140, 215], [215, 130, 80]];
const SKY: RGB = [28, 34, 78];
export const SKIN: RGB = [255, 222, 90];

export interface Beam { x: number; y: number }
export const next = ({ x, y }: Beam): Beam => (x + 1 < WIDE ? { x: x + 1, y } : { x: 0, y: (y + 1) % HIGH });

const bit = (byte: number, i: number) => (byte >> (7 - i)) & 1;
export const ground = (x: number, y: number) => TILES[MAP[y >> 3][x >> 3]][y & 7];

/** Everything the circuit holds while it makes one dot. */
export function dot({ x, y }: Beam, at: Beam) {
  const row = y - at.y;
  const column = x - at.x;
  const near = row >= 0 && row < 8;
  const inside = near && column >= 0 && column < 8;
  const back = ground(x, y);
  const [b, f] = [bit(back, x & 7), inside ? bit(FIGURE[row], column) : 0];
  const colour: RGB = f ? SKIN : b ? INK[y >> 3] : SKY;
  return {
    colour,
    /** Row of the figure on this line, or -1. */
    row: near ? row : -1,
    /** The two bytes, moved along so that the dot due now is the leftmost. */
    back: (back << (x & 7)) & 255,
    figure: near ? (column < 0 ? FIGURE[row] : column < 8 ? (FIGURE[row] << column) & 255 : 0) : 0,
    match: near && column === 0,
    wins: f ? 'figure' : b ? 'background' : 'nothing',
  };
}
