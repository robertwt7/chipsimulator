import type { Engine } from './engine';
import type { Part } from './types';

/** How far above a finger to look, so the thing being named is not hidden under it. */
const LIFT = 44;
const FINGER = 22;

/** Pointer and keyboard on the canvas, and the wheel everywhere: labels cover the very things people zoom into. */
export function attachInput(engine: Engine, open: (p: Part) => void) {
  const el = engine.canvas;
  const down = new Map<number, { x: number; y: number }>();
  let moved = 0;
  /** Where the mouse rests, or the spot above a finger that is reading names. */
  let aim: { x: number; y: number; target: EventTarget | null; reach?: number } | null = null;
  let hold = 0;
  let pinch = 0;

  /** The part at a point, counting a label as the part it names. */
  const partUnder = (x: number, y: number, target?: EventTarget | null) => {
    const id = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-part]')?.dataset.part;
    return id ? engine.current.def.parts.find((p) => p.id === id) : engine.partAt(x, y);
  };

  addEventListener(
    'wheel',
    (e) => {
      const panel = (e.target as HTMLElement).closest?.('.panel');
      if (panel && panel.scrollHeight > panel.clientHeight && !e.ctrlKey) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      const k = e.ctrlKey ? 0.008 : 0.0016; // trackpad pinch arrives as ctrl+wheel with small deltas
      engine.nudge(Math.max(-0.4, Math.min(0.4, px * k)), () => partUnder(e.clientX, e.clientY, e.target));
    },
    { passive: false },
  );

  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size === 1) moved = 0;
    pinch = 0;
    clearTimeout(hold);
    if (e.pointerType === 'mouse') return;
    if (down.size > 1) return stopReading();
    // Fingers cannot hover. Holding still, then sliding, does the same job.
    hold = window.setTimeout(() => {
      const p = down.get(e.pointerId);
      if (!p || moved > 10 || engine.flying) return;
      engine.reading = true;
      engine.stopTour();
      aim = { x: p.x, y: p.y - LIFT, target: null, reach: FINGER };
      navigator.vibrate?.(10);
    }, 320);
  });
  const stopReading = () => {
    clearTimeout(hold);
    if (engine.reading) aim = null;
    engine.reading = false;
  };
  el.addEventListener('pointermove', (e) => {
    const p = down.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    moved += Math.abs(dx) + Math.abs(dy);
    p.x = e.clientX;
    p.y = e.clientY;
    if (engine.reading) aim = { x: p.x, y: p.y - LIFT, target: null, reach: FINGER };
    else if (down.size === 1) {
      if (moved > (e.pointerType === 'mouse' ? 5 : 10)) engine.rotate(dx, dy);
    } else if (down.size === 2) {
      const [a, b] = [...down.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) engine.nudge(-Math.log10(d / pinch) * 1.6, () => partUnder((a.x + b.x) / 2, (a.y + b.y) / 2));
      pinch = d;
      moved = 99;
    }
  });
  const up = (e: PointerEvent) => {
    if (!down.delete(e.pointerId)) return;
    pinch = 0;
    if (engine.reading) {
      const part = engine.hovered;
      stopReading();
      if (e.type === 'pointerup' && part) engine.select(part);
      return;
    }
    clearTimeout(hold);
    const touch = e.pointerType !== 'mouse';
    if (e.type === 'pointerup' && moved <= (touch ? 10 : 5) && down.size === 0) {
      engine.stopTour();
      const part = engine.partAt(e.clientX, e.clientY, touch ? FINGER : undefined);
      if (part) open(part);
      else engine.select(null);
    }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  // A long press must not open the browser's own menu.
  el.addEventListener('contextmenu', (e) => engine.reading && e.preventDefault());
  // On the whole page, because names lie over the things they name.
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const on = e.target === el || (e.target as HTMLElement).closest?.('[data-part]');
    aim = on && !down.size ? { x: e.clientX, y: e.clientY, target: e.target } : null;
  });
  document.documentElement.addEventListener('pointerleave', () => (aim = null));

  addEventListener('keydown', (e) => {
    const typing = (e.target as HTMLElement).closest?.('input, [role=slider]');
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') engine.step(1);
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') engine.step(-1);
    else if (e.key === 'ArrowLeft') engine.rotate(-40, 0);
    else if (e.key === 'ArrowRight') engine.rotate(40, 0);
    else if (e.key === 'Home') engine.flyTo(engine.homeId);
    else if (e.key === 'Escape') engine.select(null);
    else return;
    e.preventDefault();
  });

  /** Every frame, because things also move under a pointer that rests. */
  return () => {
    engine.hovered = aim && !engine.flying ? ((aim.reach ? engine.partAt(aim.x, aim.y, aim.reach) : partUnder(aim.x, aim.y, aim.target)) ?? null) : null;
    el.style.cursor = engine.hovered ? 'pointer' : '';
  };
}
