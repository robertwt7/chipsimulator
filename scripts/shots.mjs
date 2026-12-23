// Renders stages headlessly and fails on any console error.
// Usage: npm run shots -- [stage ids, "id:zoom" or "id@control,control=value", "...~seconds"...] [--gpu] [--size=1440x900] [--url=http://...] [--jobs=4] [--lite]
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const flag = (k) => args.find((a) => a.startsWith(`--${k}`))?.split('=')[1];
const gpu = args.includes('--gpu');
/** The picture phones get. */
const lite = args.includes('--lite');
const [width, height] = (flag('size') ?? '1440x900').split('x').map(Number);
// Several browsers share the work. Each draws on the processor, so more than a few only get in each other's way.
const jobs = Number(flag('jobs') ?? 4);
const only = args.filter((a) => !a.startsWith('--'));

let server;
let url = flag('url');
if (!url) {
  server = await createServer({ server: { port: 0 }, logLevel: 'error' });
  await server.listen();
  url = server.resolvedUrls.local[0];
}
const launch = () => chromium.launch({
  channel: gpu ? 'chromium' : undefined,
  args: gpu
    ? // Compositing must go through Vulkan too, or headless Chromium drops the WebGPU device.
      ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog', '--use-vulkan=swiftshader', '--use-angle=vulkan', '--disable-vulkan-surface', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const errors = [];
async function open() {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver Message') && errors.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  await page.goto(url + (gpu ? '?offscreen' : '?webgl') + (lite ? '&lite' : ''));
  await page.waitForFunction(() => window.chip, null, { timeout: 240_000 });
  return { browser, page };
}
const first = await open();
console.log('backend:', await first.page.evaluate(() => window.chip.backend));
await mkdir('shots', { recursive: true });
const ids = only.length ? [...only] : await first.page.evaluate(() => [...window.chip.reg.values()].filter((s, i, all) => all.findIndex((o) => (o.model ?? o.id) === (s.model ?? s.id)) === i).map((s) => s.id));
async function work({ browser, page }) {
  for (let id; (id = ids.shift()); ) {
    // "a:0.3" stops at 0.3x stage a's width, for checking transitions.
    // "a@cut,vg=0.2" flips toggles and sets sliders by control id.
    // "a@fire~2.5" shows what is on screen 2.5 seconds later.
    const [setup, after] = id.split('~');
    const [place, sets] = setup.split('@');
    const [stage, k] = place.split(':');
    await page.evaluate(([s, z]) => {
      window.chip.jump(s);
      if (z) window.chip.scrubTo(window.chip.width * z);
    }, [stage, Number(k ?? 0)]);
    if (!gpu) await page.waitForFunction(() => window.chip.settled, null, { timeout: 120_000 });
    if (!gpu) await page.waitForTimeout(800);
    if (sets) {
      await page.evaluate((list) => {
        if (window.chip.offscreen) window.chip.frame(performance.now());
        for (const [name, v] of list.split(',').map((x) => x.split('='))) {
          const c = window.chip.controls.find((x) => x.id === name);
          if (!c) throw new Error(`No control "${name}"`);
          c.set(v === undefined ? !c.value : Number(v));
        }
      }, sets);
      if (!after && gpu) await page.evaluate(() => { for (let i = 0; i < 240; i++) window.chip.advance(0.05); });
      else if (!after) await page.waitForTimeout(4000);
    }
    if (after) await page.evaluate((s) => {
      // Off screen nothing is built until the first frame.
      if (window.chip.offscreen) window.chip.frame(performance.now());
      for (let i = 0; i < s * 20; i++) window.chip.advance(0.05);
    }, Number(after));
    const path = `shots/${id.replace(/[:/@,=~]/g, '-')}${gpu ? '-gpu' : ''}${lite ? '-lite' : ''}${width < 800 ? '-m' : ''}.png`;
    if (gpu) {
      // No interface in these: they read the 3D image straight back from the GPU.
      const data = await page.evaluate(async () => {
        // The first frame after a jump in time still shows the values before it.
        await window.chip.capture();
        const { width, height, data } = await window.chip.capture();
        const c = new OffscreenCanvas(width, height);
        const img = new ImageData(width, height);
        const stride = data.length / height; // rows may be padded
        for (let y = 0; y < height; y++) img.data.set(data.subarray(y * stride, y * stride + width * 4), y * width * 4);
        c.getContext('2d').putImageData(img, 0, 0);
        const bytes = new Uint8Array(await (await c.convertToBlob()).arrayBuffer());
        let s = '';
        for (const b of bytes) s += String.fromCharCode(b);
        return btoa(s);
      });
      await writeFile(path, Buffer.from(data, 'base64'));
    } else await page.screenshot({ path, timeout: 120_000 });
    console.log('shot', id);
  }
  await browser.close();
}
// The rest open while the first is already at work.
const more = Math.min(jobs, Math.ceil(ids.length / 4)) - 1;
await Promise.all([work(first), ...Array.from({ length: Math.max(0, more) }, async () => work(await open()))]);
await server?.close();
const uniq = [...new Set(errors)];
if (uniq.length) {
  console.log(uniq.slice(0, 20).join('\n').slice(0, 6000));
  process.exitCode = 1;
}
