// Drives the real interface with mouse, wheel and keyboard. Usage: npm run e2e
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + '?webgl';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await mkdir('shots', { recursive: true });
const errors = [];

async function open(viewport, hash = '') {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url + hash);
  await page.waitForFunction(() => window.chip, null, { timeout: 240_000 });
  await page.waitForSelector('.loading', { state: 'detached' });
  return page;
}
const stage = (p) => p.evaluate(() => window.chip.current.def.id);
const arrive = (p, id) =>
  p.waitForFunction((want) => window.chip.current.def.id === want && !window.chip.flying, id, { timeout: 120_000 });
/** Screen position of a part's first box, from the engine's own camera. */
const where = (p, id) => p.evaluate((i) => { const s = window.chip.labelSpots().find((l) => l.part.id === i); return [s.x, s.y]; }, id);
const step = (s) => console.log('ok  ', s);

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
assert.equal(await page.locator('.tag:visible', { hasText: 'Bank card' }).count(), 0);
await page.getByRole('button', { name: 'Familiar objects' }).click();
await page.locator('.tag:visible', { hasText: 'Bank card' }).waitFor();
step('familiar objects switch hides and shows them');

await page.getByRole('button', { name: 'Play the descent' }).click();
await page.waitForFunction(() => window.chip.current.def.id === 'a20-pro/package', null, { timeout: 180_000 });
await page.getByRole('button', { name: 'Stop' }).click();
assert.equal(await page.evaluate(() => window.chip.touring), false);
step('the tour descends and stops');

await page.keyboard.press('Home');
await arrive(page, 'bench');
await page.getByRole('searchbox').fill('motorola 68000');
await page.locator('.finder li button').first().click();
await arrive(page, 'motorola-68000/package');
await page.keyboard.press('ArrowUp');
await arrive(page, 'archive');
assert.equal(await page.getByRole('searchbox').inputValue(), 'motorola 68000');
step('search opens a catalogue chip, and is still there on the way back');
await page.close();

const phone = await open({ width: 390, height: 844 }, '#/a20-pro/channel');
assert.equal(await stage(phone), 'a20-pro/channel');
await phone.waitForTimeout(3000);
const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
assert.ok(overflow <= 0, `page overflows by ${overflow}px`);
await phone.screenshot({ path: 'shots/e2e-mobile.png', timeout: 120_000 });
step('deep link and mobile layout');

await phone.close();
const deep = await open({ width: 1100, height: 700 }, '#/intel-8086/slice');
assert.equal(await stage(deep), 'intel-8086/slice');
step('a link opens a catalogue chip at its atoms');

await browser.close();
await server.close();
assert.deepEqual([...new Set(errors)], []);
console.log('all passed');
