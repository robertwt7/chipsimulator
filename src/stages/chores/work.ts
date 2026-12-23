/** What three support chips do all day. No drawing code, so tests run it alone. */

/** Ticks a second in an IBM PC: the colour clock of American television, divided by three. */
export const CLOCK = 105e6 / 88;
export const startFor = (hz: number) => Math.max(1, Math.min(65536, Math.round(CLOCK / hz)));

/** A counter in square-wave mode. High for the first half of the count, low for the rest. */
export class Counter {
  left: number;
  constructor(public start: number) { this.left = start; }
  get high() { return this.left > Math.floor(this.start / 2); }
  tick(n = 1) {
    this.left = ((((this.left - 1 - n) % this.start) + this.start) % this.start) + 1;
  }
}

/** A letter as it goes down the wire: a 0 to say "look out", eight bits with the smallest first, and a 1 to finish. */
export const frame = (letter: number): number[] => [0, ...Array.from({ length: 8 }, (_, i) => (letter >> i) & 1), 1];
export const FRAME = 10;

/** Reads letters from a wire by looking sixteen times per bit, with a clock that may run at the wrong speed. */
export class Receiver {
  got: { letter: number; sound: boolean }[] = [];
  /** Looks since the start of a letter, or -1 while waiting for one. */
  count = -1;
  bits: number[] = [];
  /** One look at the wire. Returns true when it is the one that decides a bit. */
  look(level: number): boolean {
    if (this.count < 0) {
      if (level) return false;
      this.count = 0;
      this.bits = [];
      return false;
    }
    this.count++;
    // The middle of the first bit comes after eight looks, and the others every sixteen.
    if (this.count % 16 !== 8) return false;
    if (!this.bits.length && level) { this.count = -1; return true; }
    this.bits.push(level);
    if (this.bits.length < FRAME) return true;
    this.got.push({ letter: this.bits.slice(1, 9).reduce((s, b, i) => s | (b << i), 0), sound: level === 1 });
    this.count = -1;
    return true;
  }
}
/** Sends letters back to back and returns what a receiver makes of them, its clock `off` percent fast. */
export function pass(letters: number[], off: number): Receiver['got'] {
  const line = [1, 1, ...letters.flatMap(frame), 1, 1, 1, 1];
  const r = new Receiver();
  for (let k = 0; k / 16 / (1 + off / 100) < line.length; k++) r.look(line[Math.floor(k / 16 / (1 + off / 100))]);
  return r.got;
}

export const LINES = 8;
/** Eight lines that want attention, and the rule for who gets it. */
export class Referee {
  asking = new Array<boolean>(LINES).fill(false);
  /** The one being looked after, or -1. */
  busy = -1;
  served = new Array<number>(LINES).fill(0);
  /** The line that goes first. It moves along when turns are taken. */
  first = 0;
  constructor(public turns = false) {}
  ask(i: number) { this.asking[i] = true; }
  next(): number {
    for (let k = 0; k < LINES; k++) { const i = (this.first + k) % LINES; if (this.asking[i]) return i; }
    return -1;
  }
  begin(): number {
    this.busy = this.next();
    if (this.busy >= 0) this.asking[this.busy] = false;
    return this.busy;
  }
  finish() {
    if (this.busy < 0) return;
    this.served[this.busy]++;
    if (this.turns) this.first = (this.busy + 1) % LINES;
    this.busy = -1;
  }
}
