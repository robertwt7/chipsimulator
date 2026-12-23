import type { Engine } from '../engine/engine';
import { formatLength } from '../engine/units';
import { clamp } from '../engine/zoom';
import { h } from './dom';

const TOP = 1.3; // 20 m
const BOTTOM = -14; // 10^-14 m
/** Below an atom there are few stops, so that end is squeezed: `KNEE` sits `BEND` of the way down. */
const [KNEE, BEND] = [-10, 0.84];

const REFERENCES: [number, string][] = [
  [10, 'A bus'],
  [1.75, 'A person'],
  [0.3, 'Dinner plate'],
  [0.024, 'Coin'],
  [1e-3, 'Pinhead'],
  [80e-6, 'Human hair'],
  [7.5e-6, 'Red blood cell'],
  [0.55e-6, 'Green light, one wave'],
  [100e-9, 'Coronavirus'],
  [13.5e-9, 'EUV light, one wave'],
  [2e-9, 'DNA strand'],
  [0.28e-9, 'Water molecule'],
  [2.4e-12, 'Gamma ray, one wave'],
];

/** Log ruler: shows where you are, jumps between stages, and scrubs when dragged. */
export class Ruler {
  readonly el: HTMLElement;
  private track: HTMLElement;
  private marker: HTMLElement;
  private readout: HTMLElement;
  private stops = h('div', { class: 'ruler-stops' });
  private refs: { el: HTMLElement; y: number }[] = [];
  private key = '';

  constructor(private engine: Engine) {
    this.readout = h('span', { class: 'ruler-readout' });
    this.marker = h('div', {
      class: 'ruler-marker',
      role: 'slider',
      tabindex: 0,
      'aria-label': 'Zoom level',
      'aria-orientation': 'vertical',
      'aria-valuemin': 0,
      'aria-valuemax': 100,
    }, this.readout);
    const ticks = h('div', { class: 'ruler-ticks', 'aria-hidden': 'true' });
    for (let d = 1; d >= BOTTOM; d--) {
      ticks.append(h('i', { class: d % 3 === 0 ? 'major' : '', style: `top:${this.y(10 ** d)}%` }));
      if (d > KNEE) for (const m of [2, 5]) ticks.append(h('i', { class: 'minor', style: `top:${this.y(m * 10 ** (d - 1))}%` }));
    }
    const refBox = h('div', { class: 'ruler-refs', 'aria-hidden': 'true' });
    for (const [m, name] of REFERENCES) {
      const el = h('span', { style: `top:${this.y(m)}%` }, name);
      this.refs.push({ el, y: this.y(m) });
      refBox.append(el);
    }
    this.track = h('div', { class: 'ruler-track' }, ticks, refBox, this.stops, this.marker);
    this.el = h('nav', { class: 'ruler', 'aria-label': 'Scale' }, this.track);

    const scrub = (e: PointerEvent) => {
      const r = this.track.getBoundingClientRect();
      const k = clamp((e.clientY - r.top) / r.height, 0, 1);
      engine.scrubTo(10 ** (k < BEND ? TOP + ((KNEE - TOP) * k) / BEND : KNEE + ((BOTTOM - KNEE) * (k - BEND)) / (1 - BEND)));
    };
    this.el.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      this.el.setPointerCapture(e.pointerId);
      scrub(e);
    });
    this.el.addEventListener('pointermove', (e) => {
      if (this.el.hasPointerCapture(e.pointerId)) scrub(e);
    });
    this.marker.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') engine.step(1);
      else if (e.key === 'ArrowUp') engine.step(-1);
      else return;
      e.preventDefault();
    });
  }

  private drawn: { path?: unknown; current?: unknown; width?: number } = {};

  private y(m: number) {
    const d = Math.log10(m);
    return 100 * (d > KNEE ? ((d - TOP) / (KNEE - TOP)) * BEND : BEND + ((d - KNEE) / (BOTTOM - KNEE)) * (1 - BEND));
  }

  update() {
    const { path, current, width } = this.engine;
    if (path === this.drawn.path && current === this.drawn.current && width === this.drawn.width) return;
    this.drawn = { path, current, width };
    const key = path.map((s) => s.def.id).join() + current.def.id;
    if (key !== this.key) {
      this.key = key;
      this.stops.replaceChildren(
        ...path.map((s) =>
          h('button', {
            type: 'button',
            style: `top:${this.y(s.width)}%`,
            'aria-current': s === current && 'step',
            onclick: () => {
              this.engine.stopTour();
              this.engine.flyTo(s.def.id);
            },
          }, s.def.short),
        ),
      );
    }
    const y = clamp(this.y(width), 0, 100);
    this.marker.style.top = `${y}%`;
    this.marker.setAttribute('aria-valuenow', y.toFixed(0));
    const text = formatLength(width, 2);
    if (this.readout.textContent !== text) {
      this.readout.textContent = text;
      this.marker.setAttribute('aria-valuetext', `${text} across, ${current.def.title}`);
    }
    for (const r of this.refs) r.el.style.opacity = r.y > y - 5.5 && r.y < y + 2 ? '0' : String(clamp(1.1 - Math.abs(r.y - y) / 24, 0, 0.95));
  }
}
