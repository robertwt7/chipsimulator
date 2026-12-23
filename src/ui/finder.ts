import { ALL, doorOf, processOf, type Entry } from '../catalogue';
import { h } from './dom';

const KINDS: [Entry['kind'] | '', string][] = [['', 'All kinds'], ['cpu', 'Processors'], ['gpu', 'Graphics'], ['soc', 'Phones and devices'], ['mcu', 'Microcontrollers'], ['sound', 'Sound'], ['support', 'Support chips'], ['dsp', 'Signal processors'], ['basic', 'Timers, amplifiers, gates'], ['memory', 'Memory'], ['fpga', 'Programmable logic'], ['ai', 'AI'], ['sensor', 'Image sensors']];
const DECADES = ['1950', '1960', '1970', '1980', '1990', '2000', '2010', '2020'].filter((d) => ALL.some((e) => Math.floor(e.year / 10) * 10 === Number(d)));
const PAGE = 40;

const plain = (s: string) => s.toLowerCase().replace(/[μµ]/g, 'u').replace(/[^a-z0-9. ]+/g, ' ');
const INDEX = ALL.map((e) => ({ e, text: plain([e.maker, e.name, e.year, processOf(e), processOf(e).replace(' ', ''), e.cap, e.mem, ...(e.also ?? [])].join(' ')) }));

/** Search over every chip. One instance lives as long as the page, so a search survives a trip into a chip. */
export class Finder {
  readonly el: HTMLElement;
  private query = h('input', { type: 'search', placeholder: 'Name, maker, year or process', 'aria-label': 'Search all chips', autocomplete: 'off', spellcheck: 'false' });
  private kind = h('select', { 'aria-label': 'Kind of chip' }, ...KINDS.map(([v, name]) => h('option', { value: v }, name)));
  private decade = h('select', { 'aria-label': 'Decade' }, h('option', { value: '' }, 'Any year'), ...DECADES.map((d) => h('option', { value: d }, `${d}s`)));
  private list = h('ul', {});
  private status = h('p', { class: 'finder-count', role: 'status' });
  private more = h('button', { type: 'button', onclick: () => this.show(this.shown + PAGE) }, 'Show more');
  private shown = PAGE;

  constructor(private go: (stage: string) => void) {
    const reset = () => this.show(PAGE);
    this.query.addEventListener('input', reset);
    this.kind.addEventListener('change', reset);
    this.decade.addEventListener('change', reset);
    this.el = h('section', { class: 'finder' }, h('h2', {}, 'Find any chip'), this.query, h('div', { class: 'finder-filters' }, this.kind, this.decade), this.status, this.list, this.more);
    reset();
  }

  private show(n: number) {
    this.shown = n;
    const words = plain(this.query.value).split(' ').filter(Boolean);
    const hits = INDEX.filter(({ e, text }) => (!this.kind.value || e.kind === this.kind.value) && (!this.decade.value || Math.floor(e.year / 10) * 10 === Number(this.decade.value)) && words.every((w) => text.includes(w)));
    // A name that starts with what was typed comes before one that only mentions it.
    const typed = plain(this.query.value).trim();
    if (typed) hits.sort((a, b) => Number(!` ${plain(a.e.name)} `.includes(` ${typed} `)) - Number(!` ${plain(b.e.name)} `.includes(` ${typed} `)));
    this.status.textContent = hits.length ? `${hits.length.toLocaleString('en-US')} ${hits.length === 1 ? 'chip' : 'chips'}` : 'Nothing matches. Try a maker, a year, or part of the name.';
    this.list.replaceChildren(
      ...hits.slice(0, n).map(({ e }) => h('li', {}, h('button', { type: 'button', onclick: () => this.go(doorOf(e)) }, h('span', {}, e.name.startsWith(e.maker) || e.name.includes(e.maker) ? e.name : `${e.maker} ${e.name}`), h('small', {}, `${e.year}, ${e.guess?.includes('n') ? 'process unknown' : processOf(e)}`)))),
    );
    this.more.hidden = hits.length <= n;
  }
}
