# Chip Descent

One continuous zoom from a cleanroom (15 m view), to a table of 1,900 chips (2 m), then through a bench of the best known (0.72 m), to the nucleus of a silicon atom (21 fm view). Three.js `WebGPURenderer` with TSL shaders, TypeScript, Vite, no UI framework.

## Mental model

- A **stage** is one scale of the world: data plus a `build(kit)` function, one file each in `src/stages/`. Stages form a tree through `parent`. `cleanroom` is the root, `archive` is the big table in it, and `bench` is where a visit starts; `mainChild` is where scrolling goes by default.
- A **part** is something in a stage a visitor can click. Its `boxes` are the only hit-test geometry; meshes are never raycast. A part with `enter` is the **door** to a child stage.
- A part's name shows on its label, or in a white box (`peek` in `labels.ts`) while the mouse is on it. On a touch screen, holding a finger down and sliding does the same. A part with `brief` is one of a crowd: it gets a label by itself once the view is close enough.
- A **companion** is a familiar object at true scale (hair, blood cell, DNA), built inside `kit.companion()` and hidden by the "Familiar objects" switch.

- A **route** is one chip's path from bench to nucleus. Routes are generated: `chips.ts` (the catalogue) and `nodes.ts` (process generations) go through the factories in `route.ts`. Stage ids are `<chip>/<stage>`, such as `ryzen-9950x/transistor`.
- A **model** key lets stages share one built scene. Every 4 nm chip uses the same `wires:n4`. If `build` reads something, that something belongs in the key.
- The **aim** is the route scrolling follows. Selecting a part with a door sets it. With none selected, zooming in sets it to what the pointer is on, or on a table (`finder`) to the nearest chip. `toward()` in `input.ts` keeps the target while the pointer rests, because things shift on the way in. Changing it mid-zoom leaves an offset, `lean`, which `leaned()` uses up in both directions, so nothing jumps.

- The view can be **moved** sideways (`Engine.move`): two fingers, the right mouse button, Shift, or the Move button. The offset is `pan`, in metres on top of the route's focus. `carried()` in `zoom.ts` uses it up on the way in, so what was moved to the middle stays there. After a move, zooming in goes to the nearest door.

Stages are authored in natural units (`unit` = metres per local unit, `size` = framed width in local units). `anchor` is the stage's origin in its **parent's** units.

## How the zoom spans fourteen orders of magnitude

`src/engine/zoom.ts` keeps positions as JS doubles in metres from the deepest stage of the current path, so small stages have small, exact numbers. Two paths have different origins: compare them through `shift()`. Each frame the engine subtracts the camera focus, divides by the view width, and hands the GPU a scene that is always about 10 units wide. So lights, shadows, fog and near/far planes are constant at every scale. Keep world-space sizes out of materials: use stage units through `positionLocal`.

Crossfades come from the size ratio between neighbouring stages. A stage is gone by the time its child is framed, unless it sets `linger` (flat stages that stay underfoot). A child that sets `alone` clears a lingering parent away.

## The catalogue

`src/catalogue/data.json` holds the records and `src/catalogue/index.ts` turns one into a `Chip`: its shape, package, floorplan and process. Routes are made on demand, so `registry.get(id)` works for any chip but `registry.values()` lists only hand-made stages. `showcase()` in `src/stages/index.ts` picks chips that between them use every process, floorplan and package; the tests build all of their scenes.

To change records, edit `scripts/catalogue/fixes.json`, `extra.json` (records read by hand) or the extractors, and rebuild (`fetch.py <folder>`, then `build.py <folder> src/catalogue/data.json`). Never edit `data.json`. A filled-in value must set `guess`, and the page must say it was not published.

- `floorplan.ts` lays out the die, one `Plan` per kind and era. `inside.ts` draws what is inside a block.
- `package.ts` draws flip-chip packages, `package-wired.ts` the older ones with bond wires.
- `floors.ts` is the full stack of layers for a process, beside the logic gates. `wires.ts` shows only the lower floors.
- `wafer-scale.ts` lists the three Cerebras chips, each a whole wafer, for `wafer-die.ts` and `wafer-cores.ts`. The first two lie on the big table, the third on the bench.
- `wafer.ts` follows a wafer from crystal to loose chips, off the big table. `wafer-plan.ts` works out which chips fit and which fail.
- `scanner/` is the EUV machine beside the table. `optics.ts` holds the light path with no drawing code; its tests bounce a ray off every mirror and check that no beam crosses another mirror. `mirror.ts` works out what a stack of thin layers reflects, and `mask-stack.ts` draws the wave it finds in each one.
- `rim.ts` is the edge of a die: pads, static protection, output transistors and seal ring. It opens from the input and output strip of every CMOS chip.
- `print.ts` shows one floor of wiring being made, by filling grooves (copper) or cutting a sheet (aluminium). It and both transistor build-ups play through `playSteps` in `fab.ts`.
- `program.ts` is the six-instruction program that `core.ts` acts out. It has no drawing code, so tests run it alone.
- `adder.ts` simulates eight one-bit adders gate by gate. Signals live in a `uniformArray`, indexed by instance.
- `chain.ts` is a chain of four flip-flops with no drawing code, and `flop.ts` draws it.
- `bit.ts` is one SRAM bit, found in the memory block of every logic stage. `memory/` holds the cells of memory chips: `Plan.cell` picks the kind, and `array.ts` fills the gap in scale above them. `memory/stack.ts` opens the memory beside a processor, for packages with dies tinted `MEM`.
- `picture/` draws a turning cube on the graphics cores. `raster.ts` is the renderer, with no drawing code, and `picture.ts` hands its pixels to the lanes and shows the result. `beam.ts` and `sprites.ts` do the same for early video chips, which made each dot as the television needed it.
- `matrix/` reads digits on the AI chips. `systolic.ts` is the grid of multipliers beat by beat, with no drawing code, and `scripts/digits/train.mjs` made its weights. The first TPU has its published floorplan (`tpu` in `floorplan.ts`).
- `chores/` shows support chips at work: a timer that beeps, a serial port and an interrupt controller. `work.ts` has the logic, with no drawing code, and `Work` in `floorplan.ts` picks the page.
- `lamps.ts` lays out and lights the rows of small blocks these pages share.
- `sensor/` is the route for camera chips. `light.ts` has the physics and the colour mosaic, with no drawing code. `pixels.ts` takes pictures row by row, and `pixel.ts` drops packets of light into a few pixels cut open. `scripts/catalogue/sensors.py` reads the lists. `ccd/` replaces both pages for CCDs, with the charge moved in `charge.ts`; `Sensor.path` picks it.
- `signal/` is the filter that signal processors (`dsp`) run. `fir.ts` has the arithmetic, with no drawing code, and `sound/loop.ts` plays it.
- `sound/` is one voice of the SID. `voice.ts` has the arithmetic, `note.ts` draws it and `speaker.ts` plays it. The sound stops by itself when the stage stops updating, so nothing has to switch it off.
- `bipolar/` is the whole route for chips made of bipolar transistors (`Entry.circuit`). `circuits.ts` places the parts, routes the wires and simulates the circuit, with no drawing code.
- `matter.ts` fills boxes with atoms, and `element-picker.ts` lights up one element at a time. A new element needs a line in `ELEMENTS` and one in `ROLE`.
- `atom.ts` ends every route through `atomRoute()`, with the three stages of `inside-atom.ts`. `nuclei.ts` is the table of elements and isotopes.
- `flat/` holds the stages for processes before FinFETs. `flat.stretch` exaggerates heights, and the page says so.

## Adding a chip to the bench

Add an entry to `CHIPS` in `src/stages/chips.ts` (die sizes in mm, a place on its row's mat, a `node`, a `plan`) and its figures to `docs/facts.md`. The bench, menu, route and tests follow. A new process generation is an entry in `NODES`; `kind` picks nanosheets, fins or flat transistors. `nodeFor()` maps a published process to the nearest entry.

## Loading

Only the opening stage compiles before the page appears. The engine keeps about 40 built scenes and frees the oldest. `Engine.warm()` then prepares the aimed route one stage at a time, and a stage stays hidden until it is ready. All of it happens while someone may be zooming, so nothing may take longer than a frame:

- **Building**: a heavy `build` is a generator (`*build(kit)`) that says `yield` every few milliseconds of work. `spread()` in `src/engine/build.ts` runs a few milliseconds of it per frame. `Atoms` only takes notes until `yield* atoms.settle()`. Tests use `rush()`.
- **Compiling**: shaders with the same text are compiled once and shared. So numbers and colours that differ between objects must be settings, not text: `t.color(c, strength)`, not `t.color(c).mul(strength)`. A route needs about 60 programs that way, and 145 without.
- **Rehearsing**: drivers finish a shader when it is first drawn, and shadows are not compiled ahead at all. `compile()` therefore draws each new object once, faded out, one per frame.
- **The interface**: the first slider a browser draws can cost 170 ms, so `sampler()` in `panel.ts` draws one of each control behind the loading screen. The page title and address change only when the zoom has come to rest.

## Phones

`LITE` in `src/engine/device.ts` is true on touch screens (`?lite` and `?full` force it). `kit.ts` then swaps the full material for `simpleLight()`, worked out per corner, and each material does its own tone curve through `direct()`, so the picture goes straight to the screen: no shadows, bloom, reflections or second pass. Thousands of boxes draw only the three sides that face the camera, and atoms are sorted nearest first.

- The canvas ends where the panel begins (`cover` in `setInset`).
- `warm()` prepares what is in view and the stage below it, then a few more once nobody has touched the screen for a moment.
- A finger on a label moves the picture. Taps look for labels in `input.ts`.
- Never ask the graphics chip anything in a frame (`getParameter`, `readPixels`). The page stops until it answers, worst of all in Safari.
- Software rendering charges per instance and says little about phones. Slow the processor in the browser's tools instead, and count late frames while pinching.

## Adding a stage

1. Create `src/stages/<name>.ts` exporting a `StageDef`, or a factory taking a `Slot` if every chip gets one. Register it in `index.ts` or `route.ts`. Ruler, routing (`#/<id>`), preloading and tests pick it up from there.
2. Give the parent exactly one part with `enter: '<id>'`, and put `anchor` inside that part's box.
3. Keep the parent-to-child width ratio between about 2 and 150. Past that the view goes empty, so add a stage between.
4. Build with `kit` helpers (`boxes`, `balls`, `rods`, `packets`, `carriers`, `cloud`, `mesh`, `dimension`). Raw materials miss the stage fade and will pop.
5. Return `controls` and `update(dt)` from `build` for anything interactive. Drive motion from `dt`, which is slowed for reduced-motion visitors.
6. Run `npm run check`, then look at `shots/<id>-gpu.png` (slashes become dashes) and at a transition such as `npm run shots -- <id>:2`.

Done means the check passes, you have looked at the stage and both transitions around it, and every number on screen is in `docs/facts.md`.

## Content rules

- Every figure shown to visitors goes in `docs/facts.md` with its source or its arithmetic. Say "about" for representative dimensions, and tell the visitor when something is simplified or exaggerated.
- "2 nm" is a process name, not a dimension. The only things labelled exactly 2 nm are the dimension bar and DNA.
- Copy is plain and short, in sentence case, for a curious person with no chip background.

## Gotchas

- `npm run shots -- --lite` renders what phones get. `npm run check` does every stage both ways.
- `npm run shots` renders through WebGL 2 with the interface. `--gpu` renders through WebGPU without it. Shader changes need both: the backends compile different code.
- Headless Chromium's software WebGPU crashes when a page touches the canvas texture, even for a bare cube. `?offscreen` (used by `--gpu`) renders to a target instead. A "WebGPU Device Lost" error without `?offscreen` in headless is that bug.
- Hash per-instance randoms inside `perBox(...)`. Hashing `aSeed` in the fragment stage turns interpolation error into speckle.
- WebGPU allows 8 vertex buffers and `kit.boxes` uses 7. Pack new per-instance data into an existing attribute.
- Fine procedural patterns must go through `lines()` or `resolvable()`, or they shimmer while zooming.
- Browsers on Windows may ignore the request for the fast GPU, so the footer names the GPU in use. Check that line first when someone reports lag.
- Software rendering runs at a few frames per second, so scripts wait on state (`chip.flying`), not on time. `window.chip` is the engine.
- TSL is typed `any` in `kit.ts` on purpose: the published types reject valid node expressions.
