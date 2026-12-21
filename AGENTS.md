# Chip Descent

One continuous zoom from Cerebras' wafer-scale chip (0.45 m view) to a silicon atom (0.56 nm view). Three.js `WebGPURenderer` with TSL shaders, TypeScript, Vite, no UI framework.

## Mental model

- A **stage** is one scale of the world: data plus a `build(kit)` function, one file each in `src/stages/`. Stages form a tree through `parent`. `bench` is the root; `mainChild` is where scrolling goes by default.
- A **part** is something in a stage a visitor can click. Its `boxes` are the only hit-test geometry; meshes are never raycast. A part with `enter` is the **door** to a child stage.
- A **companion** is a familiar object at true scale (hair, blood cell, DNA), built inside `kit.companion()` and hidden by the "Familiar objects" switch.

Stages are authored in natural units (`unit` = metres per local unit, `size` = framed width in local units). `anchor` is the stage's origin in its **parent's** units.

## How the zoom spans ten orders of magnitude

`src/engine/zoom.ts` keeps positions as JS doubles in metres from the root, which resolves far below an atom. Each frame the engine subtracts the camera focus, divides by the view width, and hands the GPU a scene that is always about 10 units wide. So lights, shadows, fog and near/far planes are constant at every scale. Keep world-space sizes out of materials: use stage units through `positionLocal`.

Crossfades come from the size ratio between neighbouring stages. A stage is gone by the time its child is framed, unless it sets `linger` (flat stages that stay underfoot).

## Adding a stage

1. Create `src/stages/<id>.ts` exporting a `StageDef`, and add it to `src/stages/index.ts`. Ruler, routing (`#/<id>`), preloading and tests pick it up from there.
2. Give the parent exactly one part with `enter: '<id>'`, and put `anchor` inside that part's box.
3. Keep the parent-to-child width ratio between about 2 and 130. Past that the view goes empty, so add a stage between.
4. Build with `kit` helpers (`boxes`, `balls`, `rods`, `packets`, `carriers`, `cloud`, `mesh`, `dimension`). Raw materials miss the stage fade and will pop.
5. Return `controls` and `update(dt)` from `build` for anything interactive. Drive motion from `dt`, which is slowed for reduced-motion visitors.
6. Run `npm run check`, then look at `shots/<id>-gpu.png` and at a transition such as `npm run shots -- <id>:2`.

Done means the check passes, you have looked at the stage and both transitions around it, and every number on screen is in `docs/facts.md`.

## Content rules

- Every figure shown to visitors goes in `docs/facts.md` with its source or its arithmetic. Say "about" for representative dimensions, and tell the visitor when something is simplified or exaggerated.
- "2 nm" is a process name, not a dimension. The only things labelled exactly 2 nm are the dimension bar and DNA.
- Copy is plain and short, in sentence case, for a curious person with no chip background.

## Gotchas

- `npm run shots` renders through WebGL 2 with the interface. `--gpu` renders through WebGPU without it. Shader changes need both: the backends compile different code.
- Headless Chromium's software WebGPU crashes when a page touches the canvas texture, even for a bare cube. `?offscreen` (used by `--gpu`) renders to a target instead. A "WebGPU Device Lost" error without `?offscreen` in headless is that bug.
- Hash per-instance randoms inside `perBox(...)`. Hashing `aSeed` in the fragment stage turns interpolation error into speckle.
- WebGPU allows 8 vertex buffers and `kit.boxes` uses 7. Pack new per-instance data into an existing attribute.
- Fine procedural patterns must go through `lines()` or `resolvable()`, or they shimmer while zooming.
- Software rendering runs at a few frames per second, so scripts wait on state (`chip.flying`), not on time. `window.chip` is the engine.
- TSL is typed `any` in `kit.ts` on purpose: the published types reject valid node expressions.
