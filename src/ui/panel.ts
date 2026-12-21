import type { Engine } from '../engine/engine';
import type { Control, Fact, Part, StageDef } from '../engine/types';
import { h } from './dom';

const factList = (facts: Fact[]) =>
  h('dl', { class: 'facts' }, ...facts.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));

/** Right-hand text: the stage, the selected part, and any live controls. */
export class Panel {
  readonly el = h('aside', { class: 'panel', 'aria-live': 'polite' });
  private readouts: [HTMLElement, () => string][] = [];
  private toggles: [HTMLElement, () => boolean][] = [];
  private stageId = '';

  constructor(private engine: Engine, private enter: (p: Part) => void, private open: (p: Part) => void) {}

  render() {
    const { current, selected } = this.engine;
    const { def } = current;
    this.readouts = [];
    this.toggles = [];

    const body: (Node | null)[] = [h('h1', {}, def.title)];
    if (selected) {
      body.push(
        h('section', { class: 'part' },
          h('h2', {}, selected.name),
          h('p', {}, selected.note),
          selected.enter ? h('p', { class: 'hint' }, 'Zoom is aimed here. Scroll in, or click again.') : null,
          selected.facts ? factList(selected.facts) : null,
          h('div', { class: 'row' },
            selected.enter
              ? h('button', { type: 'button', class: 'primary', onclick: () => this.enter(selected) }, 'Zoom in')
              : null,
            h('button', { type: 'button', onclick: () => this.engine.select(null) }, 'Close'),
          ),
        ),
      );
    } else {
      body.push(h('p', { class: 'story' }, def.story), def.facts.length ? factList(def.facts) : null);
      if (def.menu) body.push(this.menu(def));
    }
    if (this.engine.controls.length) body.push(h('section', { class: 'controls' }, ...this.engine.controls.map((c) => this.control(c))));
    this.el.replaceChildren(...body.filter((n): n is Node => !!n));
    if (this.stageId !== def.id) this.el.scrollTop = 0;
    this.stageId = def.id;
  }

  private menu(def: StageDef): Node {
    const rows = def.menu!.map(({ heading, parts }) =>
      h('div', {},
        h('h3', {}, heading),
        h('ul', {}, ...parts.map((id) => {
          const p = def.parts.find((q) => q.id === id)!;
          return h('li', {}, h('button', { type: 'button', onclick: () => this.open(p) }, p.name));
        })),
      ),
    );
    return h('div', { class: 'menu' }, ...rows);
  }

  private control(c: Control): Node {
    const out = h('p', { class: 'readout' }, c.readout?.() ?? '');
    if (c.readout) this.readouts.push([out, c.readout]);
    if (c.kind === 'toggle') {
      const b = h('button', {
        type: 'button',
        class: 'switch',
        role: 'switch',
        'aria-checked': String(c.value),
        onclick: () => c.set(!c.value),
      }, h('span', {}, c.label), h('i', { 'aria-hidden': 'true' }));
      this.toggles.push([b, () => c.value]);
      return h('div', {}, b, c.readout ? out : null);
    }
    const val = h('output', {}, c.format(c.value));
    const input = h('input', { type: 'range', min: c.min, max: c.max, step: c.step, value: c.value, 'aria-label': c.label });
    input.addEventListener('input', () => {
      c.set(Number(input.value));
      val.textContent = c.format(c.value);
      input.style.setProperty('--fill', `${((c.value - c.min) / (c.max - c.min)) * 100}%`);
    });
    input.style.setProperty('--fill', `${((c.value - c.min) / (c.max - c.min)) * 100}%`);
    return h('div', {}, h('label', {}, h('span', {}, c.label), val, input), c.readout ? out : null);
  }

  update() {
    for (const [el, f] of this.readouts) {
      const s = f();
      if (el.textContent !== s) el.textContent = s;
    }
    for (const [el, f] of this.toggles) el.setAttribute('aria-checked', String(f()));
  }
}
