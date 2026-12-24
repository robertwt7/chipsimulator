# Chip Descent

Pick a real chip and zoom from the bench down to the nucleus of a single silicon atom in one continuous move. About 1,900 chips are here, from 1964 to 2026.

![The bench: well-known chips at true relative size, from a wafer-sized one to phone chips](docs/screenshots/bench.webp)

## One descent

Into a GeForce RTX 5090, in one move:

| | |
| --- | --- |
| ![The package, pulled apart](docs/screenshots/package.webp)<br>The package, pulled apart | ![Logic gates, and one bacterium for scale](docs/screenshots/logic.webp)<br>Logic gates, and one bacterium for scale |
| ![The lowest floors of copper wiring](docs/screenshots/wiring.webp)<br>The lowest floors of copper wiring | ![One transistor, with a strand of DNA](docs/screenshots/transistor.webp)<br>One transistor, with a strand of DNA |
| ![The same transistor, atom by atom](docs/screenshots/atoms.webp)<br>The same transistor, atom by atom | ![The nucleus of one silicon atom](docs/screenshots/nucleus.webp)<br>The nucleus of one silicon atom |

## Around it

| | |
| --- | --- |
| ![Every chip in the catalogue, at true size](docs/screenshots/every-chip.webp)<br>Every chip in the catalogue, at true size | ![How chips are made, from melted silicon](docs/screenshots/wafer.webp)<br>How chips are made, from melted silicon |

![The cleanroom, with the machine that prints chips and the table of chips beside it](docs/screenshots/cleanroom.webp)

## On a phone

<img src="docs/screenshots/phone-bench.webp" width="260" alt="The bench on a phone"> <img src="docs/screenshots/phone-transistor.webp" width="260" alt="A transistor on a phone">

## Run it

```sh
npm install
npm run dev
```

Open the printed address in a browser with WebGPU (current Chrome, Edge, Safari or Firefox). It falls back to WebGL 2; add `?webgl` to force that.

| Input | Does |
| --- | --- |
| Scroll or pinch | Zoom toward the chosen chip, or the one nearest the pointer |
| Drag | Orbit |
| Drag with the right button or Shift, or with two fingers | Move around |
| Click | Explain a part; click it again to go in |
| Play the descent | Go all the way down into the chosen chip by itself |
| Up / Down | Previous / next stage |
| Home | Back to the bench |
| Search box | Find any chip |

Zoom out from the bench for a table of every chip in the catalogue at true size, or search for one by name, maker, year or process. Each opens into its package, die, logic, wiring, transistor and atoms (memory chips also open into their cells, from three-transistor DRAM to 232-layer flash), drawn with the process of its time: early flat transistors, later flat ones, FinFETs or nanosheets. The 555 timer, 741 amplifier and 7400 gates use bipolar transistors and show every part. "How chips are made", also on the big table, follows a wafer from melted silicon to loose chips. Zoom out once more for the cleanroom and the EUV machine that prints them, from its mirrors down to a single drop of tin, or to the atoms of the mask. Where a size or process was never published, the page says so and shows a typical one.

The catalogue comes from Wikipedia, under CC BY-SA 4.0. [docs/facts.md](docs/facts.md) explains what is known and what is filled in.

**Slow?** The line at the bottom of the page names the graphics card in use. If it is not your fast one: turn on hardware acceleration in the browser, and on Windows set the browser to "High performance" under Settings, System, Display, Graphics. Then restart the browser. A browser running inside WSL usually has no access to the card, so open the address in your Windows browser.

`npm run build` writes a static site to `dist/`. `npm run check` typechecks, tests, and renders every stage on WebGPU. `npm run e2e` drives the interface. The two render scripts need `npx playwright install chromium` once.

Contributor and agent guide: [AGENTS.md](AGENTS.md). Where the numbers come from: [docs/facts.md](docs/facts.md).

## License

The code is under the [MIT license](LICENSE): use it as you like, and keep the copyright notice with it.

The chip records in `src/catalogue/data.json` and `scripts/catalogue/*.json` are not covered by it. They come from Wikipedia and pages like it, and stay under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); [docs/facts.md](docs/facts.md) lists the sources.
