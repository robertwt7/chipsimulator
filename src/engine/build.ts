import type { Kit } from './kit';
import type { Building, StageDef, StageRuntime } from './types';

/** Builds a stage bit by bit. The caller decides how much to do before the next frame is drawn. */
export function* steps(def: StageDef, kit: Kit): Generator<void, StageRuntime> {
  const made = def.build(kit);
  return (made && Symbol.iterator in made ? yield* made as Building : (made as StageRuntime | void)) ?? {};
}

/** Does all the work of a generator at once and returns its result. */
export function rush<T>(work: Generator<void, T>): T {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

/** Resolves once the next frame has been drawn. Hidden pages draw none, so it does not wait for them. */
export const nextFrame = () =>
  new Promise<void>((done) => {
    if (document.hidden) return void setTimeout(done, 0);
    requestAnimationFrame(() => setTimeout(done, 0));
    setTimeout(done, 100);
  });

/** Does work a few milliseconds at a time, with frames in between. */
export async function spread(work: Generator<void, unknown>, budget: number) {
  let from = performance.now();
  while (!work.next().done)
    if (performance.now() - from > budget) {
      await nextFrame();
      from = performance.now();
    }
}
