import { tsl as t } from '../engine/kit';
import type { ChoiceControl } from '../engine/types';
import { ELEMENTS, type Sym } from './elements';
import type { Atoms } from './matter';

export const SYMS = Object.keys(ELEMENTS) as Sym[];

/** What each element is doing in the slices that show every atom. */
export const ROLE: Partial<Record<Sym, string>> = {
  Si: 'The crystal everything else is built on. Joined with oxygen or nitrogen, it also makes the insulators.',
  O: 'Turns silicon into glass and hafnium into a better insulator.',
  N: 'With silicon it makes a tough insulator. With titanium it makes a metal.',
  C: 'A little of it in the spacer makes it insulate better.',
  P: 'Has one electron more than silicon. It gives that electron away, and the crystal conducts.',
  As: 'Has one electron more than silicon. It gives that electron away, and the crystal conducts.',
  B: 'Has one electron fewer than silicon. The gap it leaves moves about like a positive charge.',
  Ge: 'A slightly larger atom than silicon. It squeezes the channel, which lets charge move faster.',
  Hf: 'Its oxide passes on more of the gate’s pull than glass of the same thickness, so the layer can be thicker and leak less.',
  Ti: 'With nitrogen it is the metal closest to the gate, and sets the voltage that turns the transistor on. With silicon it joins crystal to metal.',
  W: 'Fills narrow holes well and stands great heat. It carries the signal and the current.',
  Ni: 'With silicon it makes a thin metal skin on the source and drain.',
  Co: 'With silicon it makes a thin metal skin on the source and drain.',
  Mo: 'The metal half of each pair of mirror layers.',
  Ru: 'The lid that keeps the mirror from rusting.',
};

const percent = (part: number) => (part < 0.01 ? 'fewer than 1 in 100' : `${Math.round(part * 100)}%`);

/** A control that lights up one element and shrinks the rest. */
export class ElementPicker {
  /** One brightness per element, eased from frame to frame. Hand it to `Atoms.addTo`. */
  readonly weights = t.uniformArray(new Array(SYMS.length).fill(1), 'float');
  readonly control: ChoiceControl;

  /** `all` is everything the stage can show, `shown` what it shows now. `own` replaces what an element is for. */
  constructor(all: Pick<Atoms, 'tally' | 'count'>[], shown: () => Pick<Atoms, 'tally' | 'count'> = () => all[0], own: typeof ROLE = {}) {
    const role = { ...ROLE, ...own };
    const sum = (s: Sym) => all.reduce((n, a) => n + (a.tally[s] ?? 0), 0);
    this.syms = SYMS.filter((s) => sum(s)).sort((a, b) => sum(b) - sum(a));
    const c: ChoiceControl = {
      id: 'element', kind: 'choice', label: 'Element', value: 0,
      options: [{ label: 'All' }, ...this.syms.map((s) => ({ label: ELEMENTS[s].name, color: ELEMENTS[s].color }))],
      set: (v) => (c.value = Math.max(0, Math.min(this.syms.length, Math.round(v)))),
      readout: () => {
        const { tally, count } = shown();
        const s = this.syms[c.value - 1];
        if (!s) return `${count.toLocaleString('en-US')} atoms drawn. Pick an element to see where it is.`;
        const n = tally[s] ?? 0;
        return n ? `${role[s] ?? ''} ${n.toLocaleString('en-US')} atoms here, ${percent(n / count)} of the total.` : `${role[s] ?? ''} There is none in this cut.`;
      },
    };
    this.control = c;
  }
  private syms: Sym[];

  update(dt: number) {
    const chosen = this.syms[this.control.value - 1];
    const k = 1 - Math.exp(-dt * 7);
    SYMS.forEach((s, i) => (this.weights.array[i] += ((!chosen || s === chosen ? 1 : 0) - this.weights.array[i]) * k));
  }
}
