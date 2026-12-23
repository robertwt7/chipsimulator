import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import { Engine } from './engine/engine';
import { attachInput } from './engine/input';
import type { Part, ToggleControl } from './engine/types';
import { HOME, registry } from './stages';
import { h } from './ui/dom';
import { Footer } from './ui/footer';
import { Labels } from './ui/labels';
import { Panel, sampler } from './ui/panel';
import { Ruler } from './ui/ruler';

const app = document.getElementById('app')!;
// The loading screen is in the page itself, so it shows while this script is still on its way.
const loading = app.querySelector<HTMLElement>('.loading')!;
const bar = loading.querySelector('i')!;
const params = new URLSearchParams(location.search);


async function start() {
  const sample = sampler();
  app.prepend(sample);
  const engine = new Engine(registry, HOME, params.has('webgl'), params.has('offscreen'));

  const enter = (p: Part) => {
    engine.stopTour();
    engine.flyTo(p.enter!);
  };
  /** First click explains a part, a second click on it goes in. */
  const open = (p: Part) => {
    engine.stopTour();
    if (p.toggles) {
      const c = engine.controls.find((x): x is ToggleControl => x.kind === 'toggle' && x.id === p.toggles);
      c?.set(!c.value);
    }
    if (engine.selected === p && p.enter) enter(p);
    else engine.select(p);
  };

  const ruler = new Ruler(engine);
  const panel = new Panel(engine, enter, open);
  const labels = new Labels(engine, open);
  const footer = new Footer(engine);

  const fromHash = () => location.hash.replace(/^#\/?/, '');
  if (registry.has(fromHash())) engine.jump(fromHash());
  await engine.init((k) => (bar.style.transform = `scaleX(${k})`));
  app.append(engine.canvas, labels.el, ruler.el, panel.el, footer.el);
  const point = attachInput(engine, open);

  const sideways = matchMedia('(max-height: 500px) and (orientation: landscape)');
  const layout = () => {
    if (innerWidth > 860 || sideways.matches) engine.setInset(ruler.el.offsetWidth, panel.el.offsetWidth, footer.el.offsetHeight - 30);
    // The panel covers the lower part of a phone. The picture runs a little way under its edge.
    else engine.setInset(0, 0, footer.el.offsetHeight, innerHeight * 0.46 - 8);
  };
  addEventListener('resize', layout);
  // The footer grows when its text wraps, and the picture has to make room.
  new ResizeObserver(layout).observe(footer.el);
  layout();

  let lastHash = '';
  /** Changing the title can take a browser a tenth of a second, so both wait until the zoom has come to rest. */
  const name = () => {
    const { id, title } = engine.current.def;
    if (id === lastHash || engine.flying || engine.held) return;
    lastHash = id;
    history.replaceState(null, '', `#/${id}`);
    document.title = `${title} | Chip Descent`;
  };
  engine.onChange = () => panel.render();
  engine.onFrame = () => {
    name();
    point();
    ruler.update();
    panel.update();
    labels.update();
    footer.update();
  };
  addEventListener('hashchange', () => {
    if (registry.has(fromHash()) && fromHash() !== engine.current.def.id) engine.flyTo(fromHash());
  });
  panel.render();
  document.documentElement.dataset.backend = engine.backend;
  (window as unknown as { chip: Engine }).chip = engine; // for the console and scripts/shots.mjs
  (window as unknown as { chipReadyAt: number }).chipReadyAt = performance.now();
  sample.remove();
  loading.classList.add('done');
  setTimeout(() => loading.remove(), 500);
}

start().catch((err) => {
  console.error(err);
  loading.replaceChildren(
    h('h1', {}, 'This browser could not start 3D graphics'),
    h('p', {}, 'Chip Descent needs WebGPU or WebGL 2. Turn on hardware acceleration in your browser settings, or open this page in a current version of Chrome, Edge, Firefox or Safari.'),
  );
});
