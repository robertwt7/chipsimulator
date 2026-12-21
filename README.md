# Chip Descent

Zoom from the largest chip ever made down to a single silicon atom, in one continuous move.

```sh
npm install
npm run dev
```

Open the printed address in a browser with WebGPU (current Chrome, Edge, Safari or Firefox). It falls back to WebGL 2; add `?webgl` to force that.

| Input | Does |
| --- | --- |
| Scroll or pinch | Zoom |
| Drag | Orbit |
| Click | Explain a part; click it again to go in |
| Up / Down | Previous / next stage |
| Home | Back to the bench |

Three routes leave the bench: the 2 nm phone chip (all the way to atoms), the wafer-scale chip, and the 1971 Intel 4004.

`npm run build` writes a static site to `dist/`. `npm run check` typechecks, tests, and renders every stage on WebGPU. `npm run e2e` drives the interface. The two render scripts need `npx playwright install chromium` once.

Contributor and agent guide: [AGENTS.md](AGENTS.md). Where the numbers come from: [docs/facts.md](docs/facts.md).
