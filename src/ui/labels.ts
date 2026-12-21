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

  constructor(private engine: Engine, private open: (p: Part) => void) {}

  update() {
    const id = this.engine.current.def.id;
    if (id !== this.stage) {
      this.stage = id;
      this.tags.clear();
      this.el.replaceChildren();
    }
    const placed: [number, number, number][] = [];
    const seen = new Set<string>();
    const minX = 8;
    const maxX = innerWidth - 8;
    for (const { part, x, y } of this.engine.labelSpots()) {
      let tag = this.tags.get(part.id);
      if (!tag) {
        const el = h('button', { type: 'button', class: part.enter ? 'tag deep' : part.companion ? 'tag companion' : 'tag', onclick: () => this.open(part) }, part.name);
        this.el.append(el);
        tag = { el, w: el.offsetWidth };
        this.tags.set(part.id, tag);
      }
      const cx = Math.min(maxX - tag.w / 2, Math.max(minX + tag.w / 2, x));
      // Earlier parts win: authors list the important ones first. Crowded labels step upward.
      let cy = y - 30;
      for (let k = 0; k < 4; k++) {
        const hit = placed.find(([px, py, pw]) => Math.abs(px - cx) < (pw + tag!.w) / 2 + 6 && Math.abs(py - cy) < 27);
        if (!hit) break;
        cy = hit[1] - 28;
      }
      if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) continue;
      placed.push([cx, cy, tag.w]);
      seen.add(part.id);
      tag.el.style.transform = `translate(${(cx - tag.w / 2).toFixed(1)}px, ${cy.toFixed(1)}px)`;
      tag.el.style.setProperty('--stem', `${Math.max(0, y - cy - 24).toFixed(0)}px`);
      tag.el.style.setProperty('--at', `${(x - cx + tag.w / 2).toFixed(0)}px`);
      tag.el.classList.toggle('on', this.engine.selected?.id === part.id);
    }
    for (const [pid, tag] of this.tags) tag.el.hidden = !seen.has(pid);
  }
}
