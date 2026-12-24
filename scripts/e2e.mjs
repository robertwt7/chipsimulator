// Drives the real interface with mouse, wheel and keyboard. Usage: npm run e2e [-- visit names, such as points touches]
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + '?webgl';
await mkdir('shots', { recursive: true });
const errors = [];
const browsers = [];

async function open(viewport, hash = '', more = {}) {
  // One browser each: pages of the same browser queue up for one drawing process.
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  browsers.push(browser);
  const page = await browser.newPage({ viewport, ...more });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url + hash);
  await page.waitForFunction(() => window.chip, null, { timeout: 240_000 });
  await page.waitForSelector('.loading', { state: 'detached' });
  return page;
}
const stage = (p) => p.evaluate(() => window.chip.current.def.id);
const arrive = (p, id) =>
  p.waitForFunction((want) => window.chip.current.def.id === want && !window.chip.flying, id, { timeout: 90_000 }).catch(async () => {
    throw new Error(`never arrived at ${id}: ${await p.evaluate(() => { const c = window.chip; return JSON.stringify({ at: c.current.def.id, pending: c.pending, z: c.z, target: c.target, fps: c.fps, ready: c.ready, next: c.next?.id }); })}`);
  });
/** Screen position of a part's first box, from the engine's own camera. */
const where = (p, id) => p.evaluate((i) => { const s = window.chip.labelSpots().find((l) => l.part.id === i); return [s.x, s.y]; }, id);
const step = (s) => console.log('ok  ', s);

const names = (p) => p.evaluate(() => [...document.querySelectorAll('.peek')].filter((e) => !e.hidden).map((e) => e.textContent));
/** A chip without a label of its own and with none lying over it, near the middle of the table. */
const plainChip = (p) => p.evaluate(() => {
  const c = window.chip;
  for (const part of c.current.def.parts.filter((q) => q.label === false).slice(900)) {
    const { x, y } = c.spotOf(part);
    if (document.elementFromPoint(x, y) === c.canvas) return { x, y, id: part.id, name: part.name };
  }
});

const still = async (p) => {
  let last = '';
  for (;;) {
    const now = await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(JSON.stringify(window.chip.labelSpots().slice(0, 3).map((s) => [Math.round(s.x), Math.round(s.y)])))))));
    if (now === last) return;
    last = now;
  }
};
/** Where a chip is on the screen, and how the view is turned and zoomed. */
const pose = (p) => p.evaluate(() => { const c = window.chip, s = c.spotOf(c.current.def.parts.find((q) => /^Apple M(5|1 Ultra)$/.test(q.name))); return { x: s.x, y: s.y, yaw: c.orbit.tyaw, pitch: c.orbit.tpitch, width: c.target }; });
/** Waits until that chip has followed the pointer, near enough: things further away move less. */
const moved = async (p, from, dx, dy) => {
  await still(p);
  const now = await pose(p);
  assert.ok(Math.abs(now.x - from.x - dx) < 12 + Math.abs(dx) * 0.3 && Math.abs(now.y - from.y - dy) < 12 + Math.abs(dy) * 0.3, `moved ${Math.round(now.x - from.x)}, ${Math.round(now.y - from.y)} instead of ${dx}, ${dy}`);
  assert.deepEqual([now.yaw, now.pitch], [from.yaw, from.pitch], 'the view must not turn');
  assert.ok(Math.abs(now.width - from.width) < 0.02, 'the view must not zoom');
};

/** Moving the view sideways, in each way a mouse can. */
async function slides() {
  const page = await open({ width: 1000, height: 640 });
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  const drag = async (dx, dy, o = {}, at = [330, 440]) => {
    assert.equal(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('button, a, input')?.className ?? '', at).then((c) => /tag|^$/.test(c)), true, 'the drag must not begin on a button');
    await page.mouse.move(...at);
    await page.mouse.down(o);
    await page.mouse.move(at[0] + dx, at[1] + dy, { steps: 6 });
    await page.mouse.up(o);
  };
  let from = await pose(page);
  await drag(90, -70, { button: 'right' });
  await moved(page, from, 90, -70);
  step('dragging with the right button moves the view and does not turn it');
  from = await pose(page);
  await page.keyboard.down('Shift');
  await drag(-60, 50);
  await page.keyboard.up('Shift');
  await moved(page, from, -60, 50);
  await page.click('.actions .move');
  from = await pose(page);
  await drag(-50, 0);
  await moved(page, from, -50, 0);
  await page.click('.actions .move');
  await drag(60, 0);
  assert.notEqual((await pose(page)).yaw, from.yaw);
  step('so do Shift and the button, and an ordinary drag still turns');
  await page.keyboard.press('Home');
  await arrive(page, 'bench');
  await still(page);
  const tag = await page.locator('.tag:visible', { hasText: 'Apple M5' }).boundingBox();
  await drag(70, 0, { button: 'right' }, [tag.x + tag.width / 2, tag.y + tag.height / 2]);
  await still(page);
  const again = await page.locator('.tag:visible', { hasText: 'Apple M5' }).boundingBox();
  await drag(70, 0, {}, [again.x + again.width / 2, again.y + again.height / 2]);
  assert.equal(await page.evaluate(() => window.chip.selected), null, 'a drag that begins on a label must not pick it');
  step('a drag can begin on a label');
  await page.keyboard.press('Home');
  await arrive(page, 'bench');
  // With the big chip out of sight, zooming in over bare table goes to a chip that is near.
  await drag(0, 170, { button: 'right' });
  await still(page);
  assert.ok(await page.evaluate(() => window.chip.panned));
  const [x, y] = await where(page, 'rtx-3080');
  await page.mouse.move(x + 40, y + 45);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -240);
  await page.waitForFunction(() => window.chip.path.some((s) => s.def.id === 'rtx-3080'), null, { timeout: 30_000 });
  step('after moving, zooming in goes to what is near the pointer');
  return page;
}

/** Each visit has a page of its own, so they can all run at once. */
async function travels() {
  const page = await open({ width: 1100, height: 700 });
  assert.equal(await stage(page), 'bench');
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);

  const nav = await page.evaluate(() => performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd);
  console.log(`      page usable ${Math.round(await page.evaluate(() => window.chipReadyAt) - nav)} ms after load, on a software renderer`);

  let [x, y] = await where(page, 'rtx-5090');
  await page.mouse.click(x, y + 6);
  await page.waitForSelector('.part h2:text("GeForce RTX 5090")');
  await page.waitForSelector('.actions .primary:text("Zoom into GeForce RTX 5090")');
  step('clicking a chip selects it and aims the zoom');
  await page.mouse.move(400, 200);
  for (let i = 0; i < 2; i++) await page.mouse.wheel(0, -240);
  await arrive(page, 'rtx-5090/package');
  step('scrolling then goes to the clicked chip, wherever the pointer is');

  await page.keyboard.press('Home');
  await arrive(page, 'bench');
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  [x, y] = await where(page, 'ryzen-9950x');
  await page.mouse.move(x, y + 4);
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, -240);
  await page.waitForFunction(() => window.chip.path.some((s) => s.def.id === 'ryzen-9950x'), null, { timeout: 60_000 });
  assert.equal(await page.evaluate(() => { const { path } = window.chip; return path[path.findIndex((s) => s.def.id === 'bench') + 1].def.id; }), 'ryzen-9950x/package');
  step('with nothing selected, scrolling goes to the chip under the pointer');
  await page.keyboard.press('Home');
  await arrive(page, 'bench');
  // Labels cover the chips, so the wheel has to work over them and mean the chip they name.
  await page.locator('.tag', { hasText: 'NVIDIA H100' }).hover();
  for (let i = 0; i < 2; i++) await page.mouse.wheel(0, -240);
  await arrive(page, 'h100/package');
  step('scrolling over a label goes to the chip it names');
  await page.keyboard.press('Home');
  await arrive(page, 'bench');
  await page.locator('.menu button', { hasText: 'Cerebras WSE-3' }).click();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await arrive(page, 'wse-3');
  step('the chip list selects and opens');

  return page;
}
async function works() {
  const page = await open({ width: 900, height: 600 });
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  await page.evaluate(() => window.chip.flyTo('a20-pro/transistor'));
  await arrive(page, 'a20-pro/transistor');
  step('hops branches through the bench');
  assert.equal(new URL(page.url()).hash, '#/a20-pro/transistor');
  await page.locator('input[type=range]').fill('0');
  await page.waitForFunction(() => /^Off/.test(document.querySelector('.readout')?.textContent), null, { timeout: 60_000 });
  await page.screenshot({ path: 'shots/e2e-off.png', timeout: 120_000 });
  step('gate voltage slider turns the transistor off');

  await page.locator('.ruler-stops button', { hasText: 'One logic gate' }).click();
  await arrive(page, 'a20-pro/cell');
  return page;
}
async function clocks() {
  const page = await open({ width: 900, height: 600 }, '#/a20-pro/cell');
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  await page.getByRole('switch', { name: 'Run a clock' }).click();
  const before = await page.getByRole('switch', { name: 'Input is 1' }).getAttribute('aria-checked');
  await page.locator('.tag', { hasText: 'Input' }).click();
  await page.waitForFunction((b) => document.querySelector('.switch').getAttribute('aria-checked') !== b, before);
  step('clicking the input wire flips the inverter');

  await page.mouse.move(520, 350);
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -240);
  await page.waitForFunction(() => window.chip.current.def.id !== 'a20-pro/cell', null, { timeout: 60_000 });
  step(`wheel zooms (now at ${await stage(page)})`);
  await page.keyboard.press('Home');
  await arrive(page, 'bench');
  await page.keyboard.press('ArrowDown');
  await arrive(page, 'a20-pro/package');
  step('keyboard moves between stages');

  return page;
}
async function turns() {
  const page = await open({ width: 1100, height: 700 });
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  const yaw = () => page.evaluate(() => window.chip.camera.position.x);
  const y0 = await yaw();
  await page.mouse.move(500, 300);
  await page.mouse.down();
  await page.mouse.move(640, 320, { steps: 5 });
  await page.mouse.up();
  await page.waitForFunction((v) => Math.abs(window.chip.camera.position.x - v) > 1, y0, { timeout: 60_000 });
  assert.equal(await page.locator('.part').count(), 0, 'a drag must not select');
  step('dragging orbits without selecting');

  await page.getByRole('button', { name: 'Familiar objects' }).click();
  await page.keyboard.press('Home');
  await arrive(page, 'bench');
  await page.locator('.tag', { hasText: 'Bank card' }).waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Familiar objects' }).click();
  await page.locator('.tag:visible', { hasText: 'Bank card' }).waitFor();
  step('familiar objects switch hides and shows them');

  return page;
}
async function tours() {
  const page = await open({ width: 1100, height: 700 });
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  await page.getByRole('button', { name: 'Play the descent' }).click();
  await page.waitForFunction(() => window.chip.current.def.id === 'a20-pro/package', null, { timeout: 180_000 });
  await page.getByRole('button', { name: 'Stop' }).click();
  assert.equal(await page.evaluate(() => window.chip.touring), false);
  step('the tour descends and stops');

  return page;
}
/** Plays the tour from the table, and says which stage it goes into. */
async function played(page) {
  await page.getByRole('button', { name: 'Play the descent' }).click();
  await page.waitForFunction(() => window.chip.touring && !window.chip.current.def.id.includes('/'), null, { timeout: 30_000 });
  const id = await page.waitForFunction(() => window.chip.touring && !window.chip.flying && window.chip.current.def.id.includes('/') && window.chip.current.def.id, null, { timeout: 40_000 });
  await page.getByRole('button', { name: 'Stop' }).click();
  return id.jsonValue();
}
async function picks() {
  const page = await open({ width: 1100, height: 700 });
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  const [x, y] = await where(page, 'rtx-5090');
  await page.mouse.click(x, y + 6);
  await page.waitForSelector('.part h2:text("GeForce RTX 5090")');
  assert.equal(await played(page), 'rtx-5090/package');
  step('the tour goes into the chip picked on the bench');
  return page;
}
async function finds() {
  const page = await open({ width: 1100, height: 700 });
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  await page.getByRole('searchbox').fill('motorola 68000');
  await page.locator('.finder li button').first().click();
  await arrive(page, 'motorola-68000/package');
  assert.equal(await played(page), 'motorola-68000/package');
  step('the tour goes into a chip found by searching');

  // Pressed at once, while the view is still on its way to the next chip.
  await page.keyboard.press('ArrowUp');
  await arrive(page, 'archive');
  await page.getByRole('searchbox').fill('intel 4004');
  await page.locator('.finder li button').first().click();
  await page.getByRole('button', { name: 'Play the descent' }).click();
  await page.waitForFunction(() => window.chip.touring && !window.chip.flying && window.chip.current.def.id === 'i4004', null, { timeout: 40_000 });
  step('the tour can start on the way to a chip');
  return page;
}
/** With nothing picked, zooming in goes to what the pointer is on, however far in the view already is. */
async function follows() {
  const page = await open({ width: 1100, height: 700 });
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  const spot = (id) => page.evaluate((i) => { const c = window.chip, s = c.spotOf(c.path.find((p) => p.def.id === 'bench').def.parts.find((q) => q.id === i)); return [s.x, s.y]; }, id);
  const aimed = () => page.evaluate(() => { const { path } = window.chip; return path[path.findIndex((s) => s.def.finder && !path.some((o) => o !== s && o.def.finder && o.def.parent === s.def.id)) + 1].def.id; });
  /** Turns the wheel and waits until the zoom rests. `by` is in tenths of the width, more or less. */
  const wheel = async (by) => {
    await page.mouse.wheel(0, by);
    await page.waitForTimeout(100);
    await page.waitForFunction(() => window.chip.z === window.chip.target, null, { timeout: 40_000 });
    await still(page);
  };
  const home = await spot('rtx-5090');
  let [x, y] = await spot('ryzen-9950x');
  await page.mouse.move(x, y + 4);
  await wheel(-200);
  assert.equal(await aimed(), 'ryzen-9950x/package');
  assert.ok(await page.evaluate(() => window.chip.width < window.chip.current.width * 0.5 && window.chip.current.def.id === 'bench'));
  // Part of the way in, another chip.
  [x, y] = await spot('h100');
  await page.mouse.move(x, y);
  await wheel(-30);
  assert.equal(await aimed(), 'h100/package');
  const [x1, y1] = await spot('h100');
  assert.ok(Math.hypot(x1 - x, y1 - y) < 25, `the chip must stay under the pointer, and went from ${[x, y].map(Math.round)} to ${[x1, y1].map(Math.round)}`);
  step('part of the way in, zooming goes to the chip now under the pointer, and it stays there');

  // The H100 is large, so its own scene has begun by now. The table is still in view, and still counts.
  await wheel(-90);
  assert.equal(await stage(page), 'h100/package');
  await page.mouse.move(360, 160);
  await wheel(-10);
  assert.equal(await aimed(), 'm5/package');
  step('and for as long as the table can be seen');

  await wheel(200);
  [x, y] = await spot('m1');
  await page.mouse.move(x + 14, y + 34);
  await wheel(-60);
  assert.equal(await aimed(), 'm1/package');
  step('over bare table, it goes to the nearest chip');

  await page.mouse.move(400, 300);
  await wheel(250);
  await wheel(60);
  assert.equal(await stage(page), 'bench');
  await page.evaluate(() => window.chip.scrubTo(window.chip.current.width));
  await page.waitForFunction(() => window.chip.z === window.chip.target);
  await still(page);
  const back = await spot('rtx-5090');
  assert.ok(Math.hypot(back[0] - home[0], back[1] - home[1]) < 3, 'zoomed out, the table must be back in the middle');
  step('zooming out puts the table back in the middle');
  return page;
}
async function searches() {
  const page = await open({ width: 1100, height: 700 });
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  await page.getByRole('searchbox').fill('motorola 68000');
  await page.locator('.finder li button').first().click();
  await arrive(page, 'motorola-68000/package');
  await page.keyboard.press('ArrowUp');
  await arrive(page, 'archive');
  assert.equal(await page.getByRole('searchbox').inputValue(), 'motorola 68000');
  step('search opens a catalogue chip, and is still there on the way back');
  return page;
}
async function points() {
  const page = await open({ width: 1100, height: 700 }, '#/archive');
  await page.waitForFunction(() => window.chip.labelSpots().length > 3);
  const { x, y, id, name } = await plainChip(page);
  await page.mouse.move(x, y);
  await page.waitForFunction((i) => window.chip.hovered?.id === i, id);
  assert.ok((await names(page))[0]?.startsWith(name));
  assert.equal(await page.locator('.part').count(), 0, 'pointing must not select');
  step('pointing at any chip on the big table shows its name');
  return page;
}
async function touches() {
  const touch = await open({ width: 390, height: 844 }, '#/archive', { hasTouch: true, isMobile: true });
  await touch.waitForFunction(() => window.chip.labelSpots().length > 3);
  const { x, y, id, name } = await plainChip(touch);
  const finger = await touch.context().newCDPSession(touch);
  const send = (type, ...at) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([a, b]) => ({ x: a, y: b })) });
  await send('touchStart', [x + 50, y + 60]);
  await touch.waitForFunction(() => window.chip.reading);
  await send('touchMove', [x, y + 44]);
  await touch.waitForFunction((i) => window.chip.hovered?.id === i, id);
  assert.ok((await names(touch))[0]?.startsWith(name));
  await send('touchEnd');
  await touch.waitForFunction((n) => document.querySelector('.part h2')?.textContent.replaceAll('\u00a0', ' ') === n, name);
  step('a finger held down reads names, and picks one when lifted');
  const spread = async (from, to) => {
    const at = (d) => [[195 - d, 180], [195 + d, 180]];
    await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from).map(([a, b], id) => ({ x: a, y: b, id })) });
    for (let k = 1; k <= 8; k++) await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(from + ((to - from) * k) / 8).map(([a, b], id) => ({ x: a, y: b, id })) });
    await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const wide = await touch.evaluate(() => window.chip.width);
  await spread(30, 120);
  await touch.waitForFunction((w) => !window.chip.flying && window.chip.width < w * 0.5, wide);
  await spread(120, 30);
  await touch.waitForFunction((w) => !window.chip.flying && window.chip.width > w * 0.8, wide);
  step('two fingers zoom in and out');
  // The middle between the two moves, and the space between them stays the same.
  const slide = async (dx, dy) => {
    const at = (k) => [[150 + dx * k, 180 + dy * k], [240 + dx * k, 180 + dy * k]].map(([x, y], id) => ({ x, y, id }));
    await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    for (let k = 1; k <= 8; k++) await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k / 8) });
    await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const start = await pose(touch);
  await slide(0, 60);
  await moved(touch, start, 0, 60);
  step('dragging with two fingers moves the view and does not turn it');
  await touch.keyboard.press('Escape');
  await still(touch);
  await touch.evaluate(() => window.chip.select(null));
  const label = touch.locator('.tag:visible', { hasText: 'Apple M1 Ultra' });
  const at = await label.boundingBox();
  await touch.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
  await touch.waitForSelector('.part h2:text("Apple M1 Ultra")');
  step('tapping a label picks what it names');
  assert.equal(await touch.evaluate(() => window.chip.pipeline), undefined, 'phones get the light picture');
  return touch;
}
async function readsOnPhone() {
  const phone = await open({ width: 390, height: 844 }, '#/a20-pro/channel', { hasTouch: true, isMobile: true });
  assert.equal(await stage(phone), 'a20-pro/channel');
  await phone.waitForTimeout(3000);
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 0, `page overflows by ${overflow}px`);
  await phone.screenshot({ path: 'shots/e2e-mobile.png', timeout: 120_000 });
  step('deep link and mobile layout');

  return phone;
}
async function followsLink() {
  const deep = await open({ width: 1100, height: 700 }, '#/intel-8086/slice');
  assert.equal(await stage(deep), 'intel-8086/slice');
  step('a link opens a catalogue chip at its atoms');
  return deep;
}
const visits = { travels, works, clocks, turns, tours, picks, finds, follows, searches, points, slides, touches, readsOnPhone, followsLink };
const chosen = process.argv.slice(2);
const queue = Object.keys(visits).filter((k) => !chosen.length || chosen.includes(k));
const failed = [];
// A few at a time. With more, frames get so slow that flights take minutes.
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let k; (k = queue.shift()); ) await visits[k]().then((page) => page.context().browser().close(), (e) => failed.push([k, e]));
}));


await Promise.all(browsers.map((b) => b.close()));
await server.close();
for (const [k, e] of failed) console.log(`FAILED ${k}: ${e.stack}`);
assert.equal(failed.length, 0, 'some visits failed');
assert.deepEqual([...new Set(errors)], []);
console.log('all passed');
