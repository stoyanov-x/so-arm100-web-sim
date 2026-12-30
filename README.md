# so-arm100-web-sim

A browser MuJoCo simulator for the **SO-ARM100** and its successor the **SO-ARM101**
(AM-ARM200 is a different 6+1 DoF arm — its model would come from its own URDF) — six joint sliders, live physics, and
a switcher to compare the two menagerie models.

It is the SO-ARM adaptation of the Seeed **reBot** browser sim: same stack
(Vite + three.js + `@mujoco/mujoco` WASM), same MJCF-to-VFS loading path, same
"one three.js mesh per geom, matrix from `geom_xpos` / `geom_xmat`" renderer.
What changed, what was reused and what is still to do is in [FORK.md](./FORK.md).

![SO-ARM100 at home](shots/so100.png)

## Run

```sh
npm install
npm run dev            # http://127.0.0.1:5173/?arm=so100
```

```sh
npm run dev -- --open  # same, opens the browser
```

Other entry points:

| command | what it does |
| --- | --- |
| `npm run smoke` | compiles both MJCFs in the MuJoCo WASM build (Node, no browser) and prints joints, ranges, actuators |
| `node scripts/screenshot.mjs --arm so100` | real-Chrome screenshot + console-error check (needs `npm run dev` running) |
| `node scripts/screenshot.mjs --arm so100 --switch so101` | exercises the arm switcher in-page |
| `npm run build && npm run preview` | static build |

URL parameters: `?arm=so100` (default) or `?arm=so101`.

## What you get

- 6 joint sliders per arm (the jaw is the 6th), each showing target ctrl and
  the actual joint angle after physics.
- **Home** (SO-ARM100's `home` keyframe; all-zeros for the SO-ARM101, which has
  no keyframe) and **Zero** buttons.
- Orbit / zoom / pan camera, framed from the arm's own body chain.
- The arm switcher reloads the other menagerie model in place — no page reload.

## Models

| arm | menagerie path | licence | source |
| --- | --- | --- | --- |
| `so100` | `trs_so_arm100` | Apache-2.0 | The Robot Studio SO-ARM100 v1.3 MJCF |
| `so101` | `robotstudio_so101` | Apache-2.0 | The Robot Studio SO-ARM101 MJCF |

Both are copied verbatim from
[google-deepmind/mujoco_menagerie](https://github.com/google-deepmind/mujoco_menagerie)
into `public/models/<arm>/` (XML + `assets/*.stl` + a generated `manifest.json`).
Nothing in the menagerie files is edited; all adaptation lives in `src/`.
