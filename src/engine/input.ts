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
  /** Pinching since the last frame. Screens report touches faster than they draw. */
  let pinched = { by: 0, x: 0, y: 0, dx: 0, dy: 0 };
  /** Set by a second finger. The one left behind when the other lifts must not turn the view. */
  let both = false;
  /** Set while the mouse moves the view, and while a drag that began on a label may still be a click on it. */
  let sliding = false;
  let onLabel = false;

  /** The part at a point, counting a label as the part it names. */
  const partUnder = (x: number, y: number, target?: EventTarget | null) => {
    const id = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-part]')?.dataset.part;
    return id ? engine.current.def.parts.find((p) => p.id === id) : engine.partAt(x, y);
  };

  /** What the zoom was last pointed at, and from where. */
  let picked: { x: number; y: number; stage: string; to: string } | null = null;
  /**
   * Where zooming in should go: what is under the pointer, or on a table the chip nearest to it. Anywhere else, only
   * someone who has moved the view means what is close by. Null keeps the target, which a pointer at rest always does:
   * things shift a little on the way in, and the zoom must not jump to a neighbour. `slack` is in pixels.
   */
  const toward = (x: number, y: number, target?: EventTarget | null, slack = 8) => () => {
    if (target && target !== el && !(target as HTMLElement).closest?.('[data-part]')) return null;
    const { path } = engine;
    const place = engine.table ?? engine.current;
    const same = picked && picked.stage === place.def.id && Math.hypot(x - picked.x, y - picked.y) <= slack;
    if (same && engine.width <= place.width && path.some((s) => s.def.id === picked!.to)) return null;
    const under = partUnder(x, y, target);
    const p = under?.enter ? under : (engine.chipNear(x, y) ?? (engine.panned ? engine.doorNear(x, y) : null));
    picked = { x, y, stage: place.def.id, to: p?.enter ?? path[path.length - 1].def.id };
    return p;
  };

  /** The part named by a label at this point. Labels let fingers through, so a tap has to look for them. */
  const labelAt = (x: number, y: number) => {
    for (const tag of document.querySelectorAll<HTMLElement>('.tag:not([hidden])')) {
      const r = tag.getBoundingClientRect();
      if (x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 6 && y <= r.bottom + 6) return engine.current.def.parts.find((p) => p.id === tag.dataset.part);
    }
  };
  // Safari would otherwise magnify the page itself.
  addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

  addEventListener(
    'wheel',
    (e) => {
      const panel = (e.target as HTMLElement).closest?.('.panel');
      if (panel && panel.scrollHeight > panel.clientHeight && !e.ctrlKey) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      const k = e.ctrlKey ? 0.008 : 0.0016; // trackpad pinch arrives as ctrl+wheel with small deltas
      engine.nudge(Math.max(-0.4, Math.min(0.4, px * k)), toward(e.clientX, e.clientY, e.target));
    },
    { passive: false },
  );

  addEventListener('pointerdown', (e) => {
    onLabel = e.pointerType === 'mouse' && !!(e.target as HTMLElement).closest?.('.tag');
    if (e.target !== el && !onLabel) return;
    // A label keeps the mouse until it is clear that this is a drag, or it could not be clicked.
    if (!onLabel) el.setPointerCapture(e.pointerId);
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size === 1) {
      moved = 0;
      both = false;
    }
    picked = null;
    sliding = e.pointerType === 'mouse' && (engine.moving !== e.shiftKey || e.button > 0);
    if (e.button === 1) e.preventDefault(); // the browser's own scrolling
    pinch = 0;
    clearTimeout(hold);
    if (e.pointerType === 'mouse') return;
    engine.held = true;
    if (down.size > 1) {
      both = true;
      return stopReading();
    }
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
  addEventListener('pointermove', (e) => {
    const p = down.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    moved += Math.abs(dx) + Math.abs(dy);
    p.x = e.clientX;
    p.y = e.clientY;
    if (engine.reading) aim = { x: p.x, y: p.y - LIFT, target: null, reach: FINGER };
    else if (down.size === 1) {
      if (both || moved <= (e.pointerType === 'mouse' ? 5 : 10)) return;
      if (onLabel && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
      if (sliding) engine.move(dx, dy);
      else engine.rotate(dx, dy);
    } else if (down.size === 2) {
      const [a, b] = [...down.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      // Each finger reports on its own, and moves the middle between them by half as much.
      pinched = { by: pinched.by - (pinch ? Math.log10(d / pinch) * 1.6 : 0), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dx: pinched.dx + dx / 2, dy: pinched.dy + dy / 2 };
      pinch = d;
      moved = 99;
    }
  });
  const up = (e: PointerEvent) => {
    if (!down.delete(e.pointerId)) return;
    engine.held = down.size > 0 && e.pointerType !== 'mouse';
    pinch = 0;
    if (engine.reading) {
      const part = engine.hovered;
      stopReading();
      if (e.type === 'pointerup' && part) engine.select(part);
      return;
    }
    clearTimeout(hold);
    const touch = e.pointerType !== 'mouse';
    if (onLabel || e.button > 0) return; // labels open themselves
    if (e.type === 'pointerup' && moved <= (touch ? 10 : 5) && down.size === 0) {
      engine.stopTour();
      const part = (touch && labelAt(e.clientX, e.clientY)) || engine.partAt(e.clientX, e.clientY, touch ? FINGER : undefined);
      if (part) open(part);
      else engine.select(null);
    }
  };
  // A drag that began on a label ends in a click on it, as far as the browser is concerned.
  addEventListener(
    'click',
    (e) => {
      if (onLabel && moved > 5) e.stopPropagation();
      onLabel = false;
    },
    { capture: true },
  );
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  // Neither a long press nor a drag with the right button may open the browser's own menu.
  addEventListener('contextmenu', (e) => (e.target === el || (e.target as HTMLElement).closest?.('.tag')) && e.preventDefault());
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
    picked = null;
    const slide = e.shiftKey && ({ ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] } as Record<string, [number, number]>)[e.key];
    if (slide) engine.move(...slide);
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') engine.step(1);
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') engine.step(-1);
    else if (e.key === 'ArrowLeft') engine.rotate(-40, 0);
    else if (e.key === 'ArrowRight') engine.rotate(40, 0);
    else if (e.key === 'Home') engine.flyTo(engine.homeId);
    else if (e.key === 'Escape') {
      engine.select(null);
      engine.recentre();
    }
    else return;
    e.preventDefault();
  });

  /** Every frame, because things also move under a pointer that rests. */
  return () => {
    const { by, x, y, dx, dy } = pinched;
    if (dx || dy) engine.move(dx, dy);
    // One pinch has one target, however the fingers travel.
    if (by) engine.nudge(by, toward(x, y, null, Infinity));
    pinched = { by: 0, x, y, dx: 0, dy: 0 };
    engine.hovered = aim && !engine.flying ? ((aim.reach ? engine.partAt(aim.x, aim.y, aim.reach) : partUnder(aim.x, aim.y, aim.target)) ?? null) : null;
    el.style.cursor = down.size ? '' : engine.hovered ? 'pointer' : engine.moving ? 'move' : '';
  };
}
