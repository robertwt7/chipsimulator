import type { Engine } from '../engine/engine';
import { formatLength, niceLength } from '../engine/units';
import { h } from './dom';

const BIG_CHIP = 0.215;
const CSS_PX = 0.0254 / 96;
/** Distance from the Earth to the Sun, m. */
const SUN = 1.496e11;

/** Scale bar, the "how big would the wafer chip be" line, and the main actions. */
export class Footer {
  readonly el: HTMLElement;
  private bar = h('i');
  private len = h('b');
  private analogy = h('p', { class: 'analogy' });
  private tour: HTMLButtonElement;
  private compare: HTMLButtonElement;
  private move: HTMLButtonElement;
  private gpu = h('p', { class: 'gpu' });
  private up: HTMLButtonElement;
  private down: HTMLButtonElement;

  constructor(private engine: Engine) {
    const b = (label: string, onclick: () => void) => h('button', { type: 'button', onclick }, label);
    this.up = b('Back out', () => engine.step(-1));
    this.down = b('Zoom in', () => engine.step(1));
    this.down.className = 'primary';
    this.tour = b('Play the descent', () => (engine.touring ? engine.stopTour() : engine.startTour()));
    this.compare = b('Familiar objects', () => engine.setCompare(!engine.compare));
    this.move = b('Move', () => engine.setMoving(!engine.moving));
    this.move.className = 'move';
    this.move.title = 'Slide the view instead of turning it. Dragging with the right mouse button, or with Shift, always does.';
    this.el = h('footer', { class: 'footer' },
      h('div', { class: 'scalebar' }, this.len, this.bar, this.analogy),
      h('div', { class: 'actions' }, this.down, this.up, this.move, this.tour, this.compare),
      this.gpu,
    );
  }

  private gpuLine(): string {
    const { name, software, integrated } = this.engine.gpu;
    const fps = this.engine.fps ? `, ${Math.round(this.engine.fps / 5) * 5} fps` : '';
    const line = `Drawn by ${name} with ${this.engine.backend}${fps}.`;
    if (software) return `${line} Your graphics card is not being used. Turn on hardware acceleration in the browser’s settings and restart it.`;
    if (integrated) return `${line} If this computer has a faster graphics card, set the browser to “High performance” in Windows graphics settings.`;
    return line;
  }

  update() {
    const e = this.engine;
    const mpp = 1 / e.pixelsFor(1);
    const len = niceLength(mpp * Math.min(220, e.view.w * 0.4));
    this.bar.style.width = `${(len / mpp).toFixed(1)}px`;
    set(this.len, formatLength(len));
    // Phones have no room for these two lines.
    const roomy = e.view.w > 860;
    if (roomy) {
      const big = (BIG_CHIP / mpp) * CSS_PX;
      set(this.analogy, big < 0.15 ? `Seen this small, the wafer-scale chip would be ${formatLength(big, 2)} wide.` : big < 0.5 ? 'The wafer-scale chip is close to life size here.' : big > SUN / 2 ? `Magnified this much, the wafer-scale chip would reach ${big > SUN * 2 ? `${Math.round(big / SUN)} times as far as` : 'to'} the Sun.` : `Magnified this much, the wafer-scale chip would be ${formatLength(big, 2)} wide.`);
    }
    // From the bench or the big table, name the chip. Its first stage is just called "Package".
    const door = e.next && !e.current.def.id.includes('/') && e.next.id.endsWith('/package') ? e.current.def.parts.find((p) => p.enter === e.next!.id)?.name : undefined;
    set(this.down, e.next ? `Zoom into ${(door ?? e.next.short).replace(/^The /, 'the ')}` : 'Zoom in');
    if (roomy) set(this.gpu, this.gpuLine());
    set(this.tour, e.touring ? 'Stop' : 'Play the descent');
    this.compare.setAttribute('aria-pressed', String(e.compare));
    this.move.setAttribute('aria-pressed', String(e.moving));
    this.up.disabled = e.current === e.path[0];
    this.down.disabled = e.current === e.path[e.path.length - 1];
  }
}

function set(el: HTMLElement, s: string) {
  if (el.textContent !== s) el.textContent = s;
}
