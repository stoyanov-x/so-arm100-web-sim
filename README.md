# so-arm100-web-sim

A browser MuJoCo simulator for the **AM-ARM200** (6+1 DoF) — the arm this repo
was originally mistaken about — with the **SO-ARM100** and **SO-ARM101**
(5+1 DoF) kept alongside for comparison. Seven joint sliders (six arm + jaw),
live physics, and a switcher to flip between the three models.

It is the SO-ARM adaptation of the Seeed **reBot** browser sim: same stack
(Vite + three.js + `@mujoco/mujoco` WASM), same MJCF-to-VFS loading path, same
"one three.js mesh per geom, matrix from `geom_xpos` / `geom_xmat`" renderer.
What changed, what was reused and what is still to do is in [FORK.md](./FORK.md).

![AM-ARM200 at home](shots/so100.png)

## Run

```sh
npm install
npm run dev            # http://127.0.0.1:5173/?arm=arm200
```

```sh
npm run dev -- --open  # same, opens the browser
```

Other entry points:

| command | what it does |
| --- | --- |
| `npm run smoke` | compiles all three MJCFs in the MuJoCo WASM build (Node, no browser) and prints joints, ranges, actuators |
| `node scripts/screenshot.mjs --arm arm200` | real-Chrome screenshot + console-error check (needs `npm run dev` running) |
| `node scripts/screenshot.mjs --arm so100 --switch so101` | exercises the arm switcher in-page |
| `npm run build && npm run preview` | static build |

URL parameters: `?arm=arm200` (default), `?arm=so100`, or `?arm=so101`.

## What you get

- 7 joint sliders for the AM-ARM200 (the jaw is the 7th), 6 for the SO arms,
  each showing target ctrl and the actual joint angle after physics.
- **Home** and **Zero** buttons.
- Orbit / zoom / pan camera, framed from the arm's own body chain.
- The arm switcher reloads the other model in place — no page reload.

## Models

| arm | source | licence |
| --- | --- | --- |
| `arm200` | `liyiteng/AM-ARM` `am-arm200pro` URDF (6+1 DoF, STS3095 + STS3215) | Apache-2.0 |
| `so100` | `mujoco_menagerie/trs_so_arm100` (5+1 DoF) | Apache-2.0 |
| `so101` | `mujoco_menagerie/robotstudio_so101` (5+1 DoF) | Apache-2.0 |

The SO arms are copied verbatim from
[google-deepmind/mujoco_menagerie](https://github.com/google-deepmind/mujoco_menagerie)
into `public/models/<arm>/` (XML + `assets/*.stl` + a generated `manifest.json`).
The AM-ARM200 meshes come from the `liyiteng/AM-ARM` package; its two URDF
deviations (base +90° about Z, and the finger hinge in place of the linkage
servo axis) are documented in `public/models/arm200/am_arm200.xml`.
