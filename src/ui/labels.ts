import type { Engine } from '../engine/engine';
import type { Part } from '../engine/types';
import { h } from './dom';

interface Tag {
  el: HTMLButtonElement;
  w: number;
}

/** Floating part names. Real buttons, so every part is reachable by keyboard. */
export class Labels {
  readonly el = h('div', { class: 'labels' });
  private tags = new Map<string, Tag>();
  private stage = '';
  private captions: HTMLElement[] = [];

  /** Names for whatever is pointed at or picked and has no label showing. */
  private peeks = [0, 1].map(() => h('div', { class: 'peek', hidden: true }, h('b', {}), h('small', {})));

  constructor(private engine: Engine, private open: (p: Part) => void) {}

  update() {
    const id = this.engine.current.def.id;
    if (id !== this.stage) {
      this.stage = id;
      this.tags.clear();
      this.captions = (this.engine.current.def.captions ?? []).map((c) => h('span', { class: 'caption' }, c.text));
      this.el.replaceChildren(...this.captions, ...this.peeks);
    }
    const aimed = this.engine.next?.id;
    const placed: [number, number, number][] = [];
    const seen = new Set<string>();
    // A phone has no room to stack labels, so crowded ones are left out. The panel lists every chip.
    const { w: wide, h: high } = this.engine.view;
    const small = wide <= 860;
    // Clear of the ruler's dots on a phone.
    const minX = small ? 46 : 8;
    const maxX = wide - 8;
    const spots = this.engine.captionSpots();
    let last = -99;
    this.captions.forEach((el, i) => {
      el.hidden = !spots[i] || Math.abs(spots[i].y - last) < 19;
      if (el.hidden) return;
      last = spots[i].y;
      const x = small ? Math.max(minX, spots[i].x) : spots[i].x;
      el.style.transform = `translate(${x.toFixed(1)}px, ${last.toFixed(1)}px)`;
      if (small) placed.push([x + 20, last, 44]);
    });
    const rank = (p: Part) => (p.id === this.engine.selected?.id ? 0 : p.enter && p.enter === aimed ? 1 : 2);
    const { left, right, bottom } = this.engine.margins;
    const all = this.engine.labelSpots().filter(({ x, y, extra }) => !extra || (x > left + 20 && x < wide - right - 20 && y > 34 && y < high - bottom));
    if (small) all.sort((a, b) => rank(a.part) - rank(b.part));
    // The many come last, and those already showing first, so names do not trade places while things move.
    const shown = (id: string) => (this.tags.get(id)?.el.hidden === false ? 0 : 1);
    if (all.some((s) => s.extra)) all.sort((a, b) => Number(a.extra) - Number(b.extra) || (a.extra ? shown(a.part.id) - shown(b.part.id) : 0));
    for (const { part, x, y, extra } of all) {
      if (extra) {
        // Measuring makes the page lay itself out, so guess first whether there is room.
        const w = this.tags.get(part.id)?.w ?? part.name.length * 6.5 + 12;
        if (placed.some(([px, py, pw]) => Math.abs(px - x) < (pw + w) / 2 + 8 && Math.abs(py - y + 24) < 25)) continue;
      }
      let tag = this.tags.get(part.id);
      if (!tag) {
        const el = h('button', { type: 'button', class: extra ? 'tag extra' : part.enter ? 'tag deep' : part.companion ? 'tag companion' : 'tag', onclick: () => this.open(part) }, part.tag ?? part.name);
        el.dataset.part = part.id;
        this.el.append(el);
        tag = { el, w: el.offsetWidth };
        this.tags.set(part.id, tag);
      }
      const cx = Math.min(maxX - tag.w / 2, Math.max(minX + tag.w / 2, x));
      // Earlier parts win: authors list the important ones first. Crowded labels step upward.
      let cy = y - (extra ? 24 : 30);
      const blocker = () => placed.find(([px, py, pw]) => Math.abs(px - cx) < (pw + tag!.w) / 2 + 6 && Math.abs(py - cy) < 27);
      for (let k = 0; k < (small || extra ? 1 : 4); k++) {
        const hit = blocker();
        if (!hit) break;
        cy = hit[1] - 28;
      }
      if (y < 0 || y > high || x < 0 || x > wide) continue;
      if ((small || extra) && (cy < 4 || blocker())) continue;
      placed.push([cx, cy, tag.w]);
      seen.add(part.id);
      tag.el.style.transform = `translate(${(cx - tag.w / 2).toFixed(1)}px, ${cy.toFixed(1)}px)`;
      tag.el.style.setProperty('--stem', `${Math.max(0, y - cy - 24).toFixed(0)}px`);
      tag.el.style.setProperty('--at', `${(x - cx + tag.w / 2).toFixed(0)}px`);
      tag.el.classList.toggle('aimed', !!part.enter && part.enter === aimed);
      tag.el.classList.toggle('on', this.engine.selected?.id === part.id || this.engine.hovered?.id === part.id);
    }
    for (const [pid, tag] of this.tags) tag.el.hidden = !seen.has(pid);
    const { hovered, selected } = this.engine;
    this.el.classList.toggle('reading', this.engine.reading);
    this.peek(0, hovered && !seen.has(hovered.id) ? hovered : null);
    this.peek(1, selected && selected !== hovered && !seen.has(selected.id) ? selected : null);
  }

  private peek(i: number, part: Part | null) {
    const el = this.peeks[i];
    const at = part && this.engine.spotOf(part);
    const { left, right } = this.engine.margins;
    const { w: wide, h: high } = this.engine.view;
    // While hovering, a big thing may have its middle out of sight. Its name then waits at the edge.
    el.hidden = !at || (i === 1 && (at.x < left || at.x > wide - right || at.y < 0 || at.y > high));
    if (el.hidden || !part || !at) return;
    const [name, brief] = el.children;
    if (name.textContent !== part.name) name.textContent = part.name;
    if (brief.textContent !== (part.brief ?? '')) brief.textContent = part.brief ?? '';
    const [w, tall] = [el.offsetWidth, el.offsetHeight];
    const cx = Math.max(left + 8 + w / 2, Math.min(wide - right - 8 - w / 2, at.x));
    const cy = Math.max(6, Math.min(high - tall - 6, at.y - tall - 12));
    el.style.transform = `translate(${(cx - w / 2).toFixed(1)}px, ${cy.toFixed(1)}px)`;
    el.style.setProperty('--stem', `${Math.max(0, at.y - cy - tall).toFixed(0)}px`);
    el.style.setProperty('--at', `${Math.max(0, Math.min(w, at.x - cx + w / 2)).toFixed(0)}px`);
  }
}
