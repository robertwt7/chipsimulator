# Chip Descent

Pick a real chip and zoom from the bench down to the nucleus of a single silicon atom in one continuous move. About 1,900 chips are here, from 1964 to 2026.

```sh
npm install
npm run dev
```

Open the printed address in a browser with WebGPU (current Chrome, Edge, Safari or Firefox). It falls back to WebGL 2; add `?webgl` to force that.

| Input | Does |
| --- | --- |
| Scroll or pinch | Zoom toward the chosen chip, or the one under the pointer |
| Drag | Orbit |
| Drag with the right button or Shift, or with two fingers | Move around |
| Click | Explain a part; click it again to go in |
| Up / Down | Previous / next stage |
| Home | Back to the bench |
| Search box | Find any chip |

Zoom out from the bench for a table of every chip in the catalogue at true size, or search for one by name, maker, year or process. Each opens into its package, die, logic, wiring, transistor and atoms (memory chips also open into their cells, from three-transistor DRAM to 232-layer flash), drawn with the process of its time: early flat transistors, later flat ones, FinFETs or nanosheets. The 555 timer, 741 amplifier and 7400 gates use bipolar transistors and show every part. "How chips are made", also on the big table, follows a wafer from melted silicon to loose chips. Zoom out once more for the cleanroom and the EUV machine that prints them, from its mirrors down to a single drop of tin, or to the atoms of the mask. Where a size or process was never published, the page says so and shows a typical one.

The catalogue comes from Wikipedia, under CC BY-SA 4.0. [docs/facts.md](docs/facts.md) explains what is known and what is filled in.

**Slow?** The line at the bottom of the page names the graphics card in use. If it is not your fast one: turn on hardware acceleration in the browser, and on Windows set the browser to "High performance" under Settings, System, Display, Graphics. Then restart the browser. A browser running inside WSL usually has no access to the card, so open the address in your Windows browser.

`npm run build` writes a static site to `dist/`. `npm run check` typechecks, tests, and renders every stage on WebGPU. `npm run e2e` drives the interface. The two render scripts need `npx playwright install chromium` once.

Contributor and agent guide: [AGENTS.md](AGENTS.md). Where the numbers come from: [docs/facts.md](docs/facts.md).
