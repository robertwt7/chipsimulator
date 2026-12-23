import type { Engine } from '../engine/engine';
import type { Control, Fact, Part, StageDef } from '../engine/types';
import { h } from './dom';
import { Finder } from './finder';

const factList = (facts: Fact[]) =>
  h('dl', { class: 'facts' }, ...facts.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));

const TOUCH = matchMedia('(hover: none)');

/**
 * One of everything the interface can draw, to sit behind the loading screen. Browsers take up to a fifth of
 * a second the first time they draw a slider, and that used to stop the zoom.
 */
export function sampler(): HTMLElement {
  const range = h('input', { type: 'range', min: 0, max: 1, step: 0.1, value: 0.5, tabindex: -1 });
  range.style.setProperty('--fill', '50%');
  const flip = (on: boolean) => h('div', { class: 'switch', 'aria-checked': String(on) }, h('span', {}, 'On'), h('i', {}));
  const pick = (on: boolean) => h('label', {}, h('input', { type: 'radio', name: `sample${on}`, checked: on, tabindex: -1 }), h('i', { style: 'background:#8fb8ff' }), h('span', {}, 'Silicon'));
  return h('div', { class: 'sampler', 'aria-hidden': 'true', inert: true },
    h('div', { class: 'panel' },
      h('h1', {}, 'Every atom, 2 µm² × 3'),
      h('section', { class: 'part' }, h('h2', {}, 'Part'), h('p', { class: 'hint' }, 'Hint'), factList([['Fact', '“1” – 2']]), h('button', { class: 'primary' }, 'Zoom'), h('button', {}, 'Close')),
      h('section', { class: 'controls' }, h('div', {}, h('label', {}, h('span', {}, 'Volts'), h('output', {}, '0.7 V'), range), h('p', { class: 'readout' }, 'On')), flip(true), flip(false), h('fieldset', { class: 'choice' }, h('legend', {}, 'Element'), h('div', {}, pick(true), pick(false))))),
    h('div', { class: 'labels' }, h('span', { class: 'caption' }, '3 nm'), h('button', { class: 'tag deep' }, 'Chip'), h('button', { class: 'tag companion' }, 'Hair'), h('button', { class: 'tag' }, 'Part'), h('div', { class: 'peek' }, h('b', {}, 'Chip'), h('small', {}, '3 nm'))));
}

/** Right-hand text: the stage, the selected part, and any live controls. */
export class Panel {
  readonly el = h('aside', { class: 'panel', 'aria-live': 'polite' });
  private readouts: [HTMLElement, () => string][] = [];
  private toggles: [HTMLElement, () => boolean][] = [];
  private sliders: (() => void)[] = [];
  private stageId = '';
  private finder: Finder;

  constructor(private engine: Engine, private enter: (p: Part) => void, private open: (p: Part) => void) {
    this.finder = new Finder((stage) => {
      engine.stopTour();
      engine.flyTo(stage);
    });
  }

  render() {
    const { current, selected } = this.engine;
    const { def } = current;
    this.readouts = [];
    this.toggles = [];
    this.sliders = [];

    const body: (Node | null)[] = [h('h1', {}, def.title)];
    if (def.finder && !selected) body.push(h('p', { class: 'hint' }, TOUCH.matches ? 'Drag with two fingers to move around, and pinch to zoom. Hold one finger down to read the names.' : 'Drag with the right mouse button to move around, or hold Shift and drag. Scroll to zoom.'));
    if (selected) {
      body.push(
        h('section', { class: 'part' },
          h('h2', {}, selected.name),
          h('p', {}, selected.note),
          selected.enter ? h('p', { class: 'hint' }, TOUCH.matches ? 'Zoom is aimed here. Pinch, or tap again.' : 'Zoom is aimed here. Scroll in, or click again.') : null,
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
      const cap = this.engine.caption;
      if (cap) body.push(this.caption(cap));
      else body.push(h('p', { class: 'story' }, def.story), def.facts.length ? factList(def.facts) : null);
      if (def.menu) body.push(this.menu(def));
    }
    if (def.finder) body.push(this.finder.el);
    if (this.engine.controls.length) body.push(h('section', { class: 'controls' }, ...this.engine.controls.map((c) => this.control(c))));
    // Moving the search box would close the keyboard while someone is typing.
    const typing = this.finder.el.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    this.el.replaceChildren(...body.filter((n): n is Node => !!n));
    if (typing?.isConnected) typing.focus({ preventScroll: true });
    if (this.stageId !== def.id) this.el.scrollTop = 0;
    this.stageId = def.id;
  }

  /** Text that changes with the stage, such as one step of a process. */
  private caption(cap: { heading: string; text: string }): Node {
    const head = h('h2', {}, cap.heading);
    const text = h('p', {}, cap.text);
    this.readouts.push([head, () => this.engine.caption?.heading ?? cap.heading], [text, () => this.engine.caption?.text ?? cap.text]);
    return h('section', { class: 'step' }, head, text);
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
    if (c.kind === 'choice') {
      const inputs = c.options.map((_, i) => h('input', { type: 'radio', name: c.id, checked: i === c.value, onchange: () => c.set(i) }) as HTMLInputElement);
      this.sliders.push(() => inputs.forEach((el, i) => el.checked !== (i === c.value) && (el.checked = i === c.value)));
      return h('fieldset', { class: 'choice' },
        h('legend', {}, c.label),
        h('div', {}, ...c.options.map((o, i) => h('label', {}, inputs[i], o.color ? h('i', { style: `background:${o.color}`, 'aria-hidden': 'true' }) : null, h('span', {}, o.label)))),
        c.readout ? out : null);
    }
    const val = h('output', {}, c.format(c.value));
    const input = h('input', { type: 'range', min: c.min, max: c.max, step: c.step, value: c.value, 'aria-label': c.label });
    const show = () => {
      val.textContent = c.format(c.value);
      input.style.setProperty('--fill', `${((c.value - c.min) / (c.max - c.min)) * 100}%`);
    };
    input.addEventListener('input', () => {
      c.set(Number(input.value));
      show();
    });
    show();
    // Stages can move their own sliders, as the self-running ones do.
    this.sliders.push(() => {
      if (Number(input.value) === c.value) return;
      input.value = String(c.value);
      show();
    });
    return h('div', {}, h('label', {}, h('span', {}, c.label), val, input), c.readout ? out : null);
  }

  update() {
    for (const [el, f] of this.readouts) {
      const s = f();
      if (el.textContent !== s) el.textContent = s;
    }
    this.sliders.forEach((f) => f());
    for (const [el, f] of this.toggles) el.setAttribute('aria-checked', String(f()));
  }
}
