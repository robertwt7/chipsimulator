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

  constructor(private engine: Engine, private open: (p: Part) => void) {}

  update() {
    const id = this.engine.current.def.id;
    if (id !== this.stage) {
      this.stage = id;
      this.tags.clear();
      this.captions = (this.engine.current.def.captions ?? []).map((c) => h('span', { class: 'caption' }, c.text));
      this.el.replaceChildren(...this.captions);
    }
    const spots = this.engine.captionSpots();
    this.captions.forEach((el, i) => {
      el.hidden = !spots[i];
      if (spots[i]) el.style.transform = `translate(${spots[i].x.toFixed(1)}px, ${spots[i].y.toFixed(1)}px)`;
    });
    const aimed = this.engine.next?.id;
    const placed: [number, number, number][] = [];
    const seen = new Set<string>();
    const minX = 8;
    const maxX = innerWidth - 8;
    // A phone has no room to stack labels, so crowded ones are left out. The panel lists every chip.
    const small = innerWidth <= 860;
    const rank = (p: Part) => (p.id === this.engine.selected?.id ? 0 : p.enter && p.enter === aimed ? 1 : 2);
    const all = this.engine.labelSpots();
    if (small) all.sort((a, b) => rank(a.part) - rank(b.part));
    for (const { part, x, y } of all) {
      let tag = this.tags.get(part.id);
      if (!tag) {
        const el = h('button', { type: 'button', class: part.enter ? 'tag deep' : part.companion ? 'tag companion' : 'tag', onclick: () => this.open(part) }, part.tag ?? part.name);
        el.dataset.part = part.id;
        this.el.append(el);
        tag = { el, w: el.offsetWidth };
        this.tags.set(part.id, tag);
      }
      const cx = Math.min(maxX - tag.w / 2, Math.max(minX + tag.w / 2, x));
      // Earlier parts win: authors list the important ones first. Crowded labels step upward.
      let cy = y - 30;
      const blocker = () => placed.find(([px, py, pw]) => Math.abs(px - cx) < (pw + tag!.w) / 2 + 6 && Math.abs(py - cy) < 27);
      for (let k = 0; k < (small ? 1 : 4); k++) {
        const hit = blocker();
        if (!hit) break;
        cy = hit[1] - 28;
      }
      if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) continue;
      if (small && (cy < 4 || blocker())) continue;
      placed.push([cx, cy, tag.w]);
      seen.add(part.id);
      tag.el.style.transform = `translate(${(cx - tag.w / 2).toFixed(1)}px, ${cy.toFixed(1)}px)`;
      tag.el.style.setProperty('--stem', `${Math.max(0, y - cy - 24).toFixed(0)}px`);
      tag.el.style.setProperty('--at', `${(x - cx + tag.w / 2).toFixed(0)}px`);
      tag.el.classList.toggle('aimed', !!part.enter && part.enter === aimed);
      tag.el.classList.toggle('on', this.engine.selected?.id === part.id);
    }
    for (const [pid, tag] of this.tags) tag.el.hidden = !seen.has(pid);
  }
}
