/** A six-line program and an idealised core that runs it, for the core stage to act out. */
export type Place = 'predict' | 'l1i' | 'decode' | 'rename' | 'sched' | 'int' | 'lsu' | 'l1d' | 'rob' | 'done';

export interface Line {
  name: string;
  color: string;
  /** Lines whose results this one needs. */
  needs: number[];
  /** Where it is carried out, and for how many steps. */
  unit: 'int' | 'l1d' | 'lsu';
  time: number;
}

export const PROGRAM: Line[] = [
  { name: 'Load A', color: '#5fd0ff', needs: [], unit: 'l1d', time: 7 },
  { name: 'Add 1 to A', color: '#8dffb0', needs: [0], unit: 'int', time: 1 },
  { name: 'Multiply B', color: '#ffd24a', needs: [], unit: 'int', time: 3 },
  { name: 'Subtract from B', color: '#ff9a4d', needs: [2], unit: 'int', time: 1 },
  { name: 'Test B', color: '#ff7ab0', needs: [3], unit: 'int', time: 1 },
  { name: 'Store A', color: '#c99aff', needs: [1], unit: 'lsu', time: 1 },
];
const FRONT: Place[] = ['predict', 'l1i', 'decode', 'rename', 'sched'];

export interface Run {
  at: Place[];
  /** Steps left in the unit. */
  left: number[];
  /** The order in which lines were carried out, and the order in which they were finished with. */
  worked: number[];
  retired: number[];
  step: number;
}
export const start = (): Run => ({ at: PROGRAM.map(() => 'predict'), left: PROGRAM.map((l) => l.time), worked: [], retired: [], step: 0 });

/** Moves the core on by one step. Two lines enter at a time, and two can be finished with. */
export function advance(run: Run) {
  run.step++;
  const was = [...run.at];
  const ready = [...run.worked];
  PROGRAM.forEach((line, i) => {
    const k = FRONT.indexOf(was[i]);
    if (k >= 0 && k < FRONT.length - 1) {
      if (run.step > Math.floor(i / 2) + k) run.at[i] = FRONT[k + 1];
    } else if (was[i] === 'sched') {
      if (line.needs.every((n) => ready.includes(n))) run.at[i] = line.unit;
    } else if (was[i] === line.unit && --run.left[i] <= 0) {
      run.at[i] = 'rob';
      run.worked.push(i);
    }
  });
  let room = 2;
  while (room-- && run.retired.length < PROGRAM.length && was[run.retired.length] === 'rob') {
    run.at[run.retired.length] = 'done';
    run.retired.push(run.retired.length);
  }
}
export const over = (run: Run) => run.retired.length === PROGRAM.length;

/** What is worth noticing now, in a sentence or two. */
export function remark(run: Run): string {
  const early = run.worked.find((i) => run.at[i] === 'rob' && i > run.retired.length);
  if (over(run)) return 'All six are done. The program sees them finish in the order it was written.';
  if (run.at[0] === 'l1d' && early !== undefined) return `“${PROGRAM[early].name}” overtook the load and is already done. It waits in the reorder buffer until its turn.`;
  if (run.at[0] === 'l1d' && run.at[1] === 'sched') return '“Load A” is waiting for memory, and “Add 1 to A” has to wait for it. The others do not.';
  if (run.at[0] === 'done' && run.at[1] !== 'done') return 'The load has arrived, so the lines that needed it can go.';
  if (run.at[0] === 'sched') return 'All six wait in one queue. Each goes as soon as its numbers are ready, whatever its place in the program.';
  if (run.at[0] === 'done') return 'Results are now handed over in the original order, two at a time.';
  return 'Instructions are fetched and translated two at a time, in order.';
}
