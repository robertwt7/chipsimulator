import type { Vec3 } from '../engine/types';

/** Package tops, mm. A die sits on its board and rises half a millimetre. */
export const BOARD = 1.2;
export const DIE_TOP = 1.7;
/** Bench position of the 4004's package. */
export const I4004_AT = [195, 10] as const;
export const I4004_ANCHOR: Vec3 = [I4004_AT[0], 1, I4004_AT[1]];
