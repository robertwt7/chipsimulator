import type { Vec3 } from '../../engine/types';

/** Where things stand in the cleanroom, m. Kept apart, so the table and the room can both read it. */
/** Height of the table top. */
export const HIGH = 0.92;
/** Where the origin of the big table lies. */
export const TABLE_AT: Vec3 = [2.5, HIGH, 2.6];
/** Middle of the machine's floor. */
export const MACHINE_AT: Vec3 = [-0.9, 0, -1.7];
