# Chip Descent

Pick a real chip, from the largest ever made to the one in a phone, and zoom from the bench down to a single silicon atom in one continuous move.

```sh
npm install
npm run dev
```

Open the printed address in a browser with WebGPU (current Chrome, Edge, Safari or Firefox). It falls back to WebGL 2; add `?webgl` to force that.

| Input | Does |
| --- | --- |
| Scroll or pinch | Zoom toward the chosen chip, or the one under the pointer |
| Drag | Orbit |
| Click | Explain a part; click it again to go in |
| Up / Down | Previous / next stage |
| Home | Back to the bench |

Sixteen modern chips on 2, 3, 4, 5 and 8 nm processes go all the way to atoms. The 1971 Intel 4004 stops at its one kind of transistor.

**Slow?** The line at the bottom of the page names the graphics card in use. If it is not your fast one: turn on hardware acceleration in the browser, and on Windows set the browser to "High performance" under Settings, System, Display, Graphics. Then restart the browser. A browser running inside WSL usually has no access to the card, so open the address in your Windows browser.

`npm run build` writes a static site to `dist/`. `npm run check` typechecks, tests, and renders every stage on WebGPU. `npm run e2e` drives the interface. The two render scripts need `npx playwright install chromium` once.

Contributor and agent guide: [AGENTS.md](AGENTS.md). Where the numbers come from: [docs/facts.md](docs/facts.md).
