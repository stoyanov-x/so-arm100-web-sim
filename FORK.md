# FORK.md — the reBot → SO-ARM fork, in detail

This repo is the SO-ARM adaptation of the Seeed **reBot** simulation projects.
It is not a copy of upstream: it keeps the same browser stack and the same
loading/render approach, and swaps the arm geometry. The primary model is now
the **AM-ARM200** (6+1 DoF, from the `liyiteng/AM-ARM` URDF); the menagerie
SO-ARM100 / SO-ARM101 models are kept alongside for comparison.

- Upstream sim 1: [`Yang-Ci/reBot_RS_Sim`](https://github.com/Yang-Ci/reBot_RS_Sim) — B601-RS (RobStride motors)
- Upstream sim 2: [`Yang-Ci/ReBot_Arm_DigitalTwin_DM`](https://github.com/Yang-Ci/ReBot_Arm_DigitalTwin_DM) — B601-DM (Damiao motors)
- Geometry: [`liyiteng/AM-ARM`](https://github.com/liyiteng/AM-ARM) → `am-arm200pro` URDF (the AM-ARM200); [`google-deepmind/mujoco_menagerie`](https://github.com/google-deepmind/mujoco_menagerie) → `trs_so_arm100`, `robotstudio_so101`

> **AM-ARM200 is a different arm** (6+1 DoF, 1 kg, 52 cm reach, 4×STS3215 +
> 3×STS3095) — not SO-ARM100 geometry. The SO arms are 5+1 DoF with different
> servos. This sim's default `arm200` model comes from the `liyiteng/AM-ARM`
> URDF; see `public/models/arm200/am_arm200.xml` for the two deviations from
> the raw URDF (base +90° about Z, and a finger hinge in place of the linkage
> servo axis).

---

## 1. What the two upstream projects are

| | reBot_RS_Sim | ReBot_Arm_DigitalTwin_DM |
| --- | --- | --- |
| arm | B601-RS (6 arm joints + gripper) | B601-DM (6 arm joints + gripper) |
| the web sim | **`web_mujoco/`** — Vite + three.js + `@mujoco/mujoco` WASM; browser-only, no ROS | **`reBotArm_simulator-DM/`** — static three.js console (`URDFLoader`, `STLLoader`) that talks to a ROS 2 bridge |
| the rest | ROS 2 MuJoCo/Gazebo, AGV, campus, rail-tea, dual tabletop, coffee, YOLO grasp | ROS 2 (7 packages), real driver, Fake Driver, real2sim, torque compare, virtual camera, MCP agent |
| how you run it | `cd web_mujoco && npm i && npm run dev` | Ubuntu + ROS 2 Jazzy/Humble + `setup.sh` |
| bulk | 255 MB | 137 MB |

The browser sim itself is `reBot_RS_Sim/web_mujoco/` — ~12 000 lines across
~90 modules. That is the thing this repo is patterned after.

## 2. Why this is a fresh app and not a literal `web_mujoco` fork

The reBot web app is built around the RS arm's *actuation model*, not just its
meshes. The load-bearing assumptions:

1. **7 DoF, but not the same 7.** `rs_arm.xml` has six hinge joints (`joint1`…`joint6`)
   plus a `<slide>` gripper `joint7`, and two more slides `joint_left` /
   `joint_right` tied to `joint7` by `<equality>` constraints (rs_arm.xml:149–221).
   SO-ARM100/101 have **6 joints total**: 5 arm hinges + one **jaw hinge**
   (`Jaw` / `gripper`) — no slide, no equality pair.
2. **Torque control.** reBot's actuators are `<motor name="jointN_motor">` and
   `src/pd-control.js` writes `data.ctrl[]` in N·m (kp/kd/tauLimit per joint).
   The menagerie arms use **`<position>`** actuators (`kp="50"` on SO-ARM100,
   `kp="998.22" kv="2.731"` on SO-ARM101). There is no `jointN_motor` name to find.
3. **Names baked into the JS.** `kinematics.js` declares `ARM_JOINTS` (six names
   + limits) and `GRIPPER_JOINTS` (`joint7`, `joint_left`, `joint_right`) and
   `bindJoints()` **throws** if any is missing. `pd-control.js` looks up
   `${name}_motor`. `tcp-ik.js:68–70` looks for the TCP body `gripper_end` and
   falls back to `link6`. `scene-view.js:44–55` hashes `EXPLOSION_STAGE_KEYS`
   (`gripper`,`joint6`…`joint1`,`base`) and a `^link([1-6])$` regex; `partKind()`
   matches `gripper|finger`; `MOVABLE_OBJECT_BODY_NAMES` is
   `red_cube / blue_block / yellow_cylinder`. `grasp-demo.js` hard-codes
   `joint1..joint6` waypoints for the RS cube.
4. **The scene variants are RS machines**: `rs_grasp_scene.xml`,
   `rs_dual_tabletop_scene.xml`, `rs_rail_tea_scene.xml`, `rs_agv_scene.xml`,
   `rs_agv_campus_scene.xml` — plus the AGV, campus, rail-tea, coffee-feeding
   and pingpong feature modules that go with them.
5. **A different asset convention.** `model-source.js` prefixes every mesh path
   with `meshes/`; the RS models live in `rebotarm_mujoco_rs/models/meshes/`.
   The menagerie arms use `meshdir="assets/"` (`so_arm100.xml`) / `meshdir="assets"`
   (`so101.xml`).
6. `load-model.js` is ~200 lines of RS-specific mesh packing (`.gzbin`,
   `.stlp1.gzbin`), per-file version hashes keyed on the RS models dir, and a
   CDN WASM path.

Adapting (1)–(3) to a 5+1-DoF arm with position servos is a rewrite of
kinematics, control, gripper, IK and the part explorer — i.e. replacing the app
rather than adjusting geometry. So the geometry was swapped in a minimal app
instead, reusing what is actually generic from upstream.

## 3. What was reused from `web_mujoco` (by name)

| piece | from | here |
| --- | --- | --- |
| Vite + `@mujoco/mujoco` setup (`optimizeDeps.exclude`, `assetsInclude: ['**/*.wasm']`) | `web_mujoco/vite.config.js` | `vite.config.js` |
| Load XML + assets into the WASM: `MjModel.from_xml_path(sceneXml, vfs)`, `vfs.addBuffer(name, bytes)` | `web_mujoco/src/model-file-store.js`, `load-model.js` | `src/scene.js` |
| One `THREE.Mesh` per visible geom; `createMeshGeometry` from `model.mesh_vert` / `mesh_face`; primitives from `geom_size`; `shouldDrawGeom` (skip group ≥ 3) | `web_mujoco/src/scene-view.js` | `src/viewer.js` |
| Per-frame world matrix from `data.geom_xpos` (3) + `data.geom_xmat` (9) | `scene-view.js` `setPose()` | `viewer.js` `update()` |
| Bind joints/actuators by name with `mj_name2id` | `kinematics.js` `bindJoints()` | `main.js` `bindModel()` |
| `?variant=` URL parameter + a top select to switch model | `model-variants.js` | `?arm=` + `index.html` select |

Deliberately **not** reused: the gzbin/stlp1 mesh packing, the service worker,
the multi-variant scenes, the i18n bundles, and the RS metrics.

## 4. Joint map — reBot ↔ SO-ARM100 ↔ SO-ARM101

Semantic order is the physical chain. The RS/DM map is 6 arm joints + gripper;
the SO arms are 5 arm joints + jaw. **`joint6` has no SO equivalent** — it is a
wrist yaw the SO chain does not have.

| # | role | reBot RS `jointN` (axis, range) | reBot DM | **SO-ARM100** (axis, range) | **SO-ARM101** (axis, range) |
| --- | --- | --- | --- | --- | --- |
| 1 | pan | `joint1` · 0 0 −1 · ±2.8 | `joint1` | `Rotation` · 0 1 0 · ±1.92 | `shoulder_pan` · 0 0 1 · ±1.91986 |
| 2 | shoulder | `joint2` · 0 0 1 · −0.2…3.14 | `joint2` | `Pitch` · 1 0 0 · **−3.32…0.174** | `shoulder_lift` · 0 0 1 · ±1.74533 |
| 3 | elbow | `joint3` · 0 0 −1 · −0.2…3.14 | `joint3` | `Elbow` · 1 0 0 · **−0.174…3.14** | `elbow_flex` · 0 0 1 · ±1.69 |
| 4 | wrist pitch | `joint4` · 0 0 −1 · ±1.57 | `joint4` | `Wrist_Pitch` · 1 0 0 · ±1.66 | `wrist_flex` · 0 0 1 · ±1.65806 |
| 5 | wrist roll | `joint5` · 0 0 −1 · ±1.57 | `joint5` | `Wrist_Roll` · 0 1 0 · ±2.79 | `wrist_roll` · 0 0 1 · −2.74385…2.84121 |
| 6 | wrist yaw | `joint6` · 0 0 −1 · ±3.14 | `joint6` | — | — |
| grip | jaw | `joint7` slide 0…0.05 (+`joint_left`/`joint_right` equality) | `finger_left`/`finger_right` slides | `Jaw` · 0 0 1 · −0.174…1.75 | `gripper` · 0 0 1 · −0.17453…1.74533 |

Things that *will* bite if you copy numbers between the two SO models:

- **The zero poses do not mean the same thing.** SO-ARM100 `Elbow` runs
  `−0.174 … 3.14` (straight ≈ 0, folded ≈ π); SO-ARM101 `elbow_flex` runs
  `±1.69` around a mid pose. `Elbow = 1.57` ≈ `elbow_flex ≈ 0`.
- **The axis convention differs.** SO-ARM100 uses mixed axes (pitch joints on
  `1 0 0`, roll on `0 1 0`); SO-ARM101 puts every joint on `0 0 1` and carries
  the frame rotation in each body's `quat`. A joint angle that is positive on
  one may be negative on the other.
- **Actuator names equal joint names** in both menagerie models (unlike reBot's
  `jointN_motor`), and `ctrlrange` equals the joint range (SO-ARM100 via
  `inheritrange="1"`, SO-ARM101 explicitly).
- **Keyframes.** SO-ARM100 ships `home` (`0 −1.57 1.57 1.57 −1.57 0`) and
  `rest`; SO-ARM101 ships none — this sim's SO-ARM101 "Home" is all-zeros.

## 5. `trs_so_arm100` vs `robotstudio_so101` — are they different?

Yes, beyond the names. Both are The Robot Studio designs (SO-ARM100 is the
earlier kit; SO-ARM101 is the successor in the same repo), so the kinematic
chain matches, but the model files differ:

| | **trs_so_arm100** | **robotstudio_so101** |
| --- | --- | --- |
| model name | `so_arm100` | `so101` |
| joints | `Rotation`, `Pitch`, `Elbow`, `Wrist_Pitch`, `Wrist_Roll`, `Jaw` | `shoulder_pan`, `shoulder_lift`, `elbow_flex`, `wrist_flex`, `wrist_roll`, `gripper` |
| ranges | asymmetric (see §4) | symmetric about zero (see §4) |
| joint axes | mixed (`0 1 0` / `1 0 0`) | all `0 0 1`, frames in body `quat` |
| solver / step | MuJoCo defaults (Euler), default timestep | `implicitfast`, `timestep=0.005`, `iterations=10` |
| actuator | `<position kp="50" dampratio="1" forcerange="-3.5 3.5">` + `inheritrange="1"` | `<position class="sts3215" kp="998.22" kv="2.731" forcerange="-2.94 2.94">` |
| bodies | Base → Rotation_Pitch → Upper_Arm → Lower_Arm → Wrist_Pitch_Roll → Fixed_Jaw → Moving_Jaw (7 + world) | base → shoulder → upper_arm → lower_arm → wrist → gripper → camera_mount + moving_jaw (8 + world) |
| meshes | 18 STL, ~3 MB | 19 STL, ~17 MB (adds a camera mount + gripper collision parts) |
| collisions | trimesh + hand-placed box finger pads | box colliders + small gripper collision meshes (group 4) |
| keyframes | `home`, `rest` | none |
| licence | Apache-2.0 | Apache-2.0 |

Both compile to `nq=6, nu=6` in this sim (`npm run smoke` prints it), so the
switcher is a pure geometry/limits change.

## 6. Drop-in adapter for the reBot vocabulary

`src/arms.js` **is** the adapter: it is the one place that maps an SO joint name
to a reBot `jointN` role and its menagerie limits, plus the home pose. If you
ever do fork `web_mujoco`, this table is what you feed into its `ARM_JOINTS` /
`GRIPPER_JOINTS` / `CONTROL_CONFIG` instead of the RS arrays.

Minimal patch to make `web_mujoco` load SO-ARM100 (planned, **not done**):

1. `model-source.js` — accept `assets/` as well as `meshes/` (or copy the
   menagerie STLs into `meshes/`).
2. `load-model.js` — `DEFAULT_SCENE_XML = 'so_arm100_scene.xml'`; drop the
   `__MODEL_VERSIONS__`/packed-mesh assumptions (or keep them, keyed on the new dir).
3. `kinematics.js` — replace `ARM_JOINTS` with the five SO-ARM100 hinges and
   move `Jaw` into `GRIPPER_JOINTS`; delete the `joint_left`/`joint_right` pair.
4. `pd-control.js` — search actuator `<name>` (not `${name}_motor`); the SO arm
   has a position servo, so a straight `data.ctrl[act] = target` is enough, or
   keep the PD loop but supply SO gains (kp≈50, tauLimit from `forcerange`).
5. `tcp-ik.js` — TCP body is `Moving_Jaw` (or a site added at the jaw).
6. `scene-view.js` — derive explosion stages from the body chain (`Base` …
   `Moving_Jaw`) instead of `link1…link6`; drop `MOVABLE_OBJECT_BODY_NAMES`
   unless you add those bodies.
7. `grasp-demo.js` — re-teach the waypoints for the SO arm's reach.

## 7. What is still to build here (the plan)

The reBot sim has a lot this first cut does not. In order of value:

- [x] arm switcher + joint sliders + home/zero; live physics; 3-D camera
- [ ] **IK / TCP drag** — a jaw site + damped-least-squares IK (reBot's
      `tcp-ik.js` `applyJointDeltas` is the pattern; SO arm reach ≈ 0.27–0.30 m)
- [ ] **grasp / pick-place demo** — tray + a box on the ground plane, a scripted
      close/pick/place, contact check on `Moving_Jaw` vs `Box` geoms
- [ ] **dual-arm tabletop** — two `so_arm100.xml` instances prefixed `left_` /
      `right_` with an `pos` offset (the `tools/build_dual_tabletop.py` pattern),
      which is the AlohaMini-2 shape (two AM-ARM200 on a lift)
- [ ] **part explorer / exploded view** — needs the SO body chain, not `linkN`
- [ ] **web worker** for physics so a slow frame does not stall the sliders
- [ ] **deploy** — static build; `npm run build` output is a plain folder

## 8. Licences

- `trs_so_arm100` / `robotstudio_so101` — Apache-2.0 (The Robot Studio, via
  mujoco_menagerie). Copied unmodified.
- `@mujoco/mujoco` — Apache-2.0; `three` — MIT.
- Upstream reBot code: `reBot_RS_Sim` has no top-level licence file (its model
  assets are CERN-OHL-W-2.0); `ReBot_Arm_DigitalTwin_DM` carries CERN-OHL-W-2.0.
  Only the *approach* is reused here, no upstream source files.
