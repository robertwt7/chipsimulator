import type { Engine } from '../engine/engine';
import { formatLength, niceLength } from '../engine/units';
import { h } from './dom';

const BIG_CHIP = 0.215;
const CSS_PX = 0.0254 / 96;

/** Scale bar, the "how big would the wafer chip be" line, and the main actions. */
export class Footer {
  readonly el: HTMLElement;
  private bar = h('i');
  private len = h('b');
  private analogy = h('p', { class: 'analogy' });
  private tour: HTMLButtonElement;
  private compare: HTMLButtonElement;
  private up: HTMLButtonElement;
  private down: HTMLButtonElement;

  constructor(private engine: Engine) {
    const b = (label: string, onclick: () => void) => h('button', { type: 'button', onclick }, label);
    this.up = b('Back out', () => engine.step(-1));
    this.down = b('Go deeper', () => engine.step(1));
    this.down.className = 'primary';
    this.tour = b('Play the descent', () => (engine.touring ? engine.stopTour() : engine.startTour()));
    this.compare = b('Familiar objects', () => engine.setCompare(!engine.compare));
    this.el = h('footer', { class: 'footer' },
      h('div', { class: 'scalebar' }, this.len, this.bar, this.analogy),
      h('div', { class: 'actions' }, this.down, this.up, this.tour, this.compare),
    );
  }

  update() {
    const e = this.engine;
    const mpp = 1 / e.pixelsFor(1);
    const len = niceLength(mpp * Math.min(220, innerWidth * 0.4));
    this.bar.style.width = `${(len / mpp).toFixed(1)}px`;
    set(this.len, formatLength(len));
    const big = (BIG_CHIP / mpp) * CSS_PX;
    set(this.analogy, big < 0.5 ? 'The wafer-scale chip is close to life size here.' : `Magnified this much, the wafer-scale chip would be ${formatLength(big, 2)} wide.`);
    set(this.tour, e.touring ? 'Stop' : 'Play the descent');
    this.compare.setAttribute('aria-pressed', String(e.compare));
    this.up.disabled = e.current === e.path[0];
    this.down.disabled = e.current === e.path[e.path.length - 1];
  }
}

function set(el: HTMLElement, s: string) {
  if (el.textContent !== s) el.textContent = s;
}
